import { useUser } from "../../../auth/context.ts";
import { PageHeader } from "../../../components/layout/PageHeader.tsx";
import { ReadingsPanel } from "../../../features/readings/ReadingsPanel.tsx";
import { useTitle } from "../../../lib/useTitle.ts";

export function ReadingsPage() {
  useTitle("Readings");
  const user = useUser();
  return (
    <>
      <PageHeader
        title="Readings"
        description="Your readings and scan measurements, charted by week of pregnancy."
      />
      <ReadingsPanel patientId={user.id} role="patient" userId={user.id} />
    </>
  );
}
