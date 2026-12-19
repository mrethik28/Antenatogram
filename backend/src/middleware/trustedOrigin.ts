import type { RequestHandler } from "express";
import { forbidden } from "../lib/errors.ts";

/**
 * Protection against cross-site request forgery for routes that act on the refresh-token
 * cookie. The cookie is already SameSite=Strict; this also rejects browser requests that say
 * they come from another site. Requests with no Origin header aren't from a browser page, so
 * they can't carry a victim's cookie, and are allowed.
 */
export function requireTrustedOrigin(allowedOrigin: string): RequestHandler {
  const allowed = new URL(allowedOrigin).origin;
  return (req, _res, next) => {
    const origin = req.headers.origin;
    const fetchSite = req.headers["sec-fetch-site"];
    if ((origin && origin !== allowed) || fetchSite === "cross-site") {
      return next(forbidden("This request isn't allowed from another site."));
    }
    next();
  };
}
