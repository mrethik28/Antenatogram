import { daysBetween, type Pregnancy } from "@antenatogram/shared";
import { formatDate, formatWeeks, localToday, trimesterName } from "../../lib/format.ts";

/** Where a pregnancy is now: week, trimester, how far along, and the due date. */
export function PregnancyProgress({ pregnancy }: { pregnancy: Pregnancy }) {
  const ga = pregnancy.gestationalAge;
  const percent = Math.min(100, Math.round((ga.totalDays / 280) * 100));
  const daysLeft = daysBetween(localToday(), pregnancy.dueDate);
  const active = pregnancy.status === "active";

  return (
    <div>
      <p className="text-sm font-medium text-ink-muted">
        {active
          ? trimesterName(ga.trimester)
          : pregnancy.status === "delivered"
            ? "Delivered"
            : "Ended"}
      </p>
      <p className="mt-1 text-3xl font-semibold tracking-tight text-ink tabular-nums">
        {formatWeeks(ga)}
      </p>
      <div className="mt-4 h-2 overflow-hidden rounded-full bg-subtle" aria-hidden>
        <div className="h-full rounded-full bg-brand-600" style={{ width: `${percent}%` }} />
      </div>
      <p className="mt-2 text-sm text-ink-muted">
        {active ? (
          <>
            Due {formatDate(pregnancy.dueDate)}
            {pregnancy.dueDateRevised && " (revised)"} ·{" "}
            {daysLeft > 0
              ? `${daysLeft} days to go`
              : daysLeft === 0
                ? "due today"
                : `${-daysLeft} days past the due date`}
          </>
        ) : (
          <>
            {pregnancy.status === "delivered" ? "Delivered" : "Ended"}{" "}
            {pregnancy.endedOn && formatDate(pregnancy.endedOn)}
          </>
        )}
      </p>
    </div>
  );
}
