import { drizzle } from "drizzle-orm/mysql2";
import mysql from "mysql2/promise";
import type { Env } from "../config/env.ts";
import * as schema from "./schema.ts";

type DbConfig = Pick<
  Env,
  "DB_HOST" | "DB_PORT" | "DB_NAME" | "DB_USER" | "DB_PASSWORD" | "NODE_ENV"
>;

export function createPool(config: DbConfig) {
  return mysql.createPool({
    host: config.DB_HOST,
    port: config.DB_PORT,
    user: config.DB_USER,
    password: config.DB_PASSWORD,
    database: config.DB_NAME,
    connectionLimit: 10,
    // Read and write every DATETIME as UTC, whatever the server's or this machine's time zone.
    timezone: "Z",
    // MySQL 8.4 logs in with caching_sha2_password, which over a non-TLS connection needs the
    // server's public key. Fetching it is only safe when nothing sits between us and the
    // server, as with the local Docker database; a deployed database must use TLS instead.
    allowPublicKeyRetrieval: config.NODE_ENV !== "production",
  });
}

export function createDb(pool: mysql.Pool) {
  return drizzle({ client: pool, schema, mode: "default", casing: "snake_case" });
}

export type Db = ReturnType<typeof createDb>;
/** A transaction handle; it has the same query methods as Db. */
export type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];
