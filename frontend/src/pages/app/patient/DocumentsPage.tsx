import { useUser } from "../../../auth/context.ts";
import { PageHeader } from "../../../components/layout/PageHeader.tsx";
import { DocumentsPanel } from "../../../features/documents/DocumentsPanel.tsx";
import { useTitle } from "../../../lib/useTitle.ts";

export function DocumentsPage() {
  useTitle("Documents");
  const user = useUser();
  return (
    <>
      <PageHeader
        title="Documents"
        description="Scans, reports and prescriptions. Your doctors see them too."
      />
      <DocumentsPanel patientId={user.id} viewer="patient" userId={user.id} />
    </>
  );
}
