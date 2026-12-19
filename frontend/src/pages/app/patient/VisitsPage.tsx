import { useUser } from "../../../auth/context.ts";
import { PageHeader } from "../../../components/layout/PageHeader.tsx";
import { VisitsPanel } from "../../../features/visits/VisitsPanel.tsx";
import { useMyAppointments } from "../../../lib/queries.ts";
import { useTitle } from "../../../lib/useTitle.ts";

export function VisitsPage() {
  useTitle("Visits");
  const user = useUser();
  const query = useMyAppointments();
  return (
    <>
      <PageHeader
        title="Visits"
        description="Your appointments, and your doctor's notes from each."
      />
      <VisitsPanel query={query} viewer="patient" userId={user.id} />
    </>
  );
}
