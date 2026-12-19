import { z } from "zod";
import { ROLES } from "./constants.ts";

/** Trimmed and lowercased, so "Asha@Example.com " and "asha@example.com" are one account. */
export const EmailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(254, "Email is too long")
  .pipe(z.email("Enter a valid email address"));

/**
 * Length is what makes a password strong, so there are no "must contain a symbol" rules
 * (NIST SP 800-63B). The upper limit stops very long inputs being used to tie up the server.
 */
export const PASSWORD_MIN = 10;
export const PASSWORD_MAX = 128;
export const NewPasswordSchema = z
  .string()
  .min(PASSWORD_MIN, `Use at least ${PASSWORD_MIN} characters`)
  .max(PASSWORD_MAX, `Use at most ${PASSWORD_MAX} characters`);

/** When logging in, any non-empty password is checked; the length rules only apply to new ones. */
const CurrentPasswordSchema = z.string().min(1, "Enter your password").max(PASSWORD_MAX);

export const FullNameSchema = z
  .string()
  .trim()
  .min(1, "Enter your name")
  .max(100, "Name is too long");

export const RoleSchema = z.enum(ROLES);

/** An opaque token from an emailed link. */
const EmailLinkTokenSchema = z.string().trim().min(1).max(128);

export const RegisterSchema = z.object({
  fullName: FullNameSchema,
  email: EmailSchema,
  password: NewPasswordSchema,
  role: RoleSchema,
});
export type RegisterInput = z.input<typeof RegisterSchema>;

export const LoginSchema = z.object({
  email: EmailSchema,
  password: CurrentPasswordSchema,
});
export type LoginInput = z.input<typeof LoginSchema>;

export const EmailOnlySchema = z.object({ email: EmailSchema });
export type EmailOnlyInput = z.input<typeof EmailOnlySchema>;

export const VerifyEmailSchema = z.object({ token: EmailLinkTokenSchema });
export type VerifyEmailInput = z.input<typeof VerifyEmailSchema>;

export const ResetPasswordSchema = z.object({
  token: EmailLinkTokenSchema,
  password: NewPasswordSchema,
});
export type ResetPasswordInput = z.input<typeof ResetPasswordSchema>;

export const ChangePasswordSchema = z
  .object({
    currentPassword: CurrentPasswordSchema,
    newPassword: NewPasswordSchema,
  })
  .refine((v) => v.currentPassword !== v.newPassword, {
    path: ["newPassword"],
    message: "Choose a password different from your current one",
  });
export type ChangePasswordInput = z.input<typeof ChangePasswordSchema>;
