import type { Measurement, Pregnancy } from "@antenatogram/shared";
import { ChevronDown, Pencil, Trash2 } from "lucide-react";
import { useState } from "react";
import { Button } from "../../components/ui/Button.tsx";
import { ConfirmDialog } from "../../components/ui/ConfirmDialog.tsx";
import { formatDateTime } from "../../lib/format.ts";
import { formatReading, weekOf } from "./model.ts";

const SHOW_FIRST = 8;

/** Every reading, newest first: the latest few, then all on request. Also the chart's table view. */
export function ReadingList({
  readings,
  pregnancy,
  userId,
  onEdit,
  onDelete,
}: {
  readings: Measurement[];
  pregnancy: Pregnancy;
  userId: string;
  onEdit: (reading: Measurement) => void;
  onDelete: (reading: Measurement) => Promise<void>;
}) {
  const [showAll, setShowAll] = useState(false);
  const newestFirst = [...readings].reverse();
  const shown = showAll ? newestFirst : newestFirst.slice(0, SHOW_FIRST);
  return (
    <>
      <ul className="divide-y divide-line">
        {shown.map((m) => {
          const mine = m.recordedBy?.id === userId;
          return (
            <li key={m.id} className="flex items-center gap-3 px-4 py-3 sm:px-5">
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-ink tabular-nums">{formatReading(m)}</p>
                <p className="text-sm text-ink-muted">
                  {formatDateTime(m.measuredAt)} · week{" "}
                  {Math.floor(weekOf(m.measuredAt, pregnancy))}
                  {m.recordedBy && !mine && ` · by ${m.recordedBy.fullName}`}
                </p>
                {m.note && <p className="mt-0.5 text-sm text-ink">{m.note}</p>}
              </div>
              {mine && (
                <div className="flex shrink-0">
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label={`Edit reading from ${formatDateTime(m.measuredAt)}`}
                    onClick={() => onEdit(m)}
                  >
                    <Pencil className="size-4" aria-hidden />
                  </Button>
                  <ConfirmDialog
                    title="Delete this reading?"
                    description={`${formatReading(m)} on ${formatDateTime(m.measuredAt)} will be removed.`}
                    confirmLabel="Delete reading"
                    onConfirm={() => onDelete(m)}
                    trigger={
                      <Button
                        variant="ghost"
                        size="sm"
                        aria-label={`Delete reading from ${formatDateTime(m.measuredAt)}`}
                      >
                        <Trash2 className="size-4" aria-hidden />
                      </Button>
                    }
                  />
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {newestFirst.length > SHOW_FIRST && !showAll && (
        <div className="border-t border-line px-4 py-2 sm:px-5">
          <Button variant="ghost" size="sm" onClick={() => setShowAll(true)}>
            <ChevronDown className="size-4" aria-hidden />
            Show all {newestFirst.length} readings
          </Button>
        </div>
      )}
    </>
  );
}
