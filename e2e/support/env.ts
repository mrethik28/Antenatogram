import { existsSync, readFileSync } from "node:fs";
import { parseEnv } from "node:util";

/**
 * Settings for the end-to-end run. Values come from the environment (CI) or the repo's .env
 * (locally). The run uses its own database, ports and upload folder, so it never touches the
 * data or servers of `npm run dev`.
 */
const envFile = new URL("../../.env", import.meta.url);
const base: Record<string, string | undefined> = {
  ...(existsSync(envFile) ? parseEnv(readFileSync(envFile, "utf8")) : {}),
  ...process.env,
};

export const API_PORT = 8018;
export const WEB_PORT = 3018;
export const API_URL = `http://localhost:${API_PORT}`;
export const WEB_URL = `http://localhost:${WEB_PORT}`;
export const MAILPIT_URL = base.MAILPIT_URL ?? "http://localhost:8025";
export const DEMO_PASSWORD = "antenatogram-demo";

/** The environment for the API, the seed and the migrations during the run. */
export const e2eEnv: Record<string, string> = Object.fromEntries(
  Object.entries({
    ...base,
    NODE_ENV: "test",
    // Child processes inherit this environment, so add the suffix only once.
    DB_NAME: (base.DB_NAME ?? "antenatogram").replace(/(_e2e)?$/, "_e2e"),
    PORT: String(API_PORT),
    CORS_ORIGIN: WEB_URL,
    APP_URL: WEB_URL,
    // Each test sends its own X-Forwarded-For, so rate limits count each test as one visitor.
    TRUST_PROXY_HOPS: "1",
    UPLOAD_DIR: new URL("../.uploads", import.meta.url).pathname,
    LOG_LEVEL: "warn",
    VITE_API_URL: API_URL,
  }).filter((entry): entry is [string, string] => entry[1] !== undefined),
);
