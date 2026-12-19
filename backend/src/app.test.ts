import express from "express";
import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { ORIGIN, env, makeApp, useTestDb, type TestApp } from "../test/helpers.ts";
import { createDb, createPool } from "./db/client.ts";
import { signAccessToken } from "./lib/accessToken.ts";
import { authOf, requireAuth, requireRole } from "./middleware/auth.ts";
import { errorHandler } from "./middleware/errorHandler.ts";

const db = useTestDb();
let t: TestApp;
beforeEach(async () => {
  t = await makeApp(db());
});

describe("the API", () => {
  it("reports health, including the database", async () => {
    expect((await t.api.get("/health").expect(200)).body).toEqual({ status: "ok" });
  });

  it("answers unknown routes with a JSON 404", async () => {
    const res = await t.api.get("/nope").expect(404);
    expect(res.body.error.code).toBe("NOT_FOUND");
  });

  it("rejects malformed JSON with a 400", async () => {
    const res = await t.api
      .post("/api/v1/auth/login")
      .set("Content-Type", "application/json")
      .send('{"email":')
      .expect(400);
    expect(res.body.error.code).toBe("BAD_REQUEST");
  });

  it("rejects bodies over 100 kB", async () => {
    const res = await t.api
      .post("/api/v1/auth/login")
      .send({ email: "a@example.com", password: "x".repeat(150_000) })
      .expect(413);
    expect(res.body.error.code).toBe("PAYLOAD_TOO_LARGE");
  });

  it("rejects a body that isn't an object as a validation error", async () => {
    const res = await t.api.post("/api/v1/auth/login").send("email=a").expect(400);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
  });

  it("sends security headers and doesn't advertise Express", async () => {
    const res = await t.api.get("/health");
    expect(res.headers["x-powered-by"]).toBeUndefined();
    expect(res.headers["x-content-type-options"]).toBe("nosniff");
    expect(res.headers["strict-transport-security"]).toBeDefined();
    expect(res.headers["content-security-policy"]).toBeDefined();
  });

  it("stops API responses being cached", async () => {
    const res = await t.api.get("/api/v1/me");
    expect(res.headers["cache-control"]).toBe("no-store");
  });

  it("allows credentialed requests from the web app only", async () => {
    const ok = await t.api
      .options("/api/v1/auth/login")
      .set("Origin", ORIGIN)
      .set("Access-Control-Request-Method", "POST");
    expect(ok.headers["access-control-allow-origin"]).toBe(ORIGIN);
    expect(ok.headers["access-control-allow-credentials"]).toBe("true");

    const other = await t.api
      .options("/api/v1/auth/login")
      .set("Origin", "https://evil.example")
      .set("Access-Control-Request-Method", "POST");
    expect(other.headers["access-control-allow-origin"]).not.toBe("https://evil.example");
  });
});

describe("unexpected errors", () => {
  it("become a generic 500 without internal details", async () => {
    // The real app, with a database it can't log in to.
    const pool = createPool({ ...env, DB_PASSWORD: "wrong password" });
    try {
      const broken = await makeApp(createDb(pool));
      const res = await broken.api
        .post("/api/v1/auth/login")
        .send({ email: "asha@example.com", password: "whatever" })
        .expect(500);
      expect(res.body).toEqual({
        error: { code: "INTERNAL", message: "Something went wrong. Try again." },
      });
      expect(JSON.stringify(res.body)).not.toMatch(/denied|mysql|sql|stack/i);
      expect((await broken.api.get("/health")).status).toBe(503);
    } finally {
      await pool.end();
    }
  });
});

describe("role checks", () => {
  const app = express();
  app.get("/doctors-only", requireAuth(env.JWT_SECRET), requireRole("doctor"), (req, res) => {
    res.json(authOf(req));
  });
  app.use(errorHandler);
  const tokenFor = (role: "patient" | "doctor") =>
    signAccessToken({ userId: "0190a0a0-0000-7000-8000-000000000001", role }, env.JWT_SECRET);

  it("let the allowed role through", async () => {
    const res = await request(app)
      .get("/doctors-only")
      .set("Authorization", `Bearer ${tokenFor("doctor")}`)
      .expect(200);
    expect(res.body.role).toBe("doctor");
  });

  it("refuse other roles with a 403", async () => {
    const res = await request(app)
      .get("/doctors-only")
      .set("Authorization", `Bearer ${tokenFor("patient")}`)
      .expect(403);
    expect(res.body.error.code).toBe("FORBIDDEN");
  });

  it("refuse anonymous callers with a 401", async () => {
    await request(app).get("/doctors-only").expect(401);
  });
});
