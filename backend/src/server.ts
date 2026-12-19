import { createApp } from "./app.ts";
import { parseEnv } from "./config/env.ts";
import { createDb, createPool } from "./db/client.ts";
import { createLogger } from "./lib/logger.ts";
import { createSmtpMailer } from "./lib/mailer.ts";
import { createDiskStorage } from "./lib/storage.ts";

const env = parseEnv(process.env);
const logger = createLogger(env);
const pool = createPool(env);
const db = createDb(pool);
const pingDb = async () => {
  await pool.query("SELECT 1");
};

try {
  await pingDb();
} catch (err) {
  logger.fatal(
    { err },
    `Can't reach MySQL at ${env.DB_HOST}:${env.DB_PORT}. Is it running? Try \`npm run db:up\`.`,
  );
  await pool.end();
  process.exit(1);
}

const { app, auth } = createApp({
  env,
  db,
  mailer: createSmtpMailer(env),
  logger,
  storage: await createDiskStorage(env.UPLOAD_DIR),
  pingDb,
});

const server = app.listen(env.PORT, () => {
  logger.info(`API listening on http://localhost:${env.PORT}`);
});

// Clear out tokens that can no longer be used, hourly.
const cleanup = setInterval(
  () => auth.deleteExpiredTokens().catch((err) => logger.error({ err }, "Token cleanup failed")),
  60 * 60 * 1000,
);
cleanup.unref();

// Stop taking new requests, let in-flight ones finish, then close the database pool.
let stopping = false;
async function shutdown(signal: string) {
  if (stopping) return;
  stopping = true;
  logger.info(`${signal} received; shutting down`);
  clearInterval(cleanup);
  const force = setTimeout(() => process.exit(1), 10_000);
  force.unref();
  server.close(async () => {
    await pool.end();
    process.exit(0);
  });
  server.closeIdleConnections();
}
process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("SIGTERM", () => void shutdown("SIGTERM"));
