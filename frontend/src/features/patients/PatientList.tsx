import type { PatientSummary } from "@antenatogram/shared";
import { CalendarDays, ChevronRight } from "lucide-react";
import { Link } from "react-router";
import { Avatar } from "../../components/ui/Avatar.tsx";
import { Badge } from "../../components/ui/Badge.tsx";
import { formatDate, formatDateTime, formatWeeks, trimesterName } from "../../lib/format.ts";

/** A doctor's patients, each a link to their record. */
export function PatientList({ patients }: { patients: PatientSummary[] }) {
  return (
    <ul className="divide-y divide-line">
      {patients.map((p) => (
        <li key={p.id}>
          <Link
            to={`/app/patients/${p.id}`}
            className="flex items-center gap-3 px-4 py-3 hover:bg-subtle sm:px-5"
          >
            <Avatar name={p.fullName} />
            <div className="min-w-0 flex-1">
              <p className="flex flex-wrap items-center gap-x-2 font-medium text-ink">
                {p.fullName}
                {p.activePregnancy ? (
                  <Badge tone="brand">{formatWeeks(p.activePregnancy.gestationalAge)}</Badge>
                ) : (
                  <Badge>No current pregnancy</Badge>
                )}
              </p>
              <p className="truncate text-sm text-ink-muted">
                {p.activePregnancy
                  ? `${trimesterName(p.activePregnancy.gestationalAge.trimester)} · due ${formatDate(p.activePregnancy.dueDate)}`
                  : p.email}
              </p>
              {p.nextAppointment && (
                <p className="mt-0.5 flex items-center gap-1.5 text-sm text-ink-muted">
                  <CalendarDays className="size-4" aria-hidden />
                  <span className="sr-only">Next visit:</span>
                  {formatDateTime(p.nextAppointment.scheduledAt)}
                </p>
              )}
            </div>
            <ChevronRight className="size-5 shrink-0 text-ink-faint" aria-hidden />
          </Link>
        </li>
      ))}
    </ul>
  );
}
