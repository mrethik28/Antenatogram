import {
  CreateAppointmentSchema,
  UpdateAppointmentSchema,
  type Appointment,
} from "@antenatogram/shared";
import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { Alert } from "../../components/ui/Alert.tsx";
import { Button } from "../../components/ui/Button.tsx";
import { Select, Textarea } from "../../components/ui/Controls.tsx";
import { Field } from "../../components/ui/Field.tsx";
import { Input } from "../../components/ui/Input.tsx";
import { ModalActions } from "../../components/ui/Modal.tsx";
import { fromLocalInput, numberOrNull, toLocalInput } from "../../lib/format.ts";
import { applyApiError, parseInto } from "../../lib/forms.ts";
import { keys, useApiMutation } from "../../lib/queries.ts";
import { useToast } from "../../lib/toast.ts";

interface Values {
  scheduledAt: string;
  durationMinutes: string;
  location: string;
  reason: string;
  status: Appointment["status"];
  summary: string;
}

/** Tomorrow at 10:00, a sensible first suggestion. */
function nextMorning() {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  d.setHours(10, 0, 0, 0);
  return d;
}

/** A doctor books a visit, or updates one: reschedules it, or marks it done with notes. */
export function VisitForm({
  patientId,
  visit,
  onDone,
}: {
  patientId: string;
  visit?: Appointment;
  onDone: () => void;
}) {
  const toast = useToast();
  const [problem, setProblem] = useState<string | null>(null);
  const form = useForm<Values>({
    defaultValues: {
      scheduledAt: toLocalInput(visit?.scheduledAt ?? nextMorning()),
      durationMinutes: String(visit?.durationMinutes ?? 30),
      location: visit?.location ?? "",
      reason: visit?.reason ?? "",
      status: visit?.status ?? "scheduled",
      summary: visit?.summary ?? "",
    },
  });
  const { errors, isSubmitting } = form.formState;
  const status = useWatch({ control: form.control, name: "status" });

  const save = useApiMutation(
    (body: unknown) =>
      visit
        ? { path: `/appointments/${visit.id}`, method: "PATCH", body }
        : { path: `/patients/${patientId}/appointments`, method: "POST", body },
    () => [keys.appointments, keys.overview(patientId), keys.allPatients],
  );

  const onSubmit = form.handleSubmit(async (v) => {
    setProblem(null);
    const base = {
      scheduledAt: fromLocalInput(v.scheduledAt),
      durationMinutes: numberOrNull(v.durationMinutes) ?? NaN,
      location: v.location,
      reason: v.reason,
    };
    const body = visit
      ? parseInto(
          UpdateAppointmentSchema,
          { ...base, status: v.status, summary: v.summary },
          form.setError,
        )
      : parseInto(CreateAppointmentSchema, base, form.setError);
    if (!body) return;
    try {
      await save.mutateAsync(body);
      toast.show(visit ? "Visit updated" : "Visit booked");
      onDone();
    } catch (err) {
      setProblem(
        applyApiError(err, form.setError, [
          "scheduledAt",
          "durationMinutes",
          "location",
          "reason",
          "status",
          "summary",
        ]),
      );
    }
  });

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      {problem && <Alert tone="danger">{problem}</Alert>}
      <div className="grid gap-4 sm:grid-cols-[1fr_9rem]">
        <Field label="Date and time" error={errors.scheduledAt?.message}>
          <Input type="datetime-local" {...form.register("scheduledAt")} />
        </Field>
        <Field label="Length" error={errors.durationMinutes?.message}>
          <Select {...form.register("durationMinutes")}>
            {[15, 20, 30, 45, 60, 90].map((m) => (
              <option key={m} value={m}>
                {m} min
              </option>
            ))}
          </Select>
        </Field>
      </div>
      <Field label="Location (optional)" error={errors.location?.message}>
        <Input placeholder="For example, Room 4, City Hospital" {...form.register("location")} />
      </Field>
      <Field label="Reason (optional)" error={errors.reason?.message}>
        <Input placeholder="For example, anomaly scan" {...form.register("reason")} />
      </Field>
      {visit && (
        <>
          <Field label="Status" error={errors.status?.message}>
            <Select {...form.register("status")}>
              <option value="scheduled">Scheduled</option>
              <option value="completed">Completed</option>
              <option value="cancelled">Cancelled</option>
            </Select>
          </Field>
          <Field
            label="Visit notes"
            hint={
              status === "completed"
                ? "Your patient can read these."
                : "Your patient can read these once you add them."
            }
            error={errors.summary?.message}
          >
            <Textarea rows={5} {...form.register("summary")} />
          </Field>
        </>
      )}
      <ModalActions>
        <Button variant="secondary" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" loading={isSubmitting}>
          {visit ? "Save changes" : "Book visit"}
        </Button>
      </ModalActions>
    </form>
  );
}
