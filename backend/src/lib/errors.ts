import type { ErrorCode } from "@antenatogram/shared";

/**
 * An error that is safe to show the client: its status, code and message go out as they are.
 * Anything else that's thrown becomes a generic 500, so internal details never leak.
 */
export class HttpError extends Error {
  constructor(
    readonly status: number,
    readonly code: ErrorCode,
    message: string,
    readonly fields?: Record<string, string>,
  ) {
    super(message);
    this.name = "HttpError";
  }
}

export const badRequest = (message = "The request is invalid.") =>
  new HttpError(400, "BAD_REQUEST", message);

export const unauthenticated = (message = "Log in to continue.") =>
  new HttpError(401, "UNAUTHENTICATED", message);

export const forbidden = (message = "You don't have access to this.") =>
  new HttpError(403, "FORBIDDEN", message);

/** Also used for things that exist but the caller may not see, so it doesn't confirm they exist. */
export const notFound = (message = "Not found.") => new HttpError(404, "NOT_FOUND", message);
