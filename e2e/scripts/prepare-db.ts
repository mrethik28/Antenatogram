// Before the API starts: recreate the end-to-end database, apply the migrations and seed it.
import { execFileSync } from "node:child_process";
import mysql from "mysql2/promise";
import { e2eEnv } from "../support/env.ts";

const { DB_HOST = "127.0.0.1", DB_PORT = "3306", DB_NAME, DB_USER, DB_ROOT_PASSWORD } = e2eEnv;
if (!DB_ROOT_PASSWORD) throw new Error("DB_ROOT_PASSWORD must be set (see .env.example).");
if (!/^\w+_e2e$/.test(DB_NAME ?? "") || !/^\w+$/.test(DB_USER ?? "")) {
  throw new Error("Unexpected DB_NAME or DB_USER.");
}

const root = await mysql.createConnection({
  host: DB_HOST,
  port: Number(DB_PORT),
  user: "root",
  password: DB_ROOT_PASSWORD,
  allowPublicKeyRetrieval: true,
});
try {
  await root.query(`DROP DATABASE IF EXISTS \`${DB_NAME}\``);
  await root.query(`CREATE DATABASE \`${DB_NAME}\``);
  await root.query(`GRANT ALL PRIVILEGES ON \`${DB_NAME}\`.* TO ?@'%'`, [DB_USER]);
} finally {
  await root.end();
}

const repo = new URL("../..", import.meta.url).pathname;
for (const script of ["db:migrate", "db:seed"]) {
  execFileSync("npm", ["run", script, "-w", "backend", "--silent"], {
    cwd: repo,
    env: e2eEnv,
    stdio: ["ignore", "ignore", "inherit"],
  });
}
