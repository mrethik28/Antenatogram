import type { AccessAction } from "@antenatogram/shared";
import { Eye } from "lucide-react";
import { Card, CardHeader } from "../../components/ui/Card.tsx";
import { ErrorState } from "../../components/ui/ErrorState.tsx";
import { EmptyState, LoadingRegion, Skeleton } from "../../components/ui/Feedback.tsx";
import { formatDateTime } from "../../lib/format.ts";
import { useAccessLog } from "../../lib/queries.ts";

const ACTION: Record<AccessAction, string> = {
  viewed_records: "viewed your records",
  opened_document: "opened a document",
  added_record: "added to your records",
  changed_record: "changed your records",
};

/** Every time a doctor looked at or changed this patient's records, newest first. */
export function AccessLogCard() {
  const query = useAccessLog();
  return (
    <Card>
      <CardHeader
        title="Who looked at your records"
        description="The latest 100 visits by your doctors. Repeat views within 10 minutes count once."
      />
      {query.isPending ? (
        <LoadingRegion label="Loading activity">
          <Skeleton className="m-4 h-24" />
        </LoadingRegion>
      ) : query.isError ? (
        <ErrorState error={query.error} retry={query.refetch} what="the activity" />
      ) : query.data.length === 0 ? (
        <EmptyState icon={Eye} title="No activity yet">
          When a doctor opens your records, it will show here.
        </EmptyState>
      ) : (
        <ol className="divide-y divide-line">
          {query.data.map((e) => (
            <li
              key={e.id}
              className="flex flex-col gap-0.5 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5"
            >
              <p className="text-ink">
                <span className="font-medium">{e.doctor?.fullName ?? "A removed account"}</span>{" "}
                {ACTION[e.action]}
              </p>
              <p className="text-sm text-ink-muted tabular-nums">{formatDateTime(e.at)}</p>
            </li>
          ))}
        </ol>
      )}
    </Card>
  );
}
