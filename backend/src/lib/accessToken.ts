import { ROLES, type Role } from "@antenatogram/shared";
import jwt from "jsonwebtoken";
import { z } from "zod";

export const ACCESS_TOKEN_TTL_SECONDS = 15 * 60;

const ISSUER = "antenatogram-api";
const AUDIENCE = "antenatogram-web";
const ALGORITHM = "HS256";

export interface AccessTokenClaims {
  userId: string;
  role: Role;
}

const PayloadSchema = z.object({
  sub: z.string().min(1),
  role: z.enum(ROLES),
});

export function signAccessToken(claims: AccessTokenClaims, secret: string): string {
  return jwt.sign({ role: claims.role }, secret, {
    algorithm: ALGORITHM,
    subject: claims.userId,
    issuer: ISSUER,
    audience: AUDIENCE,
    expiresIn: ACCESS_TOKEN_TTL_SECONDS,
  });
}

/**
 * Returns the claims, or null for any token that's invalid: wrong signature, expired, another
 * algorithm (including "none"), another issuer or audience, or an unexpected payload.
 */
export function verifyAccessToken(token: string, secret: string): AccessTokenClaims | null {
  try {
    const decoded = jwt.verify(token, secret, {
      algorithms: [ALGORITHM],
      issuer: ISSUER,
      audience: AUDIENCE,
    });
    const payload = PayloadSchema.safeParse(decoded);
    return payload.success ? { userId: payload.data.sub, role: payload.data.role } : null;
  } catch {
    return null;
  }
}
