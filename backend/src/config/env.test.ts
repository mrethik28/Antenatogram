import { describe, expect, it, vi } from "vitest";

// env.ts validates process.env on import; give it a valid one so importing the module works.
vi.stubEnv("DB_USER", "app");
vi.stubEnv("DB_PASSWORD", "secret");
vi.stubEnv("JWT_SECRET", "x".repeat(32));
const { parseEnv } = await import("./env.ts");

const valid = { DB_USER: "app", DB_PASSWORD: "secret", JWT_SECRET: "x".repeat(32) };

describe("parseEnv", () => {
  it("fills in defaults", () => {
    const env = parseEnv(valid);
    expect(env).toMatchObject({
      NODE_ENV: "development",
      PORT: 8008,
      CORS_ORIGIN: "http://localhost:3000",
      DB_HOST: "127.0.0.1",
      DB_PORT: 3306,
      DB_NAME: "antenatogram",
    });
  });

  it("turns numeric strings into numbers", () => {
    expect(parseEnv({ ...valid, PORT: "9000", DB_PORT: "3307" })).toMatchObject({
      PORT: 9000,
      DB_PORT: 3307,
    });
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
