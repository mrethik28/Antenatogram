import mysql from "mysql2/promise";
import { createDb, createPool } from "../src/db/client.ts";
import { runMigrations } from "../src/db/migrate.ts";
import { testEnv } from "./env.ts";

/**
 * Before any test runs: recreate the test database from scratch and apply every migration, so
 * tests always run against exactly the schema the migrations produce. Creating a database
 * needs the MySQL root account; the app's own user only has rights to its databases.
 */
export default async function setup() {
  const env = testEnv();
  const rootPassword = process.env.DB_ROOT_PASSWORD;
  if (!rootPassword) {
    throw new Error("DB_ROOT_PASSWORD must be set to create the test database (see .env.example).");
  }
  if (!/^\w+$/.test(env.DB_NAME) || !/^\w+$/.test(env.DB_USER)) {
    throw new Error("DB_NAME and DB_USER may only contain letters, digits and underscores.");
  }

  const root = await mysql.createConnection({
    host: env.DB_HOST,
    port: env.DB_PORT,
    user: "root",
    password: rootPassword,
    allowPublicKeyRetrieval: true,
  });
  try {
    await root.query(`DROP DATABASE IF EXISTS \`${env.DB_NAME}\``);
    await root.query(`CREATE DATABASE \`${env.DB_NAME}\``);
    await root.query(`GRANT ALL PRIVILEGES ON \`${env.DB_NAME}\`.* TO ?@'%'`, [env.DB_USER]);
  } finally {
    await root.end();
  }

  const pool = createPool(env);
  try {
    await runMigrations(createDb(pool));
  } finally {
    await pool.end();
  }
}
