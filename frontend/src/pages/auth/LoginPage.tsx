import { zodResolver } from "@hookform/resolvers/zod";
import { LoginSchema, type LoginInput } from "@antenatogram/shared";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Link, useLocation, useNavigate, type Location } from "react-router";
import { useAuth } from "../../auth/context.ts";
import { AuthCard } from "../../components/layout/AuthLayout.tsx";
import { Alert } from "../../components/ui/Alert.tsx";
import { Button } from "../../components/ui/Button.tsx";
import { Field } from "../../components/ui/Field.tsx";
import { Input, PasswordInput } from "../../components/ui/Input.tsx";
import { api, ApiError } from "../../lib/api.ts";
import { applyApiError } from "../../lib/forms.ts";
import { useTitle } from "../../lib/useTitle.ts";

type Problem =
  | { kind: "message"; text: string }
  | { kind: "unverified"; email: string }
  | { kind: "resent"; text: string };

export function LoginPage() {
  useTitle("Log in");
  const { login } = useAuth();
  const navigate = useNavigate();
  const from = (useLocation().state as { from?: Location } | null)?.from;
  const [problem, setProblem] = useState<Problem | null>(null);
  const [resending, setResending] = useState(false);

  const form = useForm<LoginInput>({
    resolver: zodResolver(LoginSchema),
    defaultValues: { email: "", password: "" },
  });
  const { errors, isSubmitting } = form.formState;

  const onSubmit = form.handleSubmit(async (input) => {
    setProblem(null);
    try {
      await login(input);
      navigate(from ? `${from.pathname}${from.search}` : "/app", { replace: true });
    } catch (err) {
      if (err instanceof ApiError && err.code === "EMAIL_NOT_VERIFIED") {
        setProblem({ kind: "unverified", email: input.email });
        return;
      }
      const message = applyApiError(err, form.setError, ["email", "password"]);
      if (message) setProblem({ kind: "message", text: message });
    }
  });

  async function resend(email: string) {
    setResending(true);
    try {
      const { message } = await api<{ message: string }>("/auth/verify-email/resend", {
        method: "POST",
        body: { email },
      });
      setProblem({ kind: "resent", text: message });
    } catch (err) {
      setProblem({
        kind: "message",
        text: err instanceof ApiError ? err.message : "Couldn't send the link.",
      });
    } finally {
      setResending(false);
    }
  }

  return (
    <AuthCard title="Log in" description="Welcome back. Log in to see your records.">
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        {problem?.kind === "message" && <Alert tone="danger">{problem.text}</Alert>}
        {problem?.kind === "resent" && <Alert tone="success">{problem.text}</Alert>}
        {problem?.kind === "unverified" && (
          <Alert tone="warning" title="Confirm your email first">
            <p>We sent a link to {problem.email} when you signed up.</p>
            <Button
              variant="secondary"
              size="sm"
              className="mt-2"
              loading={resending}
              onClick={() => resend(problem.email)}
            >
              Send a new link
            </Button>
          </Alert>
        )}

        <Field label="Email" error={errors.email?.message}>
          <Input
            type="email"
            autoComplete="email"
            inputMode="email"
            autoFocus
            {...form.register("email")}
          />
        </Field>
        <Field label="Password" error={errors.password?.message}>
          <PasswordInput autoComplete="current-password" {...form.register("password")} />
        </Field>
        <div className="-my-2 text-right">
          <Link
            to="/forgot-password"
            className="inline-flex min-h-11 items-center text-sm font-medium text-brand-700 hover:underline"
          >
            Forgot your password?
          </Link>
        </div>
        <Button type="submit" className="w-full" loading={isSubmitting}>
          Log in
        </Button>
      </form>
      <p className="mt-6 text-center text-sm text-ink-muted">
        New to Antenatogram?{" "}
        <Link to="/register" className="font-medium text-brand-700 hover:underline">
          Create an account
        </Link>
      </p>
    </AuthCard>
  );
}
