import { Router } from "express";
import { unauthenticated } from "../../lib/errors.ts";
import { authOf, requireAuth } from "../../middleware/auth.ts";
import type { AuthService } from "../auth/service.ts";

export function userRoutes(deps: { auth: AuthService; jwtSecret: string }) {
  const router = Router();

  /** The signed-in user. */
  router.get("/me", requireAuth(deps.jwtSecret), async (req, res) => {
    const user = await deps.auth.getUser(authOf(req).userId);
    // The account was deleted after the access token was issued.
    if (!user) throw unauthenticated();
    res.json(user);
  });

  return router;
}
