import { zodResolver } from "@hookform/resolvers/zod";
import { EmailOnlySchema, type EmailOnlyInput } from "@antenatogram/shared";
import { MailCheck } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Link } from "react-router";
import { AuthCard } from "../../components/layout/AuthLayout.tsx";
import { Alert } from "../../components/ui/Alert.tsx";
import { Button } from "../../components/ui/Button.tsx";
import { EmptyState } from "../../components/ui/Feedback.tsx";
import { Field } from "../../components/ui/Field.tsx";
import { Input } from "../../components/ui/Input.tsx";
import { api } from "../../lib/api.ts";
import { applyApiError } from "../../lib/forms.ts";
import { useTitle } from "../../lib/useTitle.ts";

export function ForgotPasswordPage() {
  useTitle("Reset your password");
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const form = useForm<EmailOnlyInput>({
    resolver: zodResolver(EmailOnlySchema),
    defaultValues: { email: "" },
  });

  const onSubmit = form.handleSubmit(async (input) => {
    setProblem(null);
    try {
      await api("/auth/password/forgot", { method: "POST", body: input });
      setSentTo(input.email.trim());
    } catch (err) {
      setProblem(applyApiError(err, form.setError, ["email"]));
    }
  });

  if (sentTo) {
    return (
      <AuthCard title="Check your email">
        <EmptyState icon={MailCheck} title="Look for a reset link" className="py-4">
          If there&apos;s an account for {sentTo}, we&apos;ve sent it a link to choose a new
          password. The link expires in an hour.
        </EmptyState>
        <Button asChild variant="secondary" className="w-full">
          <Link to="/login">Back to log in</Link>
        </Button>
      </AuthCard>
    );
  }

  return (
    <AuthCard
      title="Reset your password"
      description="Enter your account's email and we'll send you a link to choose a new password."
    >
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        {problem && <Alert tone="danger">{problem}</Alert>}
        <Field label="Email" error={form.formState.errors.email?.message}>
          <Input
            type="email"
            autoComplete="email"
            inputMode="email"
            autoFocus
            {...form.register("email")}
          />
        </Field>
        <Button type="submit" className="w-full" loading={form.formState.isSubmitting}>
          Send reset link
        </Button>
      </form>
      <p className="mt-6 text-center text-sm text-ink-muted">
        Remembered it?{" "}
        <Link to="/login" className="font-medium text-brand-700 hover:underline">
          Log in
        </Link>
      </p>
    </AuthCard>
  );
}
