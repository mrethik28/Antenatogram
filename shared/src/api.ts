import type { Role } from "./constants.ts";

/** The signed-in user, as the API returns it. */
export interface User {
  id: string;
  email: string;
  fullName: string;
  role: Role;
  emailVerified: boolean;
  createdAt: string;
}

/** Returned by log-in and refresh. The refresh token travels only in an HttpOnly cookie. */
export interface Session {
  accessToken: string;
  /** Seconds until the access token expires. */
  expiresIn: number;
  user: User;
}

/** Stable, machine-readable error codes. The message is for people; branch on the code. */
export const ERROR_CODES = [
  "BAD_REQUEST",
  "VALIDATION_ERROR",
  "UNAUTHENTICATED",
  "INVALID_CREDENTIALS",
  "EMAIL_NOT_VERIFIED",
  "INVALID_OR_EXPIRED_TOKEN",
  "FORBIDDEN",
  "NOT_FOUND",
  "CONFLICT",
  "PAYLOAD_TOO_LARGE",
  "RATE_LIMITED",
  "INTERNAL",
] as const;
export type ErrorCode = (typeof ERROR_CODES)[number];

/** Every error response has this shape. */
export interface ApiError {
  error: {
    code: ErrorCode;
    message: string;
    /** For VALIDATION_ERROR: one message per invalid field, keyed by its path (e.g. "email"). */
    fields?: Record<string, string>;
  };
}
