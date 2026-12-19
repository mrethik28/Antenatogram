import { useUser } from "../../../auth/context.ts";
import { PageHeader } from "../../../components/layout/PageHeader.tsx";
import { TabPanel, Tabs } from "../../../components/ui/Tabs.tsx";
import { AccessLogCard } from "../../../features/care/AccessLogCard.tsx";
import { DoctorsCard } from "../../../features/care/DoctorsCard.tsx";
import { InviteCard } from "../../../features/care/InviteCard.tsx";
import { HistoryPanel } from "../../../features/history/HistoryPanel.tsx";
import { useTabParam } from "../../../lib/useTabParam.ts";
import { useTitle } from "../../../lib/useTitle.ts";

const TABS = ["doctors", "history", "activity"] as const;

export function CarePage() {
  useTitle("My care");
  const user = useUser();
  const [tab, setTab] = useTabParam(TABS, "doctors");
  return (
    <>
      <PageHeader
        title="My care"
        description="Who can see your records, and the history they rely on."
      />
      <Tabs
        value={tab}
        onValueChange={setTab}
        label="My care"
        tabs={[
          { value: "doctors", label: "Doctors" },
          { value: "history", label: "Medical history" },
          { value: "activity", label: "Activity" },
        ]}
      >
        <TabPanel value="doctors">
          <div className="space-y-6">
            <DoctorsCard />
            <InviteCard />
          </div>
        </TabPanel>
        <TabPanel value="history">
          <HistoryPanel patientId={user.id} editable />
        </TabPanel>
        <TabPanel value="activity">
          <AccessLogCard />
        </TabPanel>
      </Tabs>
    </>
  );
}
