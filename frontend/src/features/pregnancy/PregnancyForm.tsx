import {
  CreatePregnancySchema,
  dueDateFromLmp,
  isIsoDate,
  UpdatePregnancySchema,
  type Pregnancy,
} from "@antenatogram/shared";
import { useForm, useWatch } from "react-hook-form";
import { Alert } from "../../components/ui/Alert.tsx";
import { Button } from "../../components/ui/Button.tsx";
import { Select } from "../../components/ui/Controls.tsx";
import { Field } from "../../components/ui/Field.tsx";
import { Input } from "../../components/ui/Input.tsx";
import { ModalActions } from "../../components/ui/Modal.tsx";
import { formatDate, localToday, numberOrNull } from "../../lib/format.ts";
import { applyApiError, parseInto } from "../../lib/forms.ts";
import { keys, useApiMutation } from "../../lib/queries.ts";
import { useToast } from "../../lib/toast.ts";
import { useState } from "react";

interface Values {
  lmp: string;
  dueDate: string;
  conception: "natural" | "ivf";
  gttMgDl: string;
  hba1c: string;
}

/** Add a pregnancy, or correct the details of one. */
export function PregnancyForm({
  patientId,
  pregnancy,
  onDone,
}: {
  patientId: string;
  pregnancy?: Pregnancy;
  onDone: () => void;
}) {
  const toast = useToast();
  const [problem, setProblem] = useState<string | null>(null);
  const form = useForm<Values>({
    defaultValues: {
      lmp: pregnancy?.lmp ?? "",
      dueDate: pregnancy?.dueDateRevised ? pregnancy.dueDate : "",
      conception: pregnancy?.conception ?? "natural",
      gttMgDl: pregnancy?.gttMgDl?.toString() ?? "",
      hba1c: pregnancy?.hba1c?.toString() ?? "",
    },
  });
  const { errors, isSubmitting } = form.formState;
  const lmp = useWatch({ control: form.control, name: "lmp" });

  const save = useApiMutation(
    (body: unknown) =>
      pregnancy
        ? { path: `/pregnancies/${pregnancy.id}`, method: "PATCH", body }
        : { path: `/patients/${patientId}/pregnancies`, method: "POST", body },
    () => [keys.overview(patientId), keys.pregnancies(patientId), keys.allPatients],
  );

  const onSubmit = form.handleSubmit(async (v) => {
    setProblem(null);
    const payload = {
      lmp: v.lmp,
      dueDate: v.dueDate || null,
      conception: v.conception,
      gttMgDl: numberOrNull(v.gttMgDl),
      hba1c: numberOrNull(v.hba1c),
    };
    const body = parseInto(
      pregnancy ? UpdatePregnancySchema : CreatePregnancySchema,
      payload,
      form.setError,
    );
    if (!body) return;
    try {
      await save.mutateAsync(body);
      toast.show(pregnancy ? "Pregnancy updated" : "Pregnancy added");
      onDone();
    } catch (err) {
      setProblem(
        applyApiError(err, form.setError, ["lmp", "dueDate", "conception", "gttMgDl", "hba1c"]),
      );
    }
  });

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      {problem && <Alert tone="danger">{problem}</Alert>}
      <Field
        label="First day of last period (LMP)"
        hint="Used to work out the week of pregnancy and the due date."
        error={errors.lmp?.message}
      >
        <Input type="date" max={localToday()} {...form.register("lmp")} />
      </Field>
      <Field
        label="Revised due date (optional)"
        hint={
          isIsoDate(lmp)
            ? `Leave empty to use ${formatDate(dueDateFromLmp(lmp))}, 40 weeks after the LMP. Set it if a scan or IVF dating changed it.`
            : "Set it if a scan or IVF dating changed the due date."
        }
        error={errors.dueDate?.message}
      >
        <Input type="date" {...form.register("dueDate")} />
      </Field>
      <Field label="Conception" error={errors.conception?.message}>
        <Select {...form.register("conception")}>
          <option value="natural">Natural</option>
          <option value="ivf">IVF</option>
        </Select>
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label="Glucose tolerance (2-hour)"
          hint="mg/dL, if tested"
          error={errors.gttMgDl?.message}
        >
          <Input inputMode="numeric" {...form.register("gttMgDl")} />
        </Field>
        <Field label="HbA1c" hint="%, if tested" error={errors.hba1c?.message}>
          <Input inputMode="decimal" {...form.register("hba1c")} />
        </Field>
      </div>
      <ModalActions>
        <Button variant="secondary" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" loading={isSubmitting}>
          {pregnancy ? "Save changes" : "Add pregnancy"}
        </Button>
      </ModalActions>
    </form>
  );
}
