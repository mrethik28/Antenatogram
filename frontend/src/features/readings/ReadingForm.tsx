import {
  CreateMeasurementSchema,
  MEASUREMENTS,
  UpdateMeasurementSchema,
  type Measurement,
  type MeasurementType,
} from "@antenatogram/shared";
import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { Alert } from "../../components/ui/Alert.tsx";
import { Button } from "../../components/ui/Button.tsx";
import { Select } from "../../components/ui/Controls.tsx";
import { Field } from "../../components/ui/Field.tsx";
import { Input } from "../../components/ui/Input.tsx";
import { ModalActions } from "../../components/ui/Modal.tsx";
import { fromLocalInput, numberOrNull, toLocalInput } from "../../lib/format.ts";
import { applyApiError, parseInto } from "../../lib/forms.ts";
import { keys, useApiMutation } from "../../lib/queries.ts";
import { useToast } from "../../lib/toast.ts";

interface Values {
  type: MeasurementType;
  value: string;
  value2: string;
  measuredAt: string;
  note: string;
}

/** Log a reading, or correct one you logged. */
export function ReadingForm({
  pregnancyId,
  patientId,
  types,
  initialType,
  reading,
  onDone,
}: {
  pregnancyId: string;
  patientId: string;
  /** The types this person may record. */
  types: readonly MeasurementType[];
  initialType: MeasurementType;
  reading?: Measurement;
  onDone: () => void;
}) {
  const toast = useToast();
  const [problem, setProblem] = useState<string | null>(null);
  const form = useForm<Values>({
    defaultValues: {
      type: reading?.type ?? (types.includes(initialType) ? initialType : types[0]),
      value: reading?.value.toString() ?? "",
      value2: reading?.value2?.toString() ?? "",
      measuredAt: toLocalInput(reading?.measuredAt),
      note: reading?.note ?? "",
    },
  });
  const { errors, isSubmitting } = form.formState;
  const type = useWatch({ control: form.control, name: "type" });
  const spec = MEASUREMENTS[type];
  const isBp = type === "bloodpressure";

  const save = useApiMutation(
    (body: unknown) =>
      reading
        ? { path: `/measurements/${reading.id}`, method: "PATCH", body }
        : { path: `/pregnancies/${pregnancyId}/measurements`, method: "POST", body },
    () => [keys.measurements(pregnancyId), keys.overview(patientId)],
  );

  const onSubmit = form.handleSubmit(async (v) => {
    setProblem(null);
    const payload = {
      ...(reading ? {} : { type: v.type }),
      value: numberOrNull(v.value) ?? NaN,
      value2: isBp ? numberOrNull(v.value2) : null,
      measuredAt: fromLocalInput(v.measuredAt),
      note: v.note,
    };
    const body = parseInto(
      reading ? UpdateMeasurementSchema : CreateMeasurementSchema,
      payload,
      form.setError,
    );
    if (!body) return;
    try {
      await save.mutateAsync(body);
      toast.show(reading ? "Reading updated" : "Reading saved");
      onDone();
    } catch (err) {
      setProblem(
        applyApiError(err, form.setError, ["type", "value", "value2", "measuredAt", "note"]),
      );
    }
  });

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      {problem && <Alert tone="danger">{problem}</Alert>}
      {!reading && types.length > 1 && (
        <Field label="What are you recording?" error={errors.type?.message}>
          <Select {...form.register("type")}>
            {types.map((t) => (
              <option key={t} value={t}>
                {MEASUREMENTS[t].label}
              </option>
            ))}
          </Select>
        </Field>
      )}
      <div className={isBp ? "grid grid-cols-2 gap-3" : ""}>
        <Field
          label={isBp ? "Systolic (top)" : `${spec.label} (${spec.unit})`}
          hint={isBp ? "mmHg" : undefined}
          error={errors.value?.message}
        >
          <Input inputMode="decimal" autoFocus {...form.register("value")} />
        </Field>
        {isBp && (
          <Field label="Diastolic (bottom)" hint="mmHg" error={errors.value2?.message}>
            <Input inputMode="decimal" {...form.register("value2")} />
          </Field>
        )}
      </div>
      <Field label="When" error={errors.measuredAt?.message}>
        <Input type="datetime-local" max={toLocalInput()} {...form.register("measuredAt")} />
      </Field>
      <Field
        label="Note (optional)"
        hint="For example, fasting or after a meal."
        error={errors.note?.message}
      >
        <Input {...form.register("note")} />
      </Field>
      <ModalActions>
        <Button variant="secondary" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" loading={isSubmitting}>
          {reading ? "Save changes" : "Save reading"}
        </Button>
      </ModalActions>
    </form>
  );
}
