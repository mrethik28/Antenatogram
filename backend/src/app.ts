import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import helmet from "helmet";
import { pinoHttp } from "pino-http";
import type { Env } from "./config/env.ts";
import type { Db } from "./db/client.ts";
import type { Logger } from "./lib/logger.ts";
import type { Mailer } from "./lib/mailer.ts";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler.ts";
import { createRateLimits, type RateLimits } from "./middleware/rateLimits.ts";
import { AUTH_BASE_PATH, authRoutes } from "./modules/auth/routes.ts";
import { createAuthService } from "./modules/auth/service.ts";
import { userRoutes } from "./modules/users/routes.ts";

export interface AppDeps {
  env: Env;
  db: Db;
  mailer: Mailer;
  logger: Logger;
  /** Checks the database is reachable, for the health check. */
  pingDb: () => Promise<void>;
  limits?: RateLimits;
}

export function createApp(deps: AppDeps) {
  const { env, db, mailer, logger } = deps;
  const limits = deps.limits ?? createRateLimits();
  const auth = createAuthService({ db, env, mailer, logger });

  const app = express();
  app.set("trust proxy", env.TRUST_PROXY_HOPS);

  app.use(
    pinoHttp({
      logger,
      // One line per request; 4xx as warnings and 5xx as errors.
      customLogLevel: (_req, res, err) =>
        err || res.statusCode >= 500 ? "error" : res.statusCode >= 400 ? "warn" : "info",
      autoLogging: { ignore: (req) => req.url === "/health" },
    }),
  );
  app.use(helmet());
  app.use(cors({ origin: env.CORS_ORIGIN, credentials: true, maxAge: 600 }));
  app.use(express.json({ limit: "100kb" }));
  app.use(cookieParser());

  app.get("/health", async (_req, res) => {
    try {
      await deps.pingDb();
      res.json({ status: "ok" });
    } catch {
      res.status(503).json({ status: "unavailable" });
    }
  });

  const api = express.Router();
  // Responses carry personal data: never let a browser or proxy cache them.
  api.use((_req, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
  });
  api.use(AUTH_BASE_PATH.replace("/api/v1", ""), authRoutes({ auth, env, limits }));
  api.use(userRoutes({ auth, jwtSecret: env.JWT_SECRET }));
  app.use("/api/v1", api);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return { app, auth };
}
