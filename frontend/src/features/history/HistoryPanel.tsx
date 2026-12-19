import { HISTORY_CATEGORIES, type HistoryItem } from "@antenatogram/shared";
import { useQueryClient } from "@tanstack/react-query";
import { ClipboardList, Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { Button } from "../../components/ui/Button.tsx";
import { Card, CardHeader } from "../../components/ui/Card.tsx";
import { ConfirmDialog } from "../../components/ui/ConfirmDialog.tsx";
import { ErrorState } from "../../components/ui/ErrorState.tsx";
import { EmptyState, LoadingRegion, Skeleton } from "../../components/ui/Feedback.tsx";
import { Modal } from "../../components/ui/Modal.tsx";
import { api } from "../../lib/api.ts";
import { formatDate } from "../../lib/format.ts";
import { keys, useHistory } from "../../lib/queries.ts";
import { useToast } from "../../lib/toast.ts";
import { HistoryForm } from "./HistoryForm.tsx";
import { CATEGORY_LABEL } from "./model.ts";

/** Past illnesses, surgeries, allergies, medicines and pregnancies. Only the patient edits it. */
export function HistoryPanel({ patientId, editable }: { patientId: string; editable: boolean }) {
  const query = useHistory(patientId);
  const [dialog, setDialog] = useState<{ item?: HistoryItem } | null>(null);
  const queryClient = useQueryClient();
  const toast = useToast();

  if (query.isPending)
    return (
      <LoadingRegion label="Loading medical history">
        <Skeleton className="h-48" />
      </LoadingRegion>
    );
  if (query.isError)
    return <ErrorState error={query.error} retry={query.refetch} what="the medical history" />;

  async function remove(item: HistoryItem) {
    await api(`/history/${item.id}`, { method: "DELETE" });
    await queryClient.invalidateQueries({ queryKey: keys.history(patientId) });
    toast.show("Removed from your history");
  }

  const addButton = editable && (
    <Button size="sm" onClick={() => setDialog({})}>
      <Plus className="size-4" aria-hidden />
      Add
    </Button>
  );

  const groups = HISTORY_CATEGORIES.map((c) => ({
    category: c,
    items: query.data.filter((i) => i.category === c),
  })).filter((g) => g.items.length > 0);

  return (
    <>
      {groups.length === 0 ? (
        <Card>
          <EmptyState icon={ClipboardList} title="No medical history yet" action={addButton}>
            {editable
              ? "Add past illnesses, surgeries, allergies, medicines and earlier pregnancies so your doctors have the full picture."
              : "Your patient hasn't added any medical history."}
          </EmptyState>
        </Card>
      ) : (
        <Card>
          <CardHeader
            title="Medical history"
            description={editable ? "Your doctors can read this." : "Added by the patient."}
            action={addButton}
          />
          <div className="divide-y divide-line">
            {groups.map((g) => (
              <section key={g.category} className="px-4 py-4 sm:px-5">
                <h3 className="text-sm font-semibold text-ink-muted">
                  {CATEGORY_LABEL[g.category]}
                </h3>
                <ul className="mt-2 space-y-3">
                  {g.items.map((item) => (
                    <li key={item.id} className="flex items-start gap-3">
                      <div className="min-w-0 flex-1">
                        <p className="font-medium text-ink">
                          {item.title}
                          {item.occurredOn && (
                            <span className="ml-2 text-sm font-normal text-ink-muted">
                              {formatDate(item.occurredOn)}
                            </span>
                          )}
                        </p>
                        {item.details && (
                          <p className="mt-0.5 text-sm whitespace-pre-line text-ink-muted">
                            {item.details}
                          </p>
                        )}
                      </div>
                      {editable && (
                        <div className="flex shrink-0 -my-1.5">
                          <Button
                            variant="ghost"
                            size="sm"
                            aria-label={`Edit ${item.title}`}
                            onClick={() => setDialog({ item })}
                          >
                            <Pencil className="size-4" aria-hidden />
                          </Button>
                          <ConfirmDialog
                            title="Remove this from your history?"
                            description={`"${item.title}" will be removed.`}
                            confirmLabel="Remove"
                            onConfirm={() => remove(item)}
                            trigger={
                              <Button variant="ghost" size="sm" aria-label={`Remove ${item.title}`}>
                                <Trash2 className="size-4" aria-hidden />
                              </Button>
                            }
                          />
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        </Card>
      )}
      {editable && (
        <Modal
          open={dialog !== null}
          onOpenChange={(o) => !o && setDialog(null)}
          title={dialog?.item ? "Edit history" : "Add to your history"}
        >
          {dialog && (
            <HistoryForm patientId={patientId} item={dialog.item} onDone={() => setDialog(null)} />
          )}
        </Modal>
      )}
    </>
  );
}
