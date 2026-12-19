import type { Role } from "@antenatogram/shared";
import { sql } from "drizzle-orm";
import request from "supertest";
import { afterAll, beforeAll, beforeEach } from "vitest";
import { createApp } from "../src/app.ts";
import { createDb, createPool, type Db } from "../src/db/client.ts";
import { createLogger } from "../src/lib/logger.ts";
import { createMemoryMailer } from "../src/lib/mailer.ts";
import { testEnv } from "./env.ts";

export const env = testEnv();
export const ORIGIN = env.CORS_ORIGIN;

/**
 * Connect to the test database for this file, and empty every table before each test.
 * Returns a getter, since the connection is only made in beforeAll.
 */
export function useTestDb(): () => Db {
  let pool: ReturnType<typeof createPool>;
  let db: Db;
  beforeAll(() => {
    pool = createPool(env);
    db = createDb(pool);
  });
  beforeEach(async () => {
    const [rows] = await pool.query<(import("mysql2").RowDataPacket & { name: string })[]>(
      "SELECT table_name AS name FROM information_schema.tables WHERE table_schema = ? AND table_name <> '__drizzle_migrations'",
      [env.DB_NAME],
    );
    await pool.query("SET FOREIGN_KEY_CHECKS = 0");
    for (const { name } of rows) await pool.query(`TRUNCATE TABLE \`${name}\``);
    await pool.query("SET FOREIGN_KEY_CHECKS = 1");
  });
  afterAll(async () => {
    await pool?.end();
  });
  return () => db;
}

/** A fresh app (with fresh rate limits) whose emails are kept in memory. */
export function makeApp(db: Db) {
  const mailer = createMemoryMailer();
  const logger = createLogger(env);
  const { app, auth } = createApp({
    env,
    db,
    mailer,
    logger,
    pingDb: async () => {
      await db.execute(sql`SELECT 1`);
    },
  });
  return { app, auth, mailer, api: request(app) };
}
export type TestApp = ReturnType<typeof makeApp>;

/** The token from the link in the most recent email to this address. */
export function tokenFromLastMail(t: TestApp, to: string): string {
  const mail = t.mailer.sent.findLast((m) => m.to === to);
  const token = mail?.text.match(/[?&]token=([\w-]+)/)?.[1];
  if (!token) throw new Error(`No email with a token was sent to ${to}`);
  return token;
}

let counter = 0;
export const PASSWORD = "correct horse battery";

/** Register and verify an account through the API. */
export async function createUser(
  t: TestApp,
  overrides: { role?: Role; email?: string; password?: string; fullName?: string } = {},
) {
  const user = {
    fullName: "Asha Rao",
    email: `user${++counter}@example.com`,
    password: PASSWORD,
    role: "patient" as Role,
    ...overrides,
  };
  await t.api.post("/api/v1/auth/register").send(user).expect(202);
  await t.api
    .post("/api/v1/auth/verify-email")
    .send({ token: tokenFromLastMail(t, user.email) })
    .expect(204);
  return user;
}

/** Log in and return the access token and refresh cookie. */
export async function login(t: TestApp, email: string, password = PASSWORD) {
  const res = await t.api.post("/api/v1/auth/login").send({ email, password }).expect(200);
  return {
    accessToken: res.body.accessToken as string,
    cookie: refreshCookieFrom(res.headers["set-cookie"]),
    body: res.body,
  };
}

/** The `name=value` part of the refresh cookie from a Set-Cookie header. */
export function refreshCookieFrom(setCookie: string | string[] | undefined): string {
  const all = Array.isArray(setCookie) ? setCookie : setCookie ? [setCookie] : [];
  const cookie = all.find((c) => c.startsWith("antenatogram_refresh="));
  if (!cookie) throw new Error("No refresh cookie was set");
  return cookie.split(";")[0]!;
}
