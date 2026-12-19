import {
  BLOOD_GROUPS,
  UpdatePatientProfileSchema,
  type PatientProfile,
} from "@antenatogram/shared";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Alert } from "../../components/ui/Alert.tsx";
import { Button } from "../../components/ui/Button.tsx";
import { Select, Textarea } from "../../components/ui/Controls.tsx";
import { Field } from "../../components/ui/Field.tsx";
import { Input } from "../../components/ui/Input.tsx";
import { localToday, numberOrNull } from "../../lib/format.ts";
import { applyApiError, parseInto } from "../../lib/forms.ts";
import { useSaveProfile } from "./useSaveProfile.ts";

type Values = Record<keyof PatientProfile | "fullName", string>;
const FIELDS = [
  "fullName",
  "dateOfBirth",
  "phone",
  "bloodGroup",
  "heightCm",
  "city",
  "state",
  "emergencyContactName",
  "emergencyContactPhone",
  "lifestyleNotes",
] as const;

export function PatientProfileForm({
  fullName,
  profile,
}: {
  fullName: string;
  profile: PatientProfile;
}) {
  const [result, setResult] = useState<{ tone: "success" | "danger"; text: string } | null>(null);
  const save = useSaveProfile();
  const form = useForm<Values>({
    defaultValues: {
      fullName,
      ...(Object.fromEntries(
        Object.entries(profile).map(([k, v]) => [k, v === null ? "" : String(v)]),
      ) as Record<keyof PatientProfile, string>),
    },
  });
  const { errors, isSubmitting } = form.formState;

  const onSubmit = form.handleSubmit(async (v) => {
    setResult(null);
    const body = parseInto(
      UpdatePatientProfileSchema,
      {
        ...v,
        dateOfBirth: v.dateOfBirth || null,
        bloodGroup: v.bloodGroup || null,
        heightCm: numberOrNull(v.heightCm),
      },
      form.setError,
    );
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
      <Field label="Full name" error={errors.fullName?.message}>
        <Input autoComplete="name" {...form.register("fullName")} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Date of birth" error={errors.dateOfBirth?.message}>
          <Input
            type="date"
            autoComplete="bday"
            max={localToday()}
            {...form.register("dateOfBirth")}
          />
        </Field>
        <Field label="Phone" error={errors.phone?.message}>
          <Input type="tel" autoComplete="tel" {...form.register("phone")} />
        </Field>
        <Field label="Blood group" error={errors.bloodGroup?.message}>
          <Select {...form.register("bloodGroup")}>
            <option value="">Not known</option>
            {BLOOD_GROUPS.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Height (cm)" error={errors.heightCm?.message}>
          <Input inputMode="numeric" {...form.register("heightCm")} />
        </Field>
        <Field label="City" error={errors.city?.message}>
          <Input autoComplete="address-level2" {...form.register("city")} />
        </Field>
        <Field label="State" error={errors.state?.message}>
          <Input autoComplete="address-level1" {...form.register("state")} />
        </Field>
        <Field label="Emergency contact" error={errors.emergencyContactName?.message}>
          <Input {...form.register("emergencyContactName")} />
        </Field>
        <Field label="Emergency contact's phone" error={errors.emergencyContactPhone?.message}>
          <Input type="tel" {...form.register("emergencyContactPhone")} />
        </Field>
      </div>
      <Field
        label="Lifestyle notes"
        hint="Diet, exercise, smoking or alcohol, work: anything your doctor should know."
        error={errors.lifestyleNotes?.message}
      >
        <Textarea {...form.register("lifestyleNotes")} />
      </Field>
      <Button type="submit" loading={isSubmitting}>
        Save profile
      </Button>
    </form>
  );
}
