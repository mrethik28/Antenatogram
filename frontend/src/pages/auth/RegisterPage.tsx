import { zodResolver } from "@hookform/resolvers/zod";
import { PASSWORD_MIN, RegisterSchema, type RegisterInput } from "@antenatogram/shared";
import { Baby, MailCheck, Stethoscope } from "lucide-react";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { Link } from "react-router";
import { AuthCard } from "../../components/layout/AuthLayout.tsx";
import { Alert } from "../../components/ui/Alert.tsx";
import { Button } from "../../components/ui/Button.tsx";
import { EmptyState } from "../../components/ui/Feedback.tsx";
import { Field } from "../../components/ui/Field.tsx";
import { Input, PasswordInput } from "../../components/ui/Input.tsx";
import { RadioCards } from "../../components/ui/RadioCards.tsx";
import { api } from "../../lib/api.ts";
import { applyApiError } from "../../lib/forms.ts";
import { useTitle } from "../../lib/useTitle.ts";

const ROLE_OPTIONS = [
  {
    value: "patient" as const,
    label: "I'm expecting",
    description: "Track readings, visits and reports",
    icon: Baby,
  },
  {
    value: "doctor" as const,
    label: "I'm a doctor",
    description: "Follow the patients who invite you",
    icon: Stethoscope,
  },
];

export function RegisterPage() {
  useTitle("Create an account");
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  const form = useForm<RegisterInput>({
    resolver: zodResolver(RegisterSchema),
    defaultValues: { fullName: "", email: "", password: "", role: "patient" },
  });
  const { errors, isSubmitting } = form.formState;

  const onSubmit = form.handleSubmit(async (input) => {
    setProblem(null);
    try {
      await api("/auth/register", { method: "POST", body: input });
      setSentTo(input.email.trim());
    } catch (err) {
      setProblem(applyApiError(err, form.setError, ["fullName", "email", "password", "role"]));
    }
  });

  if (sentTo) {
    return (
      <AuthCard title="Check your email">
        <EmptyState icon={MailCheck} title={`We sent a link to ${sentTo}`} className="py-4">
          Open it to confirm your address, then log in. The link expires in 24 hours.
          {import.meta.env.DEV && (
            <p className="mt-3">
              Running locally? Emails arrive at{" "}
              <a
                href="http://localhost:8025"
                target="_blank"
                rel="noreferrer"
                className="font-medium text-brand-700 underline"
              >
                localhost:8025
              </a>
              .
            </p>
          )}
        </EmptyState>
        <Button asChild variant="secondary" className="w-full">
          <Link to="/login">Go to log in</Link>
        </Button>
      </AuthCard>
    );
  }

  return (
    <AuthCard
      title="Create an account"
      description="Your records stay private until you choose to share them with a doctor."
    >
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        {problem && <Alert tone="danger">{problem}</Alert>}
        <Controller
          control={form.control}
          name="role"
          render={({ field }) => (
            <RadioCards
              legend="Who are you?"
              name={field.name}
              options={ROLE_OPTIONS}
              value={field.value}
              onChange={field.onChange}
              error={errors.role?.message}
            />
          )}
        />
        <Field label="Full name" error={errors.fullName?.message}>
          <Input autoComplete="name" {...form.register("fullName")} />
        </Field>
        <Field label="Email" error={errors.email?.message}>
          <Input type="email" autoComplete="email" inputMode="email" {...form.register("email")} />
        </Field>
        <Field
          label="Password"
          hint={`At least ${PASSWORD_MIN} characters. A short phrase is easy to remember.`}
          error={errors.password?.message}
        >
          <PasswordInput autoComplete="new-password" {...form.register("password")} />
        </Field>
        <Button type="submit" className="w-full" loading={isSubmitting}>
          Create account
        </Button>
      </form>
      <p className="mt-6 text-center text-sm text-ink-muted">
        Already have an account?{" "}
        <Link to="/login" className="font-medium text-brand-700 hover:underline">
          Log in
        </Link>
      </p>
    </AuthCard>
  );
}
