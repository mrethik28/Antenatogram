import { UpdateDoctorProfileSchema, type DoctorProfile } from "@antenatogram/shared";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Alert } from "../../components/ui/Alert.tsx";
import { Button } from "../../components/ui/Button.tsx";
import { Field } from "../../components/ui/Field.tsx";
import { Input } from "../../components/ui/Input.tsx";
import { applyApiError, parseInto } from "../../lib/forms.ts";
import { useSaveProfile } from "./useSaveProfile.ts";

type Values = Record<keyof DoctorProfile | "fullName", string>;
const FIELDS = [
  "fullName",
  "phone",
  "specialty",
  "registrationNumber",
  "clinicName",
  "city",
  "state",
] as const;

export function DoctorProfileForm({
  fullName,
  profile,
}: {
  fullName: string;
  profile: DoctorProfile;
}) {
  const [result, setResult] = useState<{ tone: "success" | "danger"; text: string } | null>(null);
  const save = useSaveProfile();
  const form = useForm<Values>({
    defaultValues: {
      fullName,
      ...(Object.fromEntries(Object.entries(profile).map(([k, v]) => [k, v ?? ""])) as Record<
        keyof DoctorProfile,
        string
      >),
    },
  });
  const { errors, isSubmitting } = form.formState;

  const onSubmit = form.handleSubmit(async (v) => {
    setResult(null);
    const body = parseInto(UpdateDoctorProfileSchema, v, form.setError);
    if (!body) return;
    try {
      await save(body);
      setResult({ tone: "success", text: "Profile saved." });
    } catch (err) {
      const message = applyApiError(err, form.setError, FIELDS);
      if (message) setResult({ tone: "danger", text: message });
    }
  });

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      {result && <Alert tone={result.tone}>{result.text}</Alert>}
      <Field
        label="Full name"
        hint="As your patients know you, for example Dr. Meera Iyer."
        error={errors.fullName?.message}
      >
        <Input autoComplete="name" {...form.register("fullName")} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Specialty" error={errors.specialty?.message}>
          <Input placeholder="For example, Obstetrics" {...form.register("specialty")} />
        </Field>
        <Field label="Registration number" error={errors.registrationNumber?.message}>
          <Input {...form.register("registrationNumber")} />
        </Field>
        <Field label="Clinic or hospital" error={errors.clinicName?.message}>
          <Input autoComplete="organization" {...form.register("clinicName")} />
        </Field>
        <Field label="Phone" error={errors.phone?.message}>
          <Input type="tel" autoComplete="tel" {...form.register("phone")} />
        </Field>
        <Field label="City" error={errors.city?.message}>
          <Input autoComplete="address-level2" {...form.register("city")} />
        </Field>
        <Field label="State" error={errors.state?.message}>
          <Input autoComplete="address-level1" {...form.register("state")} />
        </Field>
      </div>
      <Button type="submit" loading={isSubmitting}>
        Save profile
      </Button>
    </form>
  );
}
