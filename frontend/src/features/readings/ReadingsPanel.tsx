import {
  MEASUREMENTS,
  type Measurement,
  type MeasurementType,
  type Role,
} from "@antenatogram/shared";
import { useQueryClient } from "@tanstack/react-query";
import { Activity, Baby, Plus, ScanLine } from "lucide-react";
import { lazy, Suspense, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { Alert } from "../../components/ui/Alert.tsx";
import { Button } from "../../components/ui/Button.tsx";
import { Card, CardHeader } from "../../components/ui/Card.tsx";
import { ErrorState } from "../../components/ui/ErrorState.tsx";
import { EmptyState, LoadingRegion, Skeleton } from "../../components/ui/Feedback.tsx";
import { Modal } from "../../components/ui/Modal.tsx";
import { TabPanel, Tabs } from "../../components/ui/Tabs.tsx";
import { api } from "../../lib/api.ts";
import { formatDate } from "../../lib/format.ts";
import { keys, useMeasurements, usePregnancies } from "../../lib/queries.ts";
import { useToast } from "../../lib/toast.ts";
import { ALL_TYPES, isMeasurementType, MOTHER_TYPES, SCAN_TYPES, SHORT_LABEL } from "./model.ts";
import { ReadingForm } from "./ReadingForm.tsx";
import { ReadingList } from "./ReadingList.tsx";

// The charting library is most of this feature's size; load it only when there's a chart to draw.
const ReadingChart = lazy(() =>
  import("./ReadingChart.tsx").then((m) => ({ default: m.ReadingChart })),
);

/** A chart and list per reading type, for the current pregnancy (or the latest one). */
export function ReadingsPanel({
  patientId,
  role,
  userId,
}: {
  patientId: string;
  role: Role;
  userId: string;
}) {
  const [params, setParams] = useSearchParams();
  const typeParam = params.get("type");
  const requested: MeasurementType = isMeasurementType(typeParam) ? typeParam : "weight";
  const setType = (t: string) =>
    setParams(
      (p) => {
        p.set("type", t);
        return p;
      },
      { replace: true },
    );

  const pregnancies = usePregnancies(patientId);
  const pregnancy = pregnancies.data?.find((p) => p.status === "active") ?? pregnancies.data?.[0];
  const measurements = useMeasurements(pregnancy?.id);
  const [dialog, setDialog] = useState<{ reading?: Measurement } | null>(null);
  const queryClient = useQueryClient();
  const toast = useToast();

  const canRecord: readonly MeasurementType[] = role === "doctor" ? ALL_TYPES : MOTHER_TYPES;

  if (pregnancies.isPending || (pregnancy && measurements.isPending))
    return (
      <LoadingRegion label="Loading readings">
        <Skeleton className="mb-5 h-11" />
        <Skeleton className="h-72" />
      </LoadingRegion>
    );
  if (pregnancies.isError)
    return <ErrorState error={pregnancies.error} retry={pregnancies.refetch} what="readings" />;
  if (!pregnancy)
    return (
      <Card>
        <EmptyState
          icon={Baby}
          title="Add a pregnancy first"
          action={
            role === "patient" && (
              <Button asChild>
                <Link to="/app/pregnancy">Add your pregnancy</Link>
              </Button>
            )
          }
        >
          Readings are charted by week of pregnancy, so they need a pregnancy to belong to.
        </EmptyState>
      </Card>
    );
  if (measurements.isError)
    return <ErrorState error={measurements.error} retry={measurements.refetch} what="readings" />;

  const all = measurements.data ?? [];
  const counts = Object.fromEntries(
    ALL_TYPES.map((t) => [t, all.filter((m) => m.type === t).length]),
  );
  // Patients see a scan tab only once their doctor has recorded that measurement.
  const visible = ALL_TYPES.filter(
    (t) => role === "doctor" || !(SCAN_TYPES as readonly string[]).includes(t) || counts[t]! > 0,
  );
  const type = visible.includes(requested) ? requested : "weight";
  const readings = all.filter((m) => m.type === type);
  const spec = MEASUREMENTS[type];
  const isScan = (SCAN_TYPES as readonly string[]).includes(type);

  async function remove(reading: Measurement) {
    await api(`/measurements/${reading.id}`, { method: "DELETE" });
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: keys.measurements(reading.pregnancyId) }),
      queryClient.invalidateQueries({ queryKey: keys.overview(patientId) }),
    ]);
    toast.show("Reading deleted");
  }

  return (
    <>
      {pregnancy.status !== "active" && (
        <Alert tone="info" className="mb-4">
          These readings are from a pregnancy that{" "}
          {pregnancy.status === "delivered" ? "was delivered" : "ended"}
          {pregnancy.endedOn && ` on ${formatDate(pregnancy.endedOn)}`}.
        </Alert>
      )}
      <Tabs
        value={type}
        onValueChange={setType}
        label="Reading type"
        tabs={visible.map((t) => ({
          value: t,
          label: SHORT_LABEL[t],
          count: counts[t],
        }))}
      >
        <TabPanel value={type}>
          <Card>
            <CardHeader
              title={spec.label}
              description={isScan ? "From ultrasound scans" : undefined}
              action={
                canRecord.includes(type) && (
                  <Button size="sm" onClick={() => setDialog({})}>
                    <Plus className="size-4" aria-hidden />
                    <span>
                      Add<span className="sr-only sm:not-sr-only"> reading</span>
                    </span>
                  </Button>
                )
              }
            />
            {readings.length === 0 ? (
              <EmptyState
                icon={isScan ? ScanLine : Activity}
                title={`No ${spec.label.toLowerCase()} readings yet`}
              >
                {canRecord.includes(type)
                  ? "Add your first reading and it will appear here, charted by week."
                  : "Your doctor adds these from your scans."}
              </EmptyState>
            ) : (
              <>
                <div className="border-b border-line px-2 pt-4 pb-4 sm:px-5">
                  <Suspense fallback={<Skeleton className="h-60 sm:h-72" />}>
                    <ReadingChart type={type} readings={readings} pregnancy={pregnancy} />
                  </Suspense>
                </div>
                <h3 className="sr-only">All {spec.label.toLowerCase()} readings</h3>
                <ReadingList
                  key={type}
                  readings={readings}
                  pregnancy={pregnancy}
                  userId={userId}
                  onEdit={(reading) => setDialog({ reading })}
                  onDelete={remove}
                />
              </>
            )}
          </Card>
        </TabPanel>
      </Tabs>

      <Modal
        open={dialog !== null}
        onOpenChange={(o) => !o && setDialog(null)}
        title={dialog?.reading ? "Edit reading" : "Add a reading"}
      >
        {dialog && (
          <ReadingForm
            pregnancyId={pregnancy.id}
            patientId={patientId}
            types={canRecord}
            initialType={type}
            reading={dialog.reading}
            onDone={() => setDialog(null)}
          />
        )}
      </Modal>
    </>
  );
}
