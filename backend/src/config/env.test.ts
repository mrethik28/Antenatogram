import { describe, expect, it } from "vitest";
import { parseEnv } from "./env.ts";

const valid = { DB_USER: "app", DB_PASSWORD: "secret", JWT_SECRET: "x".repeat(32) };

describe("parseEnv", () => {
  it("fills in defaults", () => {
    expect(parseEnv(valid)).toMatchObject({
      NODE_ENV: "development",
      PORT: 8008,
      CORS_ORIGIN: "http://localhost:3000",
      APP_URL: "http://localhost:3000",
      DB_HOST: "127.0.0.1",
      DB_PORT: 3306,
      DB_NAME: "antenatogram",
      SMTP_PORT: 1025,
      SMTP_SECURE: false,
      TRUST_PROXY_HOPS: 0,
    });
  });

  it("turns numeric and boolean strings into values", () => {
    expect(parseEnv({ ...valid, PORT: "9000", SMTP_SECURE: "true" })).toMatchObject({
      PORT: 9000,
      SMTP_SECURE: true,
    });
    expect(parseEnv({ ...valid, SMTP_SECURE: "false" }).SMTP_SECURE).toBe(false);
  });

  it("uses APP_URL for email links when set, without a trailing slash", () => {
    expect(parseEnv({ ...valid, APP_URL: "https://app.example.com/" }).APP_URL).toBe(
      "https://app.example.com",
    );
  });

  it("lists every missing secret at once", () => {
    expect(() => parseEnv({})).toThrow(/DB_USER[\s\S]*DB_PASSWORD[\s\S]*JWT_SECRET/);
  });

  it("rejects a short JWT secret", () => {
    expect(() => parseEnv({ ...valid, JWT_SECRET: "short" })).toThrow(/JWT_SECRET/);
  });

  it("rejects a CORS origin that isn't a URL", () => {
    expect(() => parseEnv({ ...valid, CORS_ORIGIN: "localhost" })).toThrow(/CORS_ORIGIN/);
  });
});
