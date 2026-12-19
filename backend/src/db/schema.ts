import { ROLES } from "@antenatogram/shared";
import { sql } from "drizzle-orm";
import { char, datetime, index, mysqlEnum, mysqlTable, varchar } from "drizzle-orm/mysql-core";

/**
 * Conventions:
 * - Primary keys are UUIDv7 strings: random enough to be unguessable, and time-ordered so
 *   inserts stay at the end of the index.
 * - Every timestamp is UTC with millisecond precision (the connection runs in UTC).
 * - Tokens are never stored, only their SHA-256 hashes, so a leaked database can't be used to
 *   log in or reset passwords.
 */
const id = () => char("id", { length: 36 }).primaryKey();
const timestamp = (name: string) => datetime(name, { mode: "date", fsp: 3 });
const createdAt = () =>
  timestamp("created_at")
    .notNull()
    .default(sql`(CURRENT_TIMESTAMP(3))`);
const sha256 = (name: string) => char(name, { length: 64 });

export const users = mysqlTable("users", {
  id: id(),
  /** Stored lowercased; see EmailSchema. */
  email: varchar("email", { length: 254 }).notNull().unique(),
  passwordHash: varchar("password_hash", { length: 255 }).notNull(),
  fullName: varchar("full_name", { length: 100 }).notNull(),
  role: mysqlEnum("role", ROLES).notNull(),
  emailVerifiedAt: timestamp("email_verified_at"),
  createdAt: createdAt(),
  updatedAt: timestamp("updated_at")
    .notNull()
    .default(sql`(CURRENT_TIMESTAMP(3))`)
    .$onUpdate(() => new Date()),
});

/**
 * One row per refresh token. Every refresh replaces the token with a new one in the same
 * family (one family per log-in). Presenting a token that was already replaced means it was
 * copied, so the whole family is revoked.
 */
export const refreshTokens = mysqlTable(
  "refresh_tokens",
  {
    id: id(),
    userId: char("user_id", { length: 36 })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    familyId: char("family_id", { length: 36 }).notNull(),
    tokenHash: sha256("token_hash").notNull().unique(),
    expiresAt: timestamp("expires_at").notNull(),
    /** Set when this token was exchanged for its successor. */
    rotatedAt: timestamp("rotated_at"),
    /** Set on log-out, password change, or suspected theft. */
    revokedAt: timestamp("revoked_at"),
    createdAt: createdAt(),
  },
  (t) => [
    index("refresh_tokens_user_idx").on(t.userId),
    index("refresh_tokens_family_idx").on(t.familyId),
    index("refresh_tokens_expires_idx").on(t.expiresAt),
  ],
);

export const EMAIL_TOKEN_PURPOSES = ["verify_email", "reset_password"] as const;
export type EmailTokenPurpose = (typeof EMAIL_TOKEN_PURPOSES)[number];

/** Single-use tokens sent by email for verifying an address or resetting a password. */
export const emailTokens = mysqlTable(
  "email_tokens",
  {
    id: id(),
    userId: char("user_id", { length: 36 })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    purpose: mysqlEnum("purpose", EMAIL_TOKEN_PURPOSES).notNull(),
    tokenHash: sha256("token_hash").notNull().unique(),
    expiresAt: timestamp("expires_at").notNull(),
    usedAt: timestamp("used_at"),
    createdAt: createdAt(),
  },
  (t) => [
    index("email_tokens_user_purpose_idx").on(t.userId, t.purpose),
    index("email_tokens_expires_idx").on(t.expiresAt),
  ],
);

export type UserRow = typeof users.$inferSelect;
