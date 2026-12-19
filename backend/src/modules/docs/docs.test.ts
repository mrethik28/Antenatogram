import { beforeAll, describe, expect, it } from "vitest";
import { makeApp, useTestDb, type TestApp } from "../../../test/helpers.ts";
import { actor, type Actor } from "../../../test/world.ts";
import { ROUTES } from "./openapi.ts";

const db = useTestDb({ resetEach: false });
let t: TestApp;
let someone: Actor;
beforeAll(async () => {
  t = await makeApp(db());
  someone = await actor(t, "patient", "Docs Reader");
});

describe("the API reference", () => {
  it("documents only routes that exist", async () => {
    const missing: string[] = [];
    for (const route of ROUTES) {
      const path = `/api/v1${route.path.replace(/\{\w+\}/g, "00000000-0000-7000-8000-000000000000")}`;
      const res = await t.api[route.method](path).set("Authorization", `Bearer ${someone.token}`);
      // A missing record is fine; a missing route is not.
      if (res.status === 404 && res.body.error?.message === "No such route.") {
        missing.push(`${route.method.toUpperCase()} ${route.path}`);
      }
    }
    expect(missing).toEqual([]);
  });

  it("serves an OpenAPI document with request schemas", async () => {
    const { body } = await t.api.get("/api/v1/docs/openapi.json").expect(200);
    expect(body.openapi).toBe("3.0.3");
    const register =
      body.paths["/auth/register"].post.requestBody.content["application/json"].schema;
    expect(register.required).toEqual(
      expect.arrayContaining(["email", "password", "fullName", "role"]),
    );
    const upload = body.paths["/patients/{patientId}/documents"].post.requestBody.content;
    expect(upload["multipart/form-data"].schema.properties.file).toEqual({
      type: "string",
      format: "binary",
    });
  });

  it("serves Swagger UI from this server, not a CDN", async () => {
    await t.api.get("/api/v1/docs").expect(301);
    const page = await t.api.get("/api/v1/docs/").expect(200);
    expect(page.text).toContain('src="./assets/swagger-ui-bundle.js"');
    expect(page.text).not.toMatch(/https?:\/\//);
    expect(page.headers["content-security-policy"]).toContain("default-src 'self'");
    await t.api.get("/api/v1/docs/assets/swagger-ui-bundle.js").expect(200);
  });
});
