import {
  ChangePasswordSchema,
  EmailOnlySchema,
  LoginSchema,
  RegisterSchema,
  ResetPasswordSchema,
  VerifyEmailSchema,
} from "@antenatogram/shared";
import { Router, type CookieOptions, type Response } from "express";
import type { Env } from "../../config/env.ts";
import { authOf, requireAuth } from "../../middleware/auth.ts";
import type { RateLimits } from "../../middleware/rateLimits.ts";
import { requireTrustedOrigin } from "../../middleware/trustedOrigin.ts";
import { REFRESH_TOKEN_TTL_MS, type AuthService, type IssuedSession } from "./service.ts";

export const AUTH_BASE_PATH = "/api/v1/auth";
export const REFRESH_COOKIE = "antenatogram_refresh";

export function authRoutes(deps: { auth: AuthService; env: Env; limits: RateLimits }) {
  const { auth, env, limits } = deps;
  const router = Router();

  // The refresh token lives only in this cookie: JavaScript can't read it, other sites can't
  // send it, and the browser only sends it to the auth routes.
  const cookieOptions: CookieOptions = {
    httpOnly: true,
    secure: env.NODE_ENV === "production",
    sameSite: "strict",
    path: AUTH_BASE_PATH,
  };
  const sendSession = (res: Response, issued: IssuedSession) => {
    res.cookie(REFRESH_COOKIE, issued.refreshToken, {
      ...cookieOptions,
      maxAge: REFRESH_TOKEN_TTL_MS,
    });
    res.json(issued.session);
  };
  const clearSession = (res: Response) => res.clearCookie(REFRESH_COOKIE, cookieOptions);
  const refreshCookie = (req: { cookies?: Record<string, unknown> }) => {
    const value = req.cookies?.[REFRESH_COOKIE];
    return typeof value === "string" ? value : undefined;
  };

  const checkEmail = {
    message: "If that email can be used, we've sent a link to it. Check your inbox.",
  };

  router.use(limits.auth);

  router.post("/register", limits.email, async (req, res) => {
    await auth.register(RegisterSchema.parse(req.body));
    res.status(202).json({
      message: "Check your email for a link to confirm your address and finish signing up.",
    });
  });

  router.post("/login", limits.login, async (req, res) => {
    sendSession(res, await auth.login(LoginSchema.parse(req.body)));
  });

  const trustedOrigin = requireTrustedOrigin(env.CORS_ORIGIN);

  router.post("/refresh", trustedOrigin, async (req, res) => {
    try {
      sendSession(res, await auth.refresh(refreshCookie(req)));
    } catch (err) {
      clearSession(res);
      throw err;
    }
  });

  router.post("/logout", trustedOrigin, async (req, res) => {
    await auth.logout(refreshCookie(req));
    clearSession(res).status(204).end();
  });

  router.post("/logout-all", requireAuth(env.JWT_SECRET), async (req, res) => {
    await auth.logoutEverywhere(authOf(req).userId);
    clearSession(res).status(204).end();
  });

  router.post("/verify-email", async (req, res) => {
    await auth.verifyEmail(VerifyEmailSchema.parse(req.body).token);
    res.status(204).end();
  });

  router.post("/verify-email/resend", limits.email, async (req, res) => {
    await auth.resendVerification(EmailOnlySchema.parse(req.body).email);
    res.status(202).json(checkEmail);
  });

  router.post("/password/forgot", limits.email, async (req, res) => {
    await auth.forgotPassword(EmailOnlySchema.parse(req.body).email);
    res.status(202).json(checkEmail);
  });

  router.post("/password/reset", async (req, res) => {
    await auth.resetPassword(ResetPasswordSchema.parse(req.body));
    clearSession(res).status(204).end();
  });

  router.post("/password/change", requireAuth(env.JWT_SECRET), async (req, res) => {
    const input = ChangePasswordSchema.parse(req.body);
    await auth.changePassword(authOf(req).userId, input, refreshCookie(req));
    res.status(204).end();
  });

  return router;
}
