// `npm run db:migrate`: bring the database's schema up to date.
import { parseEnv } from "../config/env.ts";
import { createDb, createPool } from "../db/client.ts";
import { runMigrations } from "../db/migrate.ts";

const env = parseEnv(process.env);
const pool = createPool(env);
try {
  await runMigrations(createDb(pool));
  console.log(`Migrations applied to ${env.DB_NAME}.`);
} finally {
  await pool.end();
}
