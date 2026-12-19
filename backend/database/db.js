import mysql from "mysql2/promise";
import { env } from "../src/config/env.ts";
import { initRelations } from "./init.js";

export const pool = await mysql.createPool({
    host: env.DB_HOST,
    port: env.DB_PORT,
    user: env.DB_USER,
    password: env.DB_PASSWORD,
    database: env.DB_NAME,
    // MySQL 8.4 logs in with caching_sha2_password, which over a non-TLS connection needs the
    // server's public key. Fetching it is only safe when nothing sits between us and the
    // server, as with the local Docker database; a deployed database must use TLS instead.
    allowPublicKeyRetrieval: env.NODE_ENV !== "production",
    waitForConnections: true,
    queueLimit: 0,
    connectionLimit: 10
})

initRelations();