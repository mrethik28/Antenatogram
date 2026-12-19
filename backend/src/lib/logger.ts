import { pino, type Logger } from "pino";
import type { Env } from "../config/env.ts";

export type { Logger };

/**
 * Structured JSON logs. Credentials are redacted wherever they appear: request headers,
 * cookies, and body fields that hold passwords or tokens.
 */
export function createLogger(env: Pick<Env, "LOG_LEVEL" | "NODE_ENV">): Logger {
  return pino({
    level: env.LOG_LEVEL,
    redact: {
      paths: [
        "req.headers.authorization",
        "req.headers.cookie",
        'res.headers["set-cookie"]',
        "*.password",
        "*.currentPassword",
        "*.newPassword",
        "*.token",
        "*.accessToken",
      ],
      censor: "[redacted]",
    },
    // Readable, coloured logs in development; plain JSON everywhere else.
    transport:
      env.NODE_ENV === "development"
        ? { target: "pino-pretty", options: { translateTime: "HH:MM:ss", ignore: "pid,hostname" } }
        : undefined,
  });
}
