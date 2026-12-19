import { parseEnv, type Env } from "../src/config/env.ts";

/** Settings for tests: the real ones, pointed at a separate `<name>_test` database. */
export function testEnv(): Env {
  const base = parseEnv(process.env);
  return parseEnv({
    ...process.env,
    NODE_ENV: "test",
    LOG_LEVEL: "silent",
    DB_NAME: `${base.DB_NAME}_test`,
  });
}
