import type { LinkedDoctor } from "@antenatogram/shared";
import { useQueryClient } from "@tanstack/react-query";
import { Stethoscope } from "lucide-react";
import { Avatar } from "../../components/ui/Avatar.tsx";
import { Button } from "../../components/ui/Button.tsx";
import { Card, CardHeader } from "../../components/ui/Card.tsx";
import { ConfirmDialog } from "../../components/ui/ConfirmDialog.tsx";
import { ErrorState } from "../../components/ui/ErrorState.tsx";
import { EmptyState, LoadingRegion, Skeleton } from "../../components/ui/Feedback.tsx";
import { api } from "../../lib/api.ts";
import { formatDay } from "../../lib/format.ts";
import { keys, useDoctors } from "../../lib/queries.ts";
import { useToast } from "../../lib/toast.ts";

/** The doctors who can see this patient's records, and a way to remove each. */
export function DoctorsCard() {
  const query = useDoctors();
  const queryClient = useQueryClient();
  const toast = useToast();

  async function remove(doctor: LinkedDoctor) {
    await api(`/me/doctors/${doctor.id}`, { method: "DELETE" });
    await queryClient.invalidateQueries({ queryKey: keys.doctors });
    toast.show(`${doctor.fullName} removed`);
  }

  return (
    <Card>
      <CardHeader title="Your doctors" description="They can see and add to your records." />
      {query.isPending ? (
        <LoadingRegion label="Loading doctors">
          <Skeleton className="m-4 h-14" />
        </LoadingRegion>
      ) : query.isError ? (
        <ErrorState error={query.error} retry={query.refetch} what="your doctors" />
      ) : query.data.length === 0 ? (
        <EmptyState icon={Stethoscope} title="No doctors yet">
          Get an invite code and give it to your doctor. Until then, only you can see your records.
        </EmptyState>
      ) : (
        <ul className="divide-y divide-line">
          {query.data.map((d) => (
            <li key={d.id} className="flex items-center gap-3 px-4 py-3 sm:px-5">
              <Avatar name={d.fullName} />
              <div className="min-w-0 flex-1">
                <p className="font-medium text-ink">{d.fullName}</p>
                <p className="truncate text-sm text-ink-muted">
                  {[d.specialty, d.clinicName, d.city].filter(Boolean).join(" · ") || d.email}
                </p>
                <p className="text-xs text-ink-faint">Since {formatDay(d.linkedAt)}</p>
              </div>
              <ConfirmDialog
                title={`Remove ${d.fullName}?`}
                description="They'll lose access to your records straight away. Visits they booked stay in your history. You can invite them again later."
                confirmLabel="Remove doctor"
                onConfirm={() => remove(d)}
                trigger={
                  <Button variant="secondary" size="sm">
                    Remove
                  </Button>
                }
              />
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
