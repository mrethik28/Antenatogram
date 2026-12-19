import { zodResolver } from "@hookform/resolvers/zod";
import { NewPasswordSchema, PASSWORD_MIN } from "@antenatogram/shared";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { useNavigate } from "react-router";
import { z } from "zod";
import { useAuth, useUser } from "../../auth/context.ts";
import { PageHeader } from "../../components/layout/PageHeader.tsx";
import { Alert } from "../../components/ui/Alert.tsx";
import { Button } from "../../components/ui/Button.tsx";
import { Card, CardBody, CardHeader } from "../../components/ui/Card.tsx";
import { ConfirmDialog } from "../../components/ui/ConfirmDialog.tsx";
import { Field } from "../../components/ui/Field.tsx";
import { PasswordInput } from "../../components/ui/Input.tsx";
import { api } from "../../lib/api.ts";
import { applyApiError } from "../../lib/forms.ts";
import { useTitle } from "../../lib/useTitle.ts";
import { DoctorProfileForm } from "../../features/profile/DoctorProfileForm.tsx";
import { PatientProfileForm } from "../../features/profile/PatientProfileForm.tsx";
import { useProfile } from "../../lib/queries.ts";
import { ErrorState } from "../../components/ui/ErrorState.tsx";
import { LoadingRegion, Skeleton } from "../../components/ui/Feedback.tsx";

const dateFormat = new Intl.DateTimeFormat(undefined, {
  day: "numeric",
  month: "long",
  year: "numeric",
});

export function AccountPage() {
  useTitle("Account");
  const user = useUser();
  const { logoutEverywhere } = useAuth();
  const navigate = useNavigate();

  return (
    <>
      <PageHeader title="Account" description="Your details, password and sessions." />
      <div className="space-y-6">
        <Card>
          <CardHeader title="Your details" />
          <CardBody>
            <dl className="grid gap-4 sm:grid-cols-2">
              {[
                ["Name", user.fullName],
                ["Email", user.email],
                ["Account type", user.role === "doctor" ? "Doctor" : "Patient"],
                ["Member since", dateFormat.format(new Date(user.createdAt))],
              ].map(([term, value]) => (
                <div key={term}>
                  <dt className="text-sm text-ink-muted">{term}</dt>
                  <dd className="mt-0.5 break-words font-medium text-ink">{value}</dd>
                </div>
              ))}
            </dl>
          </CardBody>
        </Card>

        <ProfileCard />

        <ChangePasswordCard />

        <Card>
          <CardHeader
            title="Sessions"
            description="Lost a phone, or logged in on a shared computer?"
          />
          <CardBody>
            <ConfirmDialog
              title="Log out everywhere?"
              description="You'll be logged out on every device, including this one."
              confirmLabel="Log out everywhere"
              onConfirm={async () => {
                await logoutEverywhere();
                navigate("/login", { replace: true });
              }}
              trigger={<Button variant="secondary">Log out everywhere</Button>}
            />
          </CardBody>
        </Card>
      </div>
    </>
  );
}

const PasswordForm = z
  .object({
    currentPassword: z.string().min(1, "Enter your current password"),
    newPassword: NewPasswordSchema,
    confirm: z.string(),
  })
  .refine((v) => v.newPassword === v.confirm, {
    path: ["confirm"],
    message: "The passwords don't match",
  })
  .refine((v) => v.newPassword !== v.currentPassword, {
    path: ["newPassword"],
    message: "Choose a password different from your current one",
  });
type PasswordValues = z.infer<typeof PasswordForm>;

function ChangePasswordCard() {
  const [result, setResult] = useState<{ tone: "success" | "danger"; text: string } | null>(null);
  const form = useForm<PasswordValues>({
    resolver: zodResolver(PasswordForm),
    defaultValues: { currentPassword: "", newPassword: "", confirm: "" },
  });
  const { errors, isSubmitting } = form.formState;

  const onSubmit = form.handleSubmit(async ({ currentPassword, newPassword }) => {
    setResult(null);
    try {
      await api("/auth/password/change", {
        method: "POST",
        body: { currentPassword, newPassword },
      });
      form.reset();
      setResult({
        tone: "success",
        text: "Password changed. You've been logged out on your other devices.",
      });
    } catch (err) {
      const message = applyApiError(err, form.setError, ["currentPassword", "newPassword"]);
      if (message) setResult({ tone: "danger", text: message });
    }
  });

  return (
    <Card>
      <CardHeader
        title="Change password"
        description="Changing it logs you out on your other devices."
      />
      <CardBody>
        <form onSubmit={onSubmit} noValidate className="max-w-md space-y-4">
          {result && <Alert tone={result.tone}>{result.text}</Alert>}
          <Field label="Current password" error={errors.currentPassword?.message}>
            <PasswordInput autoComplete="current-password" {...form.register("currentPassword")} />
          </Field>
          <Field
            label="New password"
            hint={`At least ${PASSWORD_MIN} characters.`}
            error={errors.newPassword?.message}
          >
            <PasswordInput autoComplete="new-password" {...form.register("newPassword")} />
          </Field>
          <Field label="Confirm new password" error={errors.confirm?.message}>
            <PasswordInput autoComplete="new-password" {...form.register("confirm")} />
          </Field>
          <Button type="submit" loading={isSubmitting}>
            Change password
          </Button>
        </form>
      </CardBody>
    </Card>
  );
}

function ProfileCard() {
  const query = useProfile();
  return (
    <Card>
      <CardHeader
        title="Profile"
        description={
          query.data?.role === "doctor"
            ? "Your patients see your name, specialty and clinic."
            : "Your doctors see these details."
        }
      />
      <CardBody>
        {query.isPending ? (
          <LoadingRegion label="Loading profile">
            <Skeleton className="h-64" />
          </LoadingRegion>
        ) : query.isError ? (
          <ErrorState error={query.error} retry={query.refetch} what="your profile" />
        ) : query.data.role === "patient" ? (
          <PatientProfileForm fullName={query.data.fullName} profile={query.data.profile} />
        ) : (
          <DoctorProfileForm fullName={query.data.fullName} profile={query.data.profile} />
        )}
      </CardBody>
    </Card>
  );
}
