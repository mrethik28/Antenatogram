import type {
  ChangePasswordInput,
  LoginInput,
  RegisterInput,
  ResetPasswordInput,
  Session,
  User,
} from "@antenatogram/shared";
import { and, eq, gt, inArray, isNull, lt, ne, or } from "drizzle-orm";
import type { Env } from "../../config/env.ts";
import type { Db, Tx } from "../../db/client.ts";
import {
  emailTokens,
  refreshTokens,
  users,
  type EmailTokenPurpose,
  type UserRow,
} from "../../db/schema.ts";
import { ACCESS_TOKEN_TTL_SECONDS, signAccessToken } from "../../lib/accessToken.ts";
import { newId, randomToken, sha256 } from "../../lib/crypto.ts";
import { isDuplicateKey } from "../../lib/dbErrors.ts";
import { HttpError, unauthenticated } from "../../lib/errors.ts";
import type { Logger } from "../../lib/logger.ts";
import type { Mail, Mailer } from "../../lib/mailer.ts";
import { getDummyHash, hashPassword, verifyPassword } from "../../lib/password.ts";
import {
  accountExistsMail,
  passwordChangedMail,
  resetPasswordMail,
  verifyEmailMail,
} from "./emails.ts";

const DAY_MS = 24 * 60 * 60 * 1000;
export const REFRESH_TOKEN_TTL_MS = 30 * DAY_MS;
const VERIFY_EMAIL_TTL_MS = DAY_MS;
const RESET_PASSWORD_TTL_MS = 60 * 60 * 1000;

/**
 * A refresh token that was replaced this recently can be used once more. That happens when a
 * browser loses the response carrying the new cookie (a page reloaded mid-refresh); treating
 * it as theft, or refusing it, would log the user out. Later reuse means the token was copied.
 */
export const ROTATION_GRACE_MS = 10_000;

const msFromNow = (ms: number) => new Date(Date.now() + ms);

export function toUser(row: UserRow): User {
  return {
    id: row.id,
    email: row.email,
    fullName: row.fullName,
    role: row.role,
    emailVerified: row.emailVerifiedAt !== null,
    createdAt: row.createdAt.toISOString(),
  };
}

const invalidLinkToken = () =>
  new HttpError(
    400,
    "INVALID_OR_EXPIRED_TOKEN",
    "This link is invalid or has expired. Request a new one.",
  );

export interface AuthServiceDeps {
  db: Db;
  env: Env;
  mailer: Mailer;
  logger: Logger;
}

/** The result of logging in or refreshing: a session for the client, plus the cookie's value. */
export interface IssuedSession {
  session: Session;
  refreshToken: string;
}

export function createAuthService({ db, env, mailer, logger }: AuthServiceDeps) {
  const link = (path: string, token?: string) =>
    token ? `${env.APP_URL}${path}?token=${encodeURIComponent(token)}` : `${env.APP_URL}${path}`;

  /**
   * Send without waiting. Requests take the same time whether or not an email goes out, so
   * timing can't reveal which addresses have accounts, and a mail outage can't break sign-up.
   */
  function sendInBackground(mail: Mail) {
    mailer.send(mail).catch((err: unknown) => {
      logger.error({ err, subject: mail.subject }, "Failed to send email");
    });
  }

  async function findUserByEmail(email: string) {
    const [row] = await db.select().from(users).where(eq(users.email, email)).limit(1);
    return row;
  }

  async function findUserById(id: string) {
    const [row] = await db.select().from(users).where(eq(users.id, id)).limit(1);
    return row;
  }

  /** Issue a single-use email token, cancelling any earlier unused one with the same purpose. */
  async function issueEmailToken(tx: Db | Tx, userId: string, purpose: EmailTokenPurpose) {
    // Find earlier tokens with a plain read, then cancel them by id. An UPDATE that searched by
    // user would lock the index gap where new tokens go (even when nothing matched), so
    // concurrent sign-ups deadlocked on each other's inserts.
    const earlier = await tx
      .select({ id: emailTokens.id })
      .from(emailTokens)
      .where(
        and(
          eq(emailTokens.userId, userId),
          eq(emailTokens.purpose, purpose),
          isNull(emailTokens.usedAt),
        ),
      );
    if (earlier.length > 0) {
      await tx
        .update(emailTokens)
        .set({ usedAt: new Date() })
        .where(
          and(
            inArray(
              emailTokens.id,
              earlier.map((t) => t.id),
            ),
            isNull(emailTokens.usedAt),
          ),
        );
    }
    const token = randomToken();
    await tx.insert(emailTokens).values({
      id: newId(),
      userId,
      purpose,
      tokenHash: sha256(token),
      expiresAt: msFromNow(
        purpose === "verify_email" ? VERIFY_EMAIL_TTL_MS : RESET_PASSWORD_TTL_MS,
      ),
    });
    return token;
  }

  /** Mark an email token used and return its user id, or throw if it's unknown, used or expired. */
  async function consumeEmailToken(tx: Tx, token: string, purpose: EmailTokenPurpose) {
    const [row] = await tx
      .select()
      .from(emailTokens)
      .where(
        and(
          eq(emailTokens.tokenHash, sha256(token)),
          eq(emailTokens.purpose, purpose),
          isNull(emailTokens.usedAt),
          gt(emailTokens.expiresAt, new Date()),
        ),
      )
      .for("update");
    if (!row) throw invalidLinkToken();
    await tx.update(emailTokens).set({ usedAt: new Date() }).where(eq(emailTokens.id, row.id));
    return row.userId;
  }

  /** Start a new session (a new refresh token family) for a user. */
  async function startSession(user: UserRow): Promise<IssuedSession> {
    const refreshToken = randomToken();
    await db.insert(refreshTokens).values({
      id: newId(),
      userId: user.id,
      familyId: newId(),
      tokenHash: sha256(refreshToken),
      expiresAt: msFromNow(REFRESH_TOKEN_TTL_MS),
    });
    return { session: sessionFor(user), refreshToken };
  }

  function sessionFor(user: UserRow): Session {
    return {
      accessToken: signAccessToken({ userId: user.id, role: user.role }, env.JWT_SECRET),
      expiresIn: ACCESS_TOKEN_TTL_SECONDS,
      user: toUser(user),
    };
  }

  async function revokeFamily(tx: Db | Tx, familyId: string) {
    await tx
      .update(refreshTokens)
      .set({ revokedAt: new Date() })
      .where(and(eq(refreshTokens.familyId, familyId), isNull(refreshTokens.revokedAt)));
  }

  /** Revoke every session a user has, except optionally one family (the caller's own). */
  async function revokeAllSessions(tx: Db | Tx, userId: string, exceptFamilyId?: string) {
    await tx
      .update(refreshTokens)
      .set({ revokedAt: new Date() })
      .where(
        and(
          eq(refreshTokens.userId, userId),
          isNull(refreshTokens.revokedAt),
          exceptFamilyId ? ne(refreshTokens.familyId, exceptFamilyId) : undefined,
        ),
      );
  }

  async function familyOf(refreshToken: string | undefined) {
    if (!refreshToken) return undefined;
    const [row] = await db
      .select({ familyId: refreshTokens.familyId, userId: refreshTokens.userId })
      .from(refreshTokens)
      .where(eq(refreshTokens.tokenHash, sha256(refreshToken)))
      .limit(1);
    return row;
  }

  return {
    /**
     * Create an account and email a verification link. The response is the same whether or not
     * the email is already registered; if it is, its owner gets an email saying so instead.
     */
    async register(input: RegisterInput & { email: string }): Promise<void> {
      // Hash first, so both outcomes take as long as each other.
      const passwordHash = await hashPassword(input.password);
      const notifyExisting = (existing: UserRow) =>
        sendInBackground(
          accountExistsMail(
            existing.email,
            existing.fullName,
            link("/login"),
            link("/forgot-password"),
          ),
        );

      const existing = await findUserByEmail(input.email);
      if (existing) return notifyExisting(existing);

      const userId = newId();
      let token: string;
      try {
        token = await db.transaction(async (tx) => {
          await tx.insert(users).values({
            id: userId,
            email: input.email,
            passwordHash,
            fullName: input.fullName,
            role: input.role,
          });
          return issueEmailToken(tx, userId, "verify_email");
        });
      } catch (err) {
        // Someone registered the same email between our check and the insert.
        if (!isDuplicateKey(err)) throw err;
        const winner = await findUserByEmail(input.email);
        if (winner) notifyExisting(winner);
        return;
      }
      sendInBackground(verifyEmailMail(input.email, input.fullName, link("/verify-email", token)));
    },

    async login(input: LoginInput & { email: string }): Promise<IssuedSession> {
      const user = await findUserByEmail(input.email);
      // Verify against a dummy hash for unknown emails, so timing doesn't reveal which exist.
      const valid = await verifyPassword(
        user?.passwordHash ?? (await getDummyHash()),
        input.password,
      );
      if (!user || !valid) {
        throw new HttpError(401, "INVALID_CREDENTIALS", "Invalid email or password.");
      }
      // Only reached with the right password, so this reveals nothing to a stranger.
      if (!user.emailVerifiedAt) {
        throw new HttpError(
          403,
          "EMAIL_NOT_VERIFIED",
          "Confirm your email address first. Check your inbox for the link, or ask for a new one.",
        );
      }
      return startSession(user);
    },

    /**
     * Exchange a refresh token for a new access token and a new refresh token. Each refresh
     * token works once, plus again within its grace period. Reusing one after that means it
     * was copied: every token in its family is revoked, logging out the thief and the user.
     */
    async refresh(refreshToken: string | undefined): Promise<IssuedSession> {
      if (!refreshToken) throw unauthenticated();
      const outcome = await db.transaction(async (tx) => {
        const [row] = await tx
          .select()
          .from(refreshTokens)
          .where(eq(refreshTokens.tokenHash, sha256(refreshToken)))
          .for("update");
        if (!row || row.revokedAt || row.expiresAt <= new Date()) return { ok: false as const };

        if (row.rotatedAt) {
          const sinceRotation = Date.now() - row.rotatedAt.getTime();
          if (sinceRotation > ROTATION_GRACE_MS) {
            await revokeFamily(tx, row.familyId);
            return { ok: false as const, reused: { userId: row.userId, familyId: row.familyId } };
          }
          // Within the grace period: issue another token in the same family below.
        }

        const user = await tx.select().from(users).where(eq(users.id, row.userId)).limit(1);
        if (!user[0]) return { ok: false as const };

        const next = randomToken();
        // Keep the first rotation time, so reusing the token can't stretch its grace period.
        if (!row.rotatedAt) {
          await tx
            .update(refreshTokens)
            .set({ rotatedAt: new Date() })
            .where(eq(refreshTokens.id, row.id));
        }
        await tx.insert(refreshTokens).values({
          id: newId(),
          userId: row.userId,
          familyId: row.familyId,
          tokenHash: sha256(next),
          expiresAt: msFromNow(REFRESH_TOKEN_TTL_MS),
        });
        return { ok: true as const, user: user[0], refreshToken: next };
      });

      if (!outcome.ok) {
        if (outcome.reused) {
          logger.warn(outcome.reused, "Refresh token reused; revoked its session");
        }
        throw unauthenticated("Your session has ended. Log in again.");
      }
      return { session: sessionFor(outcome.user), refreshToken: outcome.refreshToken };
    },

    /** End the session this refresh token belongs to. Unknown tokens are ignored. */
    async logout(refreshToken: string | undefined): Promise<void> {
      const family = await familyOf(refreshToken);
      if (family) await revokeFamily(db, family.familyId);
    },

    async logoutEverywhere(userId: string): Promise<void> {
      await revokeAllSessions(db, userId);
    },

    async verifyEmail(token: string): Promise<void> {
      await db.transaction(async (tx) => {
        const userId = await consumeEmailToken(tx, token, "verify_email");
        await tx
          .update(users)
          .set({ emailVerifiedAt: new Date() })
          .where(and(eq(users.id, userId), isNull(users.emailVerifiedAt)));
      });
    },

    /** Email a new verification link, if the address has an unverified account. */
    async resendVerification(email: string): Promise<void> {
      const user = await findUserByEmail(email);
      if (!user || user.emailVerifiedAt) return;
      const token = await issueEmailToken(db, user.id, "verify_email");
      sendInBackground(verifyEmailMail(user.email, user.fullName, link("/verify-email", token)));
    },

    /** Email a password reset link, if the address has an account. */
    async forgotPassword(email: string): Promise<void> {
      const user = await findUserByEmail(email);
      if (!user) return;
      const token = await issueEmailToken(db, user.id, "reset_password");
      sendInBackground(
        resetPasswordMail(user.email, user.fullName, link("/reset-password", token)),
      );
    },

    /**
     * Set a new password from a reset link. Clicking the emailed link also proves the address,
     * so the account counts as verified. Every session is logged out.
     */
    async resetPassword(input: ResetPasswordInput): Promise<void> {
      const passwordHash = await hashPassword(input.password);
      const user = await db.transaction(async (tx) => {
        const userId = await consumeEmailToken(tx, input.token, "reset_password");
        const [row] = await tx.select().from(users).where(eq(users.id, userId)).for("update");
        if (!row) throw invalidLinkToken();
        await tx
          .update(users)
          .set({ passwordHash, emailVerifiedAt: row.emailVerifiedAt ?? new Date() })
          .where(eq(users.id, userId));
        await revokeAllSessions(tx, userId);
        return row;
      });
      sendInBackground(passwordChangedMail(user.email, user.fullName, link("/forgot-password")));
    },

    /** Change the password of a logged-in user. Their other sessions are logged out. */
    async changePassword(
      userId: string,
      input: ChangePasswordInput,
      currentRefreshToken: string | undefined,
    ): Promise<void> {
      const user = await findUserById(userId);
      if (!user) throw unauthenticated();
      if (!(await verifyPassword(user.passwordHash, input.currentPassword))) {
        throw new HttpError(400, "VALIDATION_ERROR", "Check the highlighted fields.", {
          currentPassword: "Your current password is incorrect",
        });
      }
      const passwordHash = await hashPassword(input.newPassword);
      const family = await familyOf(currentRefreshToken);
      await db.transaction(async (tx) => {
        await tx.update(users).set({ passwordHash }).where(eq(users.id, userId));
        await revokeAllSessions(
          tx,
          userId,
          family?.userId === userId ? family.familyId : undefined,
        );
      });
      sendInBackground(passwordChangedMail(user.email, user.fullName, link("/forgot-password")));
    },

    async getUser(userId: string): Promise<User | undefined> {
      const row = await findUserById(userId);
      return row && toUser(row);
    },

    /** Delete tokens nobody can use any more. Run periodically. */
    async deleteExpiredTokens(): Promise<void> {
      const now = new Date();
      await db.delete(refreshTokens).where(lt(refreshTokens.expiresAt, now));
      await db
        .delete(emailTokens)
        .where(or(lt(emailTokens.expiresAt, now), lt(emailTokens.usedAt, msFromNow(-DAY_MS))));
    },
  };
}

export type AuthService = ReturnType<typeof createAuthService>;
