import { UpdatePregnancySchema, type Pregnancy } from "@antenatogram/shared";
import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { Alert } from "../../components/ui/Alert.tsx";
import { Button } from "../../components/ui/Button.tsx";
import { Textarea } from "../../components/ui/Controls.tsx";
import { Field } from "../../components/ui/Field.tsx";
import { Input } from "../../components/ui/Input.tsx";
import { ModalActions } from "../../components/ui/Modal.tsx";
import { RadioCards } from "../../components/ui/RadioCards.tsx";
import { localToday } from "../../lib/format.ts";
import { applyApiError, parseInto } from "../../lib/forms.ts";
import { keys, useApiMutation } from "../../lib/queries.ts";
import { useToast } from "../../lib/toast.ts";
import { Baby, CircleSlash } from "lucide-react";

interface Values {
  status: "delivered" | "ended";
  endedOn: string;
  outcomeNotes: string;
}

/** Record that a pregnancy has finished: a delivery, or a loss. */
export function EndPregnancyForm({
  pregnancy,
  onDone,
}: {
  pregnancy: Pregnancy;
  onDone: () => void;
}) {
  const toast = useToast();
  const [problem, setProblem] = useState<string | null>(null);
  const form = useForm<Values>({
    defaultValues: { status: "delivered", endedOn: localToday(), outcomeNotes: "" },
  });
  const { errors, isSubmitting } = form.formState;
  const status = useWatch({ control: form.control, name: "status" });
  const save = useApiMutation(
    (body: unknown) => ({ path: `/pregnancies/${pregnancy.id}`, method: "PATCH", body }),
    () => [
      keys.overview(pregnancy.patientId),
      keys.pregnancies(pregnancy.patientId),
      keys.allPatients,
    ],
  );

  const onSubmit = form.handleSubmit(async (v) => {
    setProblem(null);
    const body = parseInto(UpdatePregnancySchema, v, form.setError);
    if (!body) return;
    try {
      await save.mutateAsync(body);
      toast.show("Pregnancy updated");
      onDone();
    } catch (err) {
      setProblem(applyApiError(err, form.setError, ["status", "endedOn", "outcomeNotes"]));
    }
  });

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      {problem && <Alert tone="danger">{problem}</Alert>}
      <RadioCards
        legend="What happened?"
        name="status"
        value={status}
        onChange={(v) => form.setValue("status", v)}
        options={[
          {
            value: "delivered",
            label: "Baby delivered",
            description: "Congratulations",
            icon: Baby,
          },
          {
            value: "ended",
            label: "Pregnancy ended",
            description: "Before delivery",
            icon: CircleSlash,
          },
        ]}
      />
      <Field
        label={status === "delivered" ? "Date of delivery" : "Date"}
        error={errors.endedOn?.message}
      >
        <Input type="date" max={localToday()} {...form.register("endedOn")} />
      </Field>
      <Field
        label="Notes (optional)"
        hint="For example, the type of delivery or the baby's weight."
        error={errors.outcomeNotes?.message}
      >
        <Textarea {...form.register("outcomeNotes")} />
      </Field>
      <ModalActions>
        <Button variant="secondary" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" loading={isSubmitting}>
          Save
        </Button>
      </ModalActions>
    </form>
  );
}
