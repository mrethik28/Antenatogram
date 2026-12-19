import {
  CreateHistoryItemSchema,
  HISTORY_CATEGORIES,
  UpdateHistoryItemSchema,
  type HistoryCategory,
  type HistoryItem,
} from "@antenatogram/shared";
import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { Alert } from "../../components/ui/Alert.tsx";
import { Button } from "../../components/ui/Button.tsx";
import { Select, Textarea } from "../../components/ui/Controls.tsx";
import { Field } from "../../components/ui/Field.tsx";
import { Input } from "../../components/ui/Input.tsx";
import { ModalActions } from "../../components/ui/Modal.tsx";
import { localToday } from "../../lib/format.ts";
import { applyApiError, parseInto } from "../../lib/forms.ts";
import { keys, useApiMutation } from "../../lib/queries.ts";
import { useToast } from "../../lib/toast.ts";

const CATEGORY_SINGULAR: Record<HistoryCategory, string> = {
  illness: "Illness or condition",
  surgery: "Surgery",
  allergy: "Allergy",
  medication: "Medicine",
  previous_pregnancy: "Previous pregnancy",
};

const PLACEHOLDER: Record<HistoryCategory, string> = {
  illness: "For example, Hypothyroidism",
  surgery: "For example, Appendectomy",
  allergy: "For example, Penicillin",
  medication: "For example, Folic acid 5 mg daily",
  previous_pregnancy: "For example, Daughter, born at 39 weeks",
};

interface Values {
  category: HistoryCategory;
  title: string;
  details: string;
  occurredOn: string;
}

export function HistoryForm({
  patientId,
  item,
  onDone,
}: {
  patientId: string;
  item?: HistoryItem;
  onDone: () => void;
}) {
  const toast = useToast();
  const [problem, setProblem] = useState<string | null>(null);
  const form = useForm<Values>({
    defaultValues: {
      category: item?.category ?? "illness",
      title: item?.title ?? "",
      details: item?.details ?? "",
      occurredOn: item?.occurredOn ?? "",
    },
  });
  const { errors, isSubmitting } = form.formState;
  const category = useWatch({ control: form.control, name: "category" });
  const save = useApiMutation(
    (body: unknown) =>
      item
        ? { path: `/history/${item.id}`, method: "PATCH", body }
        : { path: `/patients/${patientId}/history`, method: "POST", body },
    () => [keys.history(patientId)],
  );

  const onSubmit = form.handleSubmit(async (v) => {
    setProblem(null);
    const payload = { ...v, occurredOn: v.occurredOn || null };
    const body = parseInto(
      item ? UpdateHistoryItemSchema : CreateHistoryItemSchema,
      payload,
      form.setError,
    );
    if (!body) return;
    try {
      await save.mutateAsync(body);
      toast.show(item ? "Saved" : "Added to your history");
      onDone();
    } catch (err) {
      setProblem(applyApiError(err, form.setError, ["category", "title", "details", "occurredOn"]));
    }
  });

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      {problem && <Alert tone="danger">{problem}</Alert>}
      <Field label="Type" error={errors.category?.message}>
        <Select {...form.register("category")}>
          {HISTORY_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {CATEGORY_SINGULAR[c]}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="What" error={errors.title?.message}>
        <Input placeholder={PLACEHOLDER[category]} {...form.register("title")} />
      </Field>
      <Field
        label="When (optional)"
        hint="An approximate date is fine."
        error={errors.occurredOn?.message}
      >
        <Input type="date" max={localToday()} {...form.register("occurredOn")} />
      </Field>
      <Field label="Details (optional)" error={errors.details?.message}>
        <Textarea {...form.register("details")} />
      </Field>
      <ModalActions>
        <Button variant="secondary" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" loading={isSubmitting}>
          {item ? "Save changes" : "Add"}
        </Button>
      </ModalActions>
    </form>
  );
}
