import { migrate } from "drizzle-orm/mysql2/migrator";
import { fileURLToPath } from "node:url";
import type { Db } from "./client.ts";

export const MIGRATIONS_FOLDER = fileURLToPath(new URL("../../drizzle", import.meta.url));

/** Apply every migration in backend/drizzle that hasn't run yet. Safe to run repeatedly. */
export async function runMigrations(db: Db) {
  await migrate(db, { migrationsFolder: MIGRATIONS_FOLDER });
}
