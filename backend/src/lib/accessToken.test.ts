import jwt from "jsonwebtoken";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ACCESS_TOKEN_TTL_SECONDS, signAccessToken, verifyAccessToken } from "./accessToken.ts";

const SECRET = "s".repeat(32);
const claims = { userId: "0190a0a0-0000-7000-8000-000000000001", role: "patient" as const };
const valid = { issuer: "antenatogram-api", audience: "antenatogram-web", subject: claims.userId };

describe("access tokens", () => {
  afterEach(() => vi.useRealTimers());

  it("round-trips the user id and role", () => {
    expect(verifyAccessToken(signAccessToken(claims, SECRET), SECRET)).toEqual(claims);
  });

  it("expire after 15 minutes", () => {
    vi.useFakeTimers();
    const token = signAccessToken(claims, SECRET);
    vi.advanceTimersByTime((ACCESS_TOKEN_TTL_SECONDS - 1) * 1000);
    expect(verifyAccessToken(token, SECRET)).toEqual(claims);
    vi.advanceTimersByTime(2000);
    expect(verifyAccessToken(token, SECRET)).toBeNull();
  });

  it("reject a token signed with another secret", () => {
    expect(verifyAccessToken(signAccessToken(claims, "o".repeat(32)), SECRET)).toBeNull();
  });

  it("reject an unsigned token (alg: none)", () => {
    const unsigned = jwt.sign({ role: "doctor" }, "", { algorithm: "none", ...valid });
    expect(verifyAccessToken(unsigned, SECRET)).toBeNull();
  });

  it("reject another algorithm, even with the right secret", () => {
    const hs512 = jwt.sign({ role: "patient" }, SECRET, { algorithm: "HS512", ...valid });
    expect(verifyAccessToken(hs512, SECRET)).toBeNull();
  });

  it("reject the wrong issuer or audience", () => {
    const sign = (opts: jwt.SignOptions) =>
      jwt.sign({ role: "patient" }, SECRET, { algorithm: "HS256", ...valid, ...opts });
    expect(verifyAccessToken(sign({ issuer: "someone-else" }), SECRET)).toBeNull();
    expect(verifyAccessToken(sign({ audience: "someone-else" }), SECRET)).toBeNull();
  });

  it("reject a payload with an unknown role", () => {
    const admin = jwt.sign({ role: "admin" }, SECRET, { algorithm: "HS256", ...valid });
    expect(verifyAccessToken(admin, SECRET)).toBeNull();
  });

  it("reject garbage", () => {
    expect(verifyAccessToken("not-a-token", SECRET)).toBeNull();
    expect(verifyAccessToken("", SECRET)).toBeNull();
  });
});
