import { zodResolver } from "@hookform/resolvers/zod";
import { NewPasswordSchema, PASSWORD_MIN } from "@antenatogram/shared";
import { CheckCircle2, MailWarning } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Link, useSearchParams } from "react-router";
import { z } from "zod";
import { AuthCard } from "../../components/layout/AuthLayout.tsx";
import { Alert } from "../../components/ui/Alert.tsx";
import { Button } from "../../components/ui/Button.tsx";
import { EmptyState } from "../../components/ui/Feedback.tsx";
import { Field } from "../../components/ui/Field.tsx";
import { PasswordInput } from "../../components/ui/Input.tsx";
import { api, ApiError } from "../../lib/api.ts";
import { applyApiError } from "../../lib/forms.ts";
import { setSession } from "../../lib/session.ts";
import { useTitle } from "../../lib/useTitle.ts";

const FormSchema = z
  .object({ password: NewPasswordSchema, confirm: z.string() })
  .refine((v) => v.password === v.confirm, {
    path: ["confirm"],
    message: "The passwords don't match",
  });
type FormValues = z.infer<typeof FormSchema>;

/** Opened from the link in the password-reset email. */
export function ResetPasswordPage() {
  useTitle("Choose a new password");
  const token = useSearchParams()[0].get("token");
  const [state, setState] = useState<"form" | "done" | "expired">(token ? "form" : "expired");
  const [problem, setProblem] = useState<string | null>(null);
  const form = useForm<FormValues>({
    resolver: zodResolver(FormSchema),
    defaultValues: { password: "", confirm: "" },
  });
  const { errors, isSubmitting } = form.formState;

  const onSubmit = form.handleSubmit(async ({ password }) => {
    setProblem(null);
    try {
      await api("/auth/password/reset", { method: "POST", body: { token, password } });
      // The API logged out every session, including any in this browser.
      setSession(null);
      setState("done");
    } catch (err) {
      if (err instanceof ApiError && err.code === "INVALID_OR_EXPIRED_TOKEN") setState("expired");
      else setProblem(applyApiError(err, form.setError, ["password"]));
    }
  });

  if (state === "done") {
    return (
      <AuthCard title="Password changed">
        <EmptyState icon={CheckCircle2} title="You're all set" className="py-4">
          We&apos;ve logged you out everywhere. Log in with your new password.
        </EmptyState>
        <Button asChild className="w-full">
          <Link to="/login">Log in</Link>
        </Button>
      </AuthCard>
    );
  }

  if (state === "expired") {
    return (
      <AuthCard title="Choose a new password">
        <EmptyState
          icon={MailWarning}
          title="This link has expired or was already used"
          className="py-4"
        >
          Reset links work once, for an hour. Ask for a new one.
        </EmptyState>
        <Button asChild className="w-full">
          <Link to="/forgot-password">Send a new link</Link>
        </Button>
      </AuthCard>
    );
  }

  return (
    <AuthCard title="Choose a new password">
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        {problem && <Alert tone="danger">{problem}</Alert>}
        <Field
          label="New password"
          hint={`At least ${PASSWORD_MIN} characters.`}
          error={errors.password?.message}
        >
          <PasswordInput autoComplete="new-password" autoFocus {...form.register("password")} />
        </Field>
        <Field label="Confirm new password" error={errors.confirm?.message}>
          <PasswordInput autoComplete="new-password" {...form.register("confirm")} />
        </Field>
        <Button type="submit" className="w-full" loading={isSubmitting}>
          Save new password
        </Button>
      </form>
    </AuthCard>
  );
}
