import type { Appointment, Role } from "@antenatogram/shared";
import { Clock, MapPin } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router";
import { Badge } from "../../components/ui/Badge.tsx";
import { formatDateTime, relativeDays } from "../../lib/format.ts";
import { visitStatus } from "./model.ts";

/** One visit. Patients see who it's with; doctors see the patient, linked to their record. */
export function VisitCard({
  visit,
  viewer,
  actions,
}: {
  visit: Appointment;
  viewer: Role;
  actions?: ReactNode;
}) {
  const status = visitStatus(visit);
  const upcoming = status.label === "Upcoming";
  return (
    <article className="px-4 py-4 sm:px-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="font-semibold text-ink">
            {formatDateTime(visit.scheduledAt)}
            {upcoming && (
              <span className="ml-2 text-sm font-normal text-ink-muted">
                {relativeDays(visit.scheduledAt)}
              </span>
            )}
          </h3>
          <p className="text-sm text-ink-muted">
            {viewer === "patient" ? (
              <>With {visit.doctor.fullName}</>
            ) : (
              <Link
                to={`/app/patients/${visit.patient.id}`}
                className="font-medium text-brand-700 hover:underline"
              >
                {visit.patient.fullName}
              </Link>
            )}
          </p>
        </div>
        <Badge tone={status.tone}>{status.label}</Badge>
      </div>
      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-ink-muted">
        <span className="inline-flex items-center gap-1.5">
          <Clock className="size-4" aria-hidden />
          {visit.durationMinutes} min
        </span>
        {visit.location && (
          <span className="inline-flex items-center gap-1.5">
            <MapPin className="size-4" aria-hidden />
            {visit.location}
          </span>
        )}
      </div>
      {visit.reason && <p className="mt-2 text-[0.9375rem] text-ink">{visit.reason}</p>}
      {visit.summary && (
        <div className="mt-3 rounded-md bg-subtle px-3 py-2.5">
          <p className="text-xs font-semibold tracking-wide text-ink-muted uppercase">
            Visit notes
          </p>
          <p className="mt-1 text-[0.9375rem] whitespace-pre-line text-ink">{visit.summary}</p>
        </div>
      )}
      {actions && <div className="mt-3 flex flex-wrap gap-2">{actions}</div>}
    </article>
  );
}
