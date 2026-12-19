import { RedeemInviteSchema } from "@antenatogram/shared";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { useNavigate } from "react-router";
import { Alert } from "../../components/ui/Alert.tsx";
import { Button } from "../../components/ui/Button.tsx";
import { Field } from "../../components/ui/Field.tsx";
import { Input } from "../../components/ui/Input.tsx";
import { ModalActions } from "../../components/ui/Modal.tsx";
import { applyApiError, parseInto } from "../../lib/forms.ts";
import { keys, useApiMutation } from "../../lib/queries.ts";
import { useToast } from "../../lib/toast.ts";

/** A doctor enters the code their patient gave them, and lands on that patient's record. */
export function LinkPatientForm({ onDone }: { onDone: () => void }) {
  const navigate = useNavigate();
  const toast = useToast();
  const [problem, setProblem] = useState<string | null>(null);
  const form = useForm<{ code: string }>({ defaultValues: { code: "" } });
  const link = useApiMutation<unknown, { patient: { id: string; fullName: string } }>(
    (body) => ({ path: "/care-links", method: "POST", body }),
    () => [keys.allPatients],
  );

  const onSubmit = form.handleSubmit(async (v) => {
    setProblem(null);
    const body = parseInto(RedeemInviteSchema, v, form.setError);
    if (!body) return;
    try {
      const { patient } = await link.mutateAsync(body);
      toast.show(`${patient.fullName} added to your patients`);
      onDone();
      navigate(`/app/patients/${patient.id}`);
    } catch (err) {
      setProblem(applyApiError(err, form.setError, ["code"]));
    }
  });

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      {problem && <Alert tone="danger">{problem}</Alert>}
      <Field
        label="Invite code"
        hint="Your patient gets it from My care in their app. Dashes and spaces don't matter."
        error={form.formState.errors.code?.message}
      >
        <Input
          autoFocus
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          placeholder="ABCD-2345"
          className="font-mono tracking-widest uppercase"
          {...form.register("code")}
        />
      </Field>
      <ModalActions>
        <Button variant="secondary" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" loading={form.formState.isSubmitting}>
          Add patient
        </Button>
      </ModalActions>
    </form>
  );
}
