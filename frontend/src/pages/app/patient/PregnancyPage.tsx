import { useUser } from "../../../auth/context.ts";
import { PageHeader } from "../../../components/layout/PageHeader.tsx";
import { PregnancyPanel } from "../../../features/pregnancy/PregnancyPanel.tsx";
import { useTitle } from "../../../lib/useTitle.ts";

export function PregnancyPage() {
  useTitle("My pregnancy");
  const user = useUser();
  return (
    <>
      <PageHeader
        title="My pregnancy"
        description="Your dates and test results. Your week and due date come from these."
      />
      <PregnancyPanel patientId={user.id} isPatient />
    </>
  );
}
