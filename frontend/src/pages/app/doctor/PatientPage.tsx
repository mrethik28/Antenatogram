import { ArrowLeft } from "lucide-react";
import { Link, useParams } from "react-router";
import { useUser } from "../../../auth/context.ts";
import { Badge } from "../../../components/ui/Badge.tsx";
import { ErrorState } from "../../../components/ui/ErrorState.tsx";
import { LoadingRegion, Skeleton } from "../../../components/ui/Feedback.tsx";
import { TabPanel, Tabs } from "../../../components/ui/Tabs.tsx";
import { DocumentsPanel } from "../../../features/documents/DocumentsPanel.tsx";
import { HistoryPanel } from "../../../features/history/HistoryPanel.tsx";
import { PatientOverview } from "../../../features/patients/PatientOverview.tsx";
import { ReadingsPanel } from "../../../features/readings/ReadingsPanel.tsx";
import { VisitsPanel } from "../../../features/visits/VisitsPanel.tsx";
import { formatDate, formatWeeks, trimesterName } from "../../../lib/format.ts";
import { useOverview, usePatientAppointments } from "../../../lib/queries.ts";
import { useTabParam } from "../../../lib/useTabParam.ts";
import { useTitle } from "../../../lib/useTitle.ts";

const TABS = ["overview", "readings", "visits", "documents", "history"] as const;

/** One patient's record, as their doctor sees it. */
export function PatientPage() {
  const { patientId = "" } = useParams();
  const user = useUser();
  const overview = useOverview(patientId);
  const visits = usePatientAppointments(patientId);
  const [tab, setTab] = useTabParam(TABS, "overview");
  useTitle(overview.data?.patient.fullName ?? "Patient");

  const back = (
    <Link
      to="/app"
      className="mb-3 inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-ink-muted hover:text-ink"
    >
      <ArrowLeft className="size-4" aria-hidden />
      All patients
    </Link>
  );

  if (overview.isPending)
    return (
      <>
        {back}
        <LoadingRegion label="Loading patient">
          <Skeleton className="mb-6 h-12 w-64" />
          <Skeleton className="h-64" />
        </LoadingRegion>
      </>
    );
  if (overview.isError)
    return (
      <>
        {back}
        <ErrorState error={overview.error} retry={overview.refetch} what="this patient" />
      </>
    );

  const { patient, activePregnancy } = overview.data;
  return (
    <>
      {back}
      <div className="mb-5">
        <h1 className="text-2xl font-semibold tracking-tight text-ink">{patient.fullName}</h1>
        <p className="mt-1 flex flex-wrap items-center gap-2 text-[0.9375rem] text-ink-muted">
          {activePregnancy ? (
            <>
              <Badge tone="brand">{formatWeeks(activePregnancy.gestationalAge)}</Badge>
              {trimesterName(activePregnancy.gestationalAge.trimester)} · due{" "}
              {formatDate(activePregnancy.dueDate)}
            </>
          ) : (
            "No current pregnancy"
          )}
        </p>
      </div>
      <Tabs
        value={tab}
        onValueChange={setTab}
        label="Patient record"
        tabs={[
          { value: "overview", label: "Overview" },
          { value: "readings", label: "Readings" },
          { value: "visits", label: "Visits" },
          { value: "documents", label: "Documents" },
          { value: "history", label: "History" },
        ]}
      >
        <TabPanel value="overview">
          <PatientOverview
            patientId={patientId}
            readingsLink={(type) => `?tab=readings&type=${type}`}
          />
        </TabPanel>
        <TabPanel value="readings">
          <ReadingsPanel patientId={patientId} role="doctor" userId={user.id} />
        </TabPanel>
        <TabPanel value="visits">
          <VisitsPanel query={visits} viewer="doctor" userId={user.id} bookFor={patientId} />
        </TabPanel>
        <TabPanel value="documents">
          <DocumentsPanel patientId={patientId} viewer="doctor" userId={user.id} />
        </TabPanel>
        <TabPanel value="history">
          <HistoryPanel patientId={patientId} editable={false} />
        </TabPanel>
      </Tabs>
    </>
  );
}
