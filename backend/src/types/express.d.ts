import type { AccessTokenClaims } from "../lib/accessToken.ts";

declare global {
  namespace Express {
    interface Request {
      /** Set by requireAuth: who is calling. Never taken from the request body or query. */
      auth?: AccessTokenClaims;
    }
  }
}

export {};
