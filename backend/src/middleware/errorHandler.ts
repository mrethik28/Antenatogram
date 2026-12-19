import type { ApiError } from "@antenatogram/shared";
import type { ErrorRequestHandler, RequestHandler } from "express";
import { ZodError } from "zod";
import { HttpError, notFound } from "../lib/errors.ts";

/** Turn validation issues into one message per field, keyed by its path (e.g. "email"). */
function fieldErrors(err: ZodError): Record<string, string> {
  const fields: Record<string, string> = {};
  for (const issue of err.issues) {
    const key = issue.path.join(".") || "_";
    fields[key] ??= issue.message;
  }
  return fields;
}

export const notFoundHandler: RequestHandler = (_req, _res, next) =>
  next(notFound("No such route."));

/**
 * The single place errors become responses. Errors meant for the client (HttpError, validation
 * failures, malformed bodies) are sent as they are; anything else is logged and becomes a
 * generic 500, so stack traces, SQL and other internals never reach the client.
 */
export const errorHandler: ErrorRequestHandler = (err, req, res, _next) => {
  let status = 500;
  let body: ApiError = { error: { code: "INTERNAL", message: "Something went wrong. Try again." } };

  if (err instanceof HttpError) {
    status = err.status;
    body = { error: { code: err.code, message: err.message, fields: err.fields } };
  } else if (err instanceof ZodError) {
    status = 400;
    body = {
      error: {
        code: "VALIDATION_ERROR",
        message: "Check the highlighted fields.",
        fields: fieldErrors(err),
      },
    };
  } else if (err?.type === "entity.parse.failed") {
    status = 400;
    body = { error: { code: "BAD_REQUEST", message: "The request body isn't valid JSON." } };
  } else if (err?.type === "entity.too.large") {
    status = 413;
    body = { error: { code: "PAYLOAD_TOO_LARGE", message: "The request is too large." } };
  } else if (typeof err?.status === "number" && err.status >= 400 && err.status < 500) {
    // Other client errors from Express or its body parser.
    status = err.status;
    body = { error: { code: "BAD_REQUEST", message: "The request is invalid." } };
  } else {
    req.log.error({ err }, "Unhandled error");
  }

  if (res.headersSent) return;
  res.status(status).json(body);
};
