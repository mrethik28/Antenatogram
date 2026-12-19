import type { Appointment, Role } from "@antenatogram/shared";
import { useQueryClient, type UseQueryResult } from "@tanstack/react-query";
import { CalendarDays, Pencil, Plus } from "lucide-react";
import { useState } from "react";
import { Button } from "../../components/ui/Button.tsx";
import { Card, CardHeader } from "../../components/ui/Card.tsx";
import { ConfirmDialog } from "../../components/ui/ConfirmDialog.tsx";
import { ErrorState } from "../../components/ui/ErrorState.tsx";
import { EmptyState, LoadingRegion, Skeleton } from "../../components/ui/Feedback.tsx";
import { Modal } from "../../components/ui/Modal.tsx";
import { api } from "../../lib/api.ts";
import { formatDateTime } from "../../lib/format.ts";
import { keys } from "../../lib/queries.ts";
import { useToast } from "../../lib/toast.ts";
import { VisitCard } from "./VisitCard.tsx";
import { splitVisits, visitStatus } from "./model.ts";
import { VisitForm } from "./VisitForm.tsx";

/**
 * A patient's visits. Patients can cancel an upcoming one; the doctor who booked a visit can
 * change it; a doctor viewing a patient can book a new one.
 */
export function VisitsPanel({
  query,
  viewer,
  userId,
  bookFor,
}: {
  query: UseQueryResult<Appointment[]>;
  viewer: Role;
  userId: string;
  /** Set when a doctor views a patient: lets them book visits for that patient. */
  bookFor?: string;
}) {
  const [dialog, setDialog] = useState<{ visit?: Appointment } | null>(null);
  const queryClient = useQueryClient();
  const toast = useToast();

  if (query.isPending)
    return (
      <LoadingRegion label="Loading visits">
        <Skeleton className="h-40" />
      </LoadingRegion>
    );
  if (query.isError) return <ErrorState error={query.error} retry={query.refetch} what="visits" />;

  const { upcoming, past } = splitVisits(query.data);

  async function cancel(visit: Appointment) {
    await api(`/appointments/${visit.id}`, { method: "PATCH", body: { status: "cancelled" } });
    await queryClient.invalidateQueries({ queryKey: keys.appointments });
    await queryClient.invalidateQueries({ queryKey: keys.overview(visit.patient.id) });
    toast.show("Visit cancelled");
  }

  const actionsFor = (visit: Appointment) => {
    if (viewer === "doctor" && visit.doctor.id === userId && bookFor) {
      return (
        <Button variant="secondary" size="sm" onClick={() => setDialog({ visit })}>
          <Pencil className="size-4" aria-hidden />
          {visitStatus(visit).label === "Awaiting notes" ? "Add notes" : "Edit"}
        </Button>
      );
    }
    if (viewer === "patient" && visitStatus(visit).label === "Upcoming") {
      return (
        <ConfirmDialog
          title="Cancel this visit?"
          description={`Your visit with ${visit.doctor.fullName} on ${formatDateTime(visit.scheduledAt)} will be cancelled. Your doctor will see that you cancelled it.`}
          confirmLabel="Cancel visit"
          onConfirm={() => cancel(visit)}
          trigger={
            <Button variant="secondary" size="sm">
              Cancel visit
            </Button>
          }
        />
      );
    }
    return null;
  };

  const bookButton = bookFor && (
    <Button size="sm" onClick={() => setDialog({})}>
      <Plus className="size-4" aria-hidden />
      Book a visit
    </Button>
  );

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader title="Upcoming" action={bookButton} />
        {upcoming.length === 0 ? (
          <EmptyState icon={CalendarDays} title="No upcoming visits">
            {viewer === "patient"
              ? "When your doctor books a visit, it will show here."
              : "Book the next visit to see it here."}
          </EmptyState>
        ) : (
          <div className="divide-y divide-line">
            {upcoming.map((v) => (
              <VisitCard key={v.id} visit={v} viewer={viewer} actions={actionsFor(v)} />
            ))}
          </div>
        )}
      </Card>
      {past.length > 0 && (
        <Card>
          <CardHeader title="Past" />
          <div className="divide-y divide-line">
            {past.map((v) => (
              <VisitCard key={v.id} visit={v} viewer={viewer} actions={actionsFor(v)} />
            ))}
          </div>
        </Card>
      )}
      {bookFor && (
        <Modal
          open={dialog !== null}
          onOpenChange={(o) => !o && setDialog(null)}
          title={dialog?.visit ? "Update visit" : "Book a visit"}
        >
          {dialog && (
            <VisitForm patientId={bookFor} visit={dialog.visit} onDone={() => setDialog(null)} />
          )}
        </Modal>
      )}
    </div>
  );
}
