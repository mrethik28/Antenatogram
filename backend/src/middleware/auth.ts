import type { Role } from "@antenatogram/shared";
import type { NextFunction, Request, RequestHandler, Response } from "express";
import { verifyAccessToken, type AccessTokenClaims } from "../lib/accessToken.ts";
import { forbidden, unauthenticated } from "../lib/errors.ts";

/** Require a valid access token in `Authorization: Bearer <token>`. Sets req.auth. */
export function requireAuth(jwtSecret: string): RequestHandler {
  return (req: Request, _res: Response, next: NextFunction) => {
    const [scheme, token] = req.headers.authorization?.split(" ") ?? [];
    const claims =
      scheme?.toLowerCase() === "bearer" && token ? verifyAccessToken(token, jwtSecret) : null;
    if (!claims) return next(unauthenticated());
    req.auth = claims;
    next();
  };
}

/** Require one of the given roles. Use after requireAuth. */
export function requireRole(...roles: Role[]): RequestHandler {
  return (req, _res, next) => {
    if (!req.auth) return next(unauthenticated());
    if (!roles.includes(req.auth.role)) return next(forbidden());
    next();
  };
}

/** The caller, for handlers behind requireAuth. */
export function authOf(req: Request): AccessTokenClaims {
  if (!req.auth) throw unauthenticated();
  return req.auth;
}
