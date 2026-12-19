import { eq, isNotNull } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import {
  ORIGIN,
  PASSWORD,
  createUser,
  login,
  makeApp,
  refreshCookieFrom,
  tokenFromLastMail,
  useTestDb,
  type TestApp,
} from "../../../test/helpers.ts";
import { emailTokens, refreshTokens, users } from "../../db/schema.ts";
import { ROTATION_GRACE_MS } from "./service.ts";

const db = useTestDb();
let t: TestApp;
beforeEach(async () => {
  t = await makeApp(db());
});

const register = (body: object) => t.api.post("/api/v1/auth/register").send(body);
const refresh = (cookie?: string) => {
  const req = t.api.post("/api/v1/auth/refresh").set("Origin", ORIGIN);
  return cookie ? req.set("Cookie", cookie) : req;
};
const me = (accessToken: string) =>
  t.api.get("/api/v1/me").set("Authorization", `Bearer ${accessToken}`);
const past = (ms: number) => new Date(Date.now() - ms);

describe("registration", () => {
  const newUser = {
    fullName: "Asha Rao",
    email: "  Asha.Rao@Example.com ",
    password: PASSWORD,
    role: "patient",
  };

  it("handles many sign-ups at once", async () => {
    // Regression: each sign-up's transaction locked the same index gap while cancelling
    // earlier links, so concurrent sign-ups deadlocked and some failed with a 500.
    const statuses = await Promise.all(
      Array.from({ length: 8 }, (_, i) =>
        register({ ...newUser, email: `crowd-${i}@example.com` }).then((r) => r.status),
      ),
    );
    expect(statuses).toEqual(Array(8).fill(202));
  });

  it("creates an unverified account and emails a confirmation link", async () => {
    const res = await register(newUser).expect(202);
    expect(res.body.message).toMatch(/check your email/i);

    const [row] = await db().select().from(users);
    expect(row).toMatchObject({
      email: "asha.rao@example.com",
      fullName: "Asha Rao",
      role: "patient",
      emailVerifiedAt: null,
    });
    expect(row!.passwordHash).toMatch(/^\$argon2id\$/);
    expect(row!.passwordHash).not.toContain(PASSWORD);

    expect(t.mailer.sent).toHaveLength(1);
    expect(t.mailer.sent[0]).toMatchObject({ to: "asha.rao@example.com" });
    expect(t.mailer.sent[0]!.text).toContain(`${ORIGIN}/verify-email?token=`);
  });

  it("stores only a hash of the emailed token", async () => {
    await register(newUser).expect(202);
    const token = tokenFromLastMail(t, "asha.rao@example.com");
    const stored = await db().select().from(emailTokens);
    expect(stored).toHaveLength(1);
    expect(stored[0]!.tokenHash).not.toBe(token);
    expect(stored[0]!.tokenHash).toMatch(/^[0-9a-f]{64}$/);
  });

  it("gives the same answer for a taken email, and tells that account's owner", async () => {
    const first = await register(newUser).expect(202);
    const second = await register({ ...newUser, fullName: "Someone Else", role: "doctor" }).expect(
      202,
    );
    expect(second.body).toEqual(first.body);

    expect(await db().select().from(users)).toHaveLength(1);
    expect(t.mailer.sent).toHaveLength(2);
    expect(t.mailer.sent[1]!.subject).toMatch(/already have an Antenatogram account/);
    expect(t.mailer.sent[1]!.text).not.toMatch(/token=/);
  });

  it("rejects invalid input field by field", async () => {
    const res = await register({ fullName: "", email: "nope", password: "short", role: "admin" });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
    expect(Object.keys(res.body.error.fields).sort()).toEqual([
      "email",
      "fullName",
      "password",
      "role",
    ]);
    expect(t.mailer.sent).toHaveLength(0);
  });

  it("escapes the name in the HTML email", async () => {
    await register({ ...newUser, fullName: '<img src=x onerror="alert(1)">' }).expect(202);
    expect(t.mailer.sent[0]!.html).not.toContain("<img");
    expect(t.mailer.sent[0]!.html).toContain("&lt;img");
  });
});

describe("email verification", () => {
  beforeEach(async () => {
    await register({
      fullName: "Asha",
      email: "asha@example.com",
      password: PASSWORD,
      role: "patient",
    }).expect(202);
  });
  const verify = (token: string) => t.api.post("/api/v1/auth/verify-email").send({ token });

  it("is required before logging in", async () => {
    const res = await t.api
      .post("/api/v1/auth/login")
      .send({ email: "asha@example.com", password: PASSWORD })
      .expect(403);
    expect(res.body.error.code).toBe("EMAIL_NOT_VERIFIED");
    expect(res.headers["set-cookie"]).toBeUndefined();
  });

  it("works once with the emailed token", async () => {
    const token = tokenFromLastMail(t, "asha@example.com");
    await verify(token).expect(204);
    await login(t, "asha@example.com");
    const again = await verify(token).expect(400);
    expect(again.body.error.code).toBe("INVALID_OR_EXPIRED_TOKEN");
  });

  it("rejects an expired token", async () => {
    await db()
      .update(emailTokens)
      .set({ expiresAt: past(1000) });
    await verify(tokenFromLastMail(t, "asha@example.com")).expect(400);
  });

  it("rejects a made-up token", async () => {
    await verify("made-up-token").expect(400);
  });

  it("rejects a password-reset token", async () => {
    await verify(tokenFromLastMail(t, "asha@example.com")).expect(204);
    await t.api
      .post("/api/v1/auth/password/forgot")
      .send({ email: "asha@example.com" })
      .expect(202);
    await verify(tokenFromLastMail(t, "asha@example.com")).expect(400);
  });

  it("can be resent, which cancels the earlier link", async () => {
    const first = tokenFromLastMail(t, "asha@example.com");
    await t.api
      .post("/api/v1/auth/verify-email/resend")
      .send({ email: "asha@example.com" })
      .expect(202);
    const second = tokenFromLastMail(t, "asha@example.com");
    expect(second).not.toBe(first);
    await verify(first).expect(400);
    await verify(second).expect(204);
  });

  it("gives the same resend answer for unknown and verified emails, without sending mail", async () => {
    const sentBefore = t.mailer.sent.length;
    const unknown = await t.api
      .post("/api/v1/auth/verify-email/resend")
      .send({ email: "nobody@example.com" })
      .expect(202);
    await verify(tokenFromLastMail(t, "asha@example.com")).expect(204);
    const verified = await t.api
      .post("/api/v1/auth/verify-email/resend")
      .send({ email: "asha@example.com" })
      .expect(202);
    expect(verified.body).toEqual(unknown.body);
    expect(t.mailer.sent).toHaveLength(sentBefore);
  });
});

describe("login", () => {
  it("returns a session and sets the refresh token only as a locked-down cookie", async () => {
    const user = await createUser(t, { email: "asha@example.com" });
    const res = await t.api
      .post("/api/v1/auth/login")
      .send({ email: "ASHA@example.com", password: PASSWORD })
      .expect(200);

    expect(res.body).toMatchObject({
      accessToken: expect.any(String),
      expiresIn: 900,
      user: { email: user.email, fullName: user.fullName, role: "patient", emailVerified: true },
    });
    expect(JSON.stringify(res.body)).not.toMatch(/refresh/i);

    const cookie = (res.headers["set-cookie"] as unknown as string[])[0]!;
    expect(cookie).toMatch(/^antenatogram_refresh=[\w-]{43};/);
    expect(cookie).toMatch(/; HttpOnly/);
    expect(cookie).toMatch(/; SameSite=Strict/);
    expect(cookie).toMatch(/; Path=\/api\/v1\/auth/);
    expect(cookie).toMatch(/; Max-Age=2592000/);
  });

  it("gives the same answer for a wrong password and an unknown email", async () => {
    await createUser(t, { email: "asha@example.com" });
    const wrongPassword = await t.api
      .post("/api/v1/auth/login")
      .send({ email: "asha@example.com", password: "wrong password!" })
      .expect(401);
    const unknownEmail = await t.api
      .post("/api/v1/auth/login")
      .send({ email: "nobody@example.com", password: "wrong password!" })
      .expect(401);
    expect(wrongPassword.body).toEqual(unknownEmail.body);
    expect(wrongPassword.body.error).toEqual({
      code: "INVALID_CREDENTIALS",
      message: "Invalid email or password.",
    });
  });

  it("is rate limited after 10 failed attempts for the same email", async () => {
    await createUser(t, { email: "asha@example.com" });
    const attempt = (email: string, password = "wrong password!") =>
      t.api.post("/api/v1/auth/login").send({ email, password });
    for (let i = 0; i < 10; i++) await attempt("asha@example.com").expect(401);

    const blocked = await attempt("asha@example.com", PASSWORD).expect(429);
    expect(blocked.body.error.code).toBe("RATE_LIMITED");
    expect(blocked.headers["ratelimit-policy"]).toBeDefined();
    // Other accounts from the same address aren't affected.
    await attempt("other@example.com").expect(401);
  });

  it("doesn't count successful log-ins toward the limit", async () => {
    await createUser(t, { email: "asha@example.com" });
    for (let i = 0; i < 12; i++) await login(t, "asha@example.com");
  });
});

describe("authenticated requests", () => {
  it("return the signed-in user", async () => {
    const user = await createUser(t, { role: "doctor" });
    const { accessToken } = await login(t, user.email);
    const res = await me(accessToken).expect(200);
    expect(res.body).toMatchObject({ email: user.email, role: "doctor" });
    expect(res.body).not.toHaveProperty("passwordHash");
  });

  it("are refused without a valid access token", async () => {
    for (const header of [undefined, "Bearer", "Bearer nonsense", "Basic dXNlcjpwYXNz"]) {
      const req = t.api.get("/api/v1/me");
      const res = await (header ? req.set("Authorization", header) : req).expect(401);
      expect(res.body.error.code).toBe("UNAUTHENTICATED");
    }
  });

  it("are refused with a tampered access token", async () => {
    const user = await createUser(t);
    const { accessToken } = await login(t, user.email);
    const [header, payload, signature] = accessToken.split(".");
    const claims = JSON.parse(Buffer.from(payload!, "base64url").toString());
    const forged = Buffer.from(JSON.stringify({ ...claims, role: "doctor" })).toString("base64url");
    await me(`${header}.${forged}.${signature}`).expect(401);
  });

  it("are refused for an account deleted after log-in", async () => {
    const user = await createUser(t);
    const { accessToken } = await login(t, user.email);
    await db().delete(users).where(eq(users.email, user.email));
    await me(accessToken).expect(401);
  });
});

describe("refresh", () => {
  it("swaps the refresh token for a new one and issues a new access token", async () => {
    const user = await createUser(t);
    const { cookie } = await login(t, user.email);
    const res = await refresh(cookie).expect(200);
    expect(res.body.user.email).toBe(user.email);
    await me(res.body.accessToken).expect(200);
    const next = refreshCookieFrom(res.headers["set-cookie"]);
    expect(next).not.toBe(cookie);
    await refresh(next).expect(200);
  });

  it("refuses a missing, unknown or expired token, and clears the cookie", async () => {
    const res = await refresh().expect(401);
    expect(res.headers["set-cookie"]?.[0]).toMatch(/^antenatogram_refresh=;/);
    await refresh("antenatogram_refresh=made-up").expect(401);

    const user = await createUser(t);
    const { cookie } = await login(t, user.email);
    await db()
      .update(refreshTokens)
      .set({ expiresAt: past(1000) });
    await refresh(cookie).expect(401);
  });

  it("accepts a token replaced seconds ago, as when the browser lost the response", async () => {
    // A page reloaded while its refresh was in flight never stores the new cookie, so the
    // next page sends the old one. That must not log the user out.
    const user = await createUser(t);
    const { cookie } = await login(t, user.email);
    const lost = refreshCookieFrom((await refresh(cookie).expect(200)).headers["set-cookie"]);
    const res = await refresh(cookie).expect(200);
    const kept = refreshCookieFrom(res.headers["set-cookie"]);
    expect(kept).not.toBe(lost);
    await me(res.body.accessToken).expect(200);
    await refresh(kept).expect(200);
  });

  it("doesn't let reuse stretch the grace period", async () => {
    const user = await createUser(t);
    const { cookie } = await login(t, user.email);
    await refresh(cookie).expect(200);
    // Reused within the grace period: fine, but it doesn't restart the clock.
    await refresh(cookie).expect(200);
    await db()
      .update(refreshTokens)
      .set({ rotatedAt: past(ROTATION_GRACE_MS + 1000) })
      .where(isNotNull(refreshTokens.rotatedAt));
    await refresh(cookie).expect(401);
  });

  it("ends the whole session when a replaced token is reused later", async () => {
    const user = await createUser(t);
    const { cookie: stolen } = await login(t, user.email);
    const next = refreshCookieFrom((await refresh(stolen).expect(200)).headers["set-cookie"]);
    await db()
      .update(refreshTokens)
      .set({ rotatedAt: past(ROTATION_GRACE_MS + 1000) })
      .where(isNotNull(refreshTokens.rotatedAt));

    await refresh(stolen).expect(401);
    // The legitimate holder of the newer token is logged out too.
    await refresh(next).expect(401);
  });

  it("leaves other sessions alone when one is ended for reuse", async () => {
    const user = await createUser(t);
    const phone = await login(t, user.email);
    const laptop = await login(t, user.email);
    await refresh(phone.cookie).expect(200);
    await db()
      .update(refreshTokens)
      .set({ rotatedAt: past(ROTATION_GRACE_MS + 1000) })
      .where(isNotNull(refreshTokens.rotatedAt));
    await refresh(phone.cookie).expect(401);
    await refresh(laptop.cookie).expect(200);
  });

  it("refuses requests from another site", async () => {
    const user = await createUser(t);
    const { cookie } = await login(t, user.email);
    await t.api
      .post("/api/v1/auth/refresh")
      .set("Cookie", cookie)
      .set("Origin", "https://evil.example")
      .expect(403);
    await t.api
      .post("/api/v1/auth/refresh")
      .set("Cookie", cookie)
      .set("Sec-Fetch-Site", "cross-site")
      .expect(403);
    // The token wasn't used up by the refused requests.
    await refresh(cookie).expect(200);
  });
});

describe("logout", () => {
  it("ends this session only", async () => {
    const user = await createUser(t);
    const phone = await login(t, user.email);
    const laptop = await login(t, user.email);
    const res = await t.api
      .post("/api/v1/auth/logout")
      .set("Origin", ORIGIN)
      .set("Cookie", phone.cookie)
      .expect(204);
    expect(res.headers["set-cookie"]?.[0]).toMatch(/^antenatogram_refresh=;/);
    await refresh(phone.cookie).expect(401);
    await refresh(laptop.cookie).expect(200);
  });

  it("succeeds even without a session", async () => {
    await t.api.post("/api/v1/auth/logout").expect(204);
  });

  it("everywhere ends every session", async () => {
    const user = await createUser(t);
    const phone = await login(t, user.email);
    const laptop = await login(t, user.email);
    await t.api
      .post("/api/v1/auth/logout-all")
      .set("Authorization", `Bearer ${phone.accessToken}`)
      .expect(204);
    await refresh(phone.cookie).expect(401);
    await refresh(laptop.cookie).expect(401);
  });
});

describe("password reset", () => {
  const forgot = (email: string) =>
    t.api.post("/api/v1/auth/password/forgot").send({ email }).expect(202);
  const reset = (token: string, password = "a brand new password") =>
    t.api.post("/api/v1/auth/password/reset").send({ token, password });

  it("gives the same answer for unknown emails, without sending mail", async () => {
    const user = await createUser(t);
    const sentBefore = t.mailer.sent.length;
    const unknown = await forgot("nobody@example.com");
    expect(t.mailer.sent).toHaveLength(sentBefore);
    const known = await forgot(user.email);
    expect(known.body).toEqual(unknown.body);
    expect(t.mailer.sent).toHaveLength(sentBefore + 1);
    expect(t.mailer.sent.at(-1)!.text).toContain(`${ORIGIN}/reset-password?token=`);
  });

  it("sets the new password, logs out every session and sends a notice", async () => {
    const user = await createUser(t);
    const session = await login(t, user.email);
    await forgot(user.email);
    await reset(tokenFromLastMail(t, user.email)).expect(204);

    await refresh(session.cookie).expect(401);
    await t.api
      .post("/api/v1/auth/login")
      .send({ email: user.email, password: PASSWORD })
      .expect(401);
    await login(t, user.email, "a brand new password");
    expect(t.mailer.sent.at(-1)!.subject).toMatch(/password was changed/);
  });

  it("works once, and only the newest link works", async () => {
    const user = await createUser(t);
    await forgot(user.email);
    const first = tokenFromLastMail(t, user.email);
    await forgot(user.email);
    const second = tokenFromLastMail(t, user.email);
    await reset(first).expect(400);
    await reset(second).expect(204);
    await reset(second, "yet another password").expect(400);
  });

  it("expires after an hour", async () => {
    const user = await createUser(t);
    await forgot(user.email);
    await db()
      .update(emailTokens)
      .set({ expiresAt: past(1000) });
    const res = await reset(tokenFromLastMail(t, user.email)).expect(400);
    expect(res.body.error.code).toBe("INVALID_OR_EXPIRED_TOKEN");
  });

  it("also confirms the email of an unverified account", async () => {
    await register({
      fullName: "Asha",
      email: "asha@example.com",
      password: PASSWORD,
      role: "patient",
    });
    await forgot("asha@example.com");
    await reset(tokenFromLastMail(t, "asha@example.com")).expect(204);
    await login(t, "asha@example.com", "a brand new password");
  });

  it("enforces the password rules", async () => {
    const user = await createUser(t);
    await forgot(user.email);
    const res = await reset(tokenFromLastMail(t, user.email), "short").expect(400);
    expect(res.body.error.fields).toHaveProperty("password");
  });
});

describe("password change", () => {
  const change = (accessToken: string, cookie: string, body: object) =>
    t.api
      .post("/api/v1/auth/password/change")
      .set("Authorization", `Bearer ${accessToken}`)
      .set("Cookie", cookie)
      .send(body);

  it("needs the current password", async () => {
    const user = await createUser(t);
    const { accessToken, cookie } = await login(t, user.email);
    const res = await change(accessToken, cookie, {
      currentPassword: "not my password",
      newPassword: "a brand new password",
    }).expect(400);
    expect(res.body.error.fields).toEqual({ currentPassword: expect.any(String) });
  });

  it("keeps this session and logs out the others", async () => {
    const user = await createUser(t);
    const here = await login(t, user.email);
    const elsewhere = await login(t, user.email);
    await change(here.accessToken, here.cookie, {
      currentPassword: PASSWORD,
      newPassword: "a brand new password",
    }).expect(204);
    await refresh(here.cookie).expect(200);
    await refresh(elsewhere.cookie).expect(401);
    await login(t, user.email, "a brand new password");
  });

  it("requires log-in", async () => {
    await t.api
      .post("/api/v1/auth/password/change")
      .send({ currentPassword: PASSWORD, newPassword: "a brand new password" })
      .expect(401);
  });
});

describe("token cleanup", () => {
  it("deletes expired tokens and keeps live ones", async () => {
    const user = await createUser(t);
    await login(t, user.email);
    await login(t, user.email);
    const [first] = await db().select().from(refreshTokens);
    await db()
      .update(refreshTokens)
      .set({ expiresAt: past(1000) })
      .where(eq(refreshTokens.id, first!.id));
    await t.auth.deleteExpiredTokens();
    expect(await db().select().from(refreshTokens)).toHaveLength(1);
  });
});
