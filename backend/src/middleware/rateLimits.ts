import type { ApiError } from "@antenatogram/shared";
import type { Request, RequestHandler } from "express";
import { ipKeyGenerator, rateLimit, type Options } from "express-rate-limit";

const MINUTE = 60 * 1000;

function limiter(options: Partial<Options>): RequestHandler {
  return rateLimit({
    standardHeaders: "draft-8",
    legacyHeaders: false,
    handler: (_req, res, _next, opts) => {
      const body: ApiError = {
        error: {
          code: "RATE_LIMITED",
          message: "Too many attempts. Wait a few minutes and try again.",
        },
      };
      res.status(opts.statusCode).json(body);
    },
    ...options,
  });
}

/** Per-IP key; IPv6 addresses are grouped by /56 so one machine can't rotate through them. */
const ipKey = (req: Request) => ipKeyGenerator(req.ip ?? "unknown");

/** Per IP and email together, so one person's typos can't lock out everyone behind a shared IP. */
const ipAndEmailKey = (req: Request) => {
  const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
  return `${ipKey(req)}|${email}`;
};

export interface RateLimits {
  /** Every auth route, per IP. */
  auth: RequestHandler;
  /** Failed log-ins, per IP and email. Successful ones don't count. */
  login: RequestHandler;
  /** Routes that send email, per IP and email. */
  email: RequestHandler;
  /** Entering doctor–patient invite codes, per doctor, so codes can't be guessed. */
  inviteRedeem: RequestHandler;
}

export function createRateLimits(): RateLimits {
  return {
    auth: limiter({ windowMs: 15 * MINUTE, limit: 100, keyGenerator: ipKey }),
    login: limiter({
      windowMs: 15 * MINUTE,
      limit: 10,
      keyGenerator: ipAndEmailKey,
      skipSuccessfulRequests: true,
    }),
    email: limiter({ windowMs: 60 * MINUTE, limit: 5, keyGenerator: ipAndEmailKey }),
    inviteRedeem: limiter({
      windowMs: 60 * MINUTE,
      limit: 10,
      // Runs after requireAuth, so the doctor's id is known.
      keyGenerator: (req) => req.auth?.userId ?? ipKey(req),
      skipSuccessfulRequests: true,
    }),
  };
}
