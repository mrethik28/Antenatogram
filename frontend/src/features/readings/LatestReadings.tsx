import { MEASUREMENTS, type Measurement, type MeasurementType } from "@antenatogram/shared";
import { Link } from "react-router";
import { formatDayMonth } from "../../lib/format.ts";
import { MOTHER_TYPES } from "./model.ts";

/** The latest value of each everyday reading, each linking to its chart. */
export function LatestReadings({
  latest,
  linkTo,
}: {
  latest: Partial<Record<MeasurementType, Measurement>>;
  /** Where each tile links, given its type. */
  linkTo: (type: MeasurementType) => string;
}) {
  return (
    <ul className="grid grid-cols-2 gap-px overflow-hidden rounded-b-lg bg-line sm:grid-cols-4">
      {MOTHER_TYPES.map((type) => {
        const m = latest[type];
        const spec = MEASUREMENTS[type];
        return (
          <li key={type} className="bg-surface">
            <Link to={linkTo(type)} className="block h-full px-4 py-3 hover:bg-subtle sm:px-5">
              <p className="text-sm text-ink-muted">{spec.label}</p>
              {m ? (
                <>
                  <p className="mt-0.5 text-lg font-semibold text-ink tabular-nums">
                    {m.value2 === null ? m.value : `${m.value}/${m.value2}`}{" "}
                    <span className="text-sm font-normal text-ink-muted">{spec.unit}</span>
                  </p>
                  <p className="text-xs text-ink-faint">{formatDayMonth(m.measuredAt)}</p>
                </>
              ) : (
                <p className="mt-0.5 text-[0.9375rem] text-ink-faint">No readings</p>
              )}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
