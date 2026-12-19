import type { Pregnancy } from "@antenatogram/shared";
import { Baby, Pencil } from "lucide-react";
import { useState } from "react";
import { Badge } from "../../components/ui/Badge.tsx";
import { Button } from "../../components/ui/Button.tsx";
import { Card, CardBody, CardHeader } from "../../components/ui/Card.tsx";
import { ErrorState } from "../../components/ui/ErrorState.tsx";
import { EmptyState, LoadingRegion, Skeleton } from "../../components/ui/Feedback.tsx";
import { Modal } from "../../components/ui/Modal.tsx";
import { formatDate, formatWeeks } from "../../lib/format.ts";
import { usePregnancies } from "../../lib/queries.ts";
import { EndPregnancyForm } from "./EndPregnancyForm.tsx";
import { PregnancyProgress } from "./PregnancyCard.tsx";
import { PregnancyForm } from "./PregnancyForm.tsx";

type Dialog =
  | { kind: "add" }
  | { kind: "edit"; pregnancy: Pregnancy }
  | { kind: "end"; pregnancy: Pregnancy }
  | null;

/** The current pregnancy's details with ways to change them, then any past pregnancies. */
export function PregnancyPanel({
  patientId,
  isPatient,
}: {
  patientId: string;
  isPatient: boolean;
}) {
  const query = usePregnancies(patientId);
  const [dialog, setDialog] = useState<Dialog>(null);
  const close = () => setDialog(null);

  if (query.isPending)
    return (
      <LoadingRegion label="Loading pregnancy">
        <Skeleton className="h-48" />
      </LoadingRegion>
    );
  if (query.isError)
    return <ErrorState error={query.error} retry={query.refetch} what="the pregnancy" />;

  const active = query.data.find((p) => p.status === "active");
  const past = query.data.filter((p) => p.status !== "active");

  return (
    <div className="space-y-6">
      {active ? (
        <Card>
          <CardHeader
            title="Current pregnancy"
            action={
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setDialog({ kind: "edit", pregnancy: active })}
              >
                <Pencil className="size-4" aria-hidden />
                Edit
              </Button>
            }
          />
          <CardBody className="space-y-6">
            <PregnancyProgress pregnancy={active} />
            <PregnancyDetails pregnancy={active} />
            <div className="border-t border-line pt-4">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setDialog({ kind: "end", pregnancy: active })}
              >
                Record a delivery or end of pregnancy
              </Button>
            </div>
          </CardBody>
        </Card>
      ) : (
        <Card>
          <EmptyState
            icon={Baby}
            title="No current pregnancy"
            action={<Button onClick={() => setDialog({ kind: "add" })}>Add a pregnancy</Button>}
          >
            {isPatient
              ? "Add your pregnancy to see your week, your due date, and your readings charted by week."
              : "Add the pregnancy to track the week, due date and readings."}
          </EmptyState>
        </Card>
      )}

      {past.length > 0 && (
        <Card>
          <CardHeader title="Past pregnancies" />
          <ul className="divide-y divide-line">
            {past.map((p) => (
              <li
                key={p.id}
                className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 sm:px-5"
              >
                <div>
                  <p className="font-medium text-ink">
                    {p.status === "delivered" ? "Delivered" : "Ended"}{" "}
                    {p.endedOn && formatDate(p.endedOn)}
                  </p>
                  <p className="text-sm text-ink-muted">
                    LMP {formatDate(p.lmp)} · {formatWeeks(p.gestationalAge)}
                  </p>
                  {p.outcomeNotes && <p className="mt-1 text-sm text-ink">{p.outcomeNotes}</p>}
                </div>
                <Badge>{p.conception === "ivf" ? "IVF" : "Natural"}</Badge>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <Modal
        open={dialog?.kind === "add" || dialog?.kind === "edit"}
        onOpenChange={(o) => !o && close()}
        title={dialog?.kind === "edit" ? "Edit pregnancy" : "Add a pregnancy"}
      >
        {(dialog?.kind === "add" || dialog?.kind === "edit") && (
          <PregnancyForm
            patientId={patientId}
            pregnancy={dialog.kind === "edit" ? dialog.pregnancy : undefined}
            onDone={close}
          />
        )}
      </Modal>
      <Modal
        open={dialog?.kind === "end"}
        onOpenChange={(o) => !o && close()}
        title="Record the end of the pregnancy"
      >
        {dialog?.kind === "end" && <EndPregnancyForm pregnancy={dialog.pregnancy} onDone={close} />}
      </Modal>
    </div>
  );
}

function PregnancyDetails({ pregnancy }: { pregnancy: Pregnancy }) {
  const rows: [string, string][] = [
    ["Last period (LMP)", formatDate(pregnancy.lmp)],
    ["Due date", `${formatDate(pregnancy.dueDate)}${pregnancy.dueDateRevised ? " (revised)" : ""}`],
    ["Conception", pregnancy.conception === "ivf" ? "IVF" : "Natural"],
    [
      "Glucose tolerance (2-hour)",
      pregnancy.gttMgDl === null ? "Not recorded" : `${pregnancy.gttMgDl} mg/dL`,
    ],
    ["HbA1c", pregnancy.hba1c === null ? "Not recorded" : `${pregnancy.hba1c}%`],
  ];
  return (
    <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
      {rows.map(([term, value]) => (
        <div key={term}>
          <dt className="text-sm text-ink-muted">{term}</dt>
          <dd className="mt-0.5 font-medium text-ink">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
