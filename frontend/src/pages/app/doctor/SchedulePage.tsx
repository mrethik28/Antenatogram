import type { Appointment } from "@antenatogram/shared";
import { CalendarDays } from "lucide-react";
import { PageHeader } from "../../../components/layout/PageHeader.tsx";
import { Card, CardHeader } from "../../../components/ui/Card.tsx";
import { ErrorState } from "../../../components/ui/ErrorState.tsx";
import { EmptyState, LoadingRegion, Skeleton } from "../../../components/ui/Feedback.tsx";
import { TabPanel, Tabs } from "../../../components/ui/Tabs.tsx";
import { VisitCard } from "../../../features/visits/VisitCard.tsx";
import { splitVisits } from "../../../features/visits/model.ts";
import { formatDayLong, relativeDays } from "../../../lib/format.ts";
import { useMyAppointments } from "../../../lib/queries.ts";
import { useTabParam } from "../../../lib/useTabParam.ts";
import { useTitle } from "../../../lib/useTitle.ts";

/** Visits by day, a heading for each day. */
function byDay(visits: Appointment[]) {
  const days = new Map<string, Appointment[]>();
  for (const v of visits) {
    const key = new Date(v.scheduledAt).toDateString();
    days.set(key, [...(days.get(key) ?? []), v]);
  }
  return [...days.values()];
}

/** A doctor's visits across all their patients. */
export function SchedulePage() {
  useTitle("Schedule");
  const query = useMyAppointments();
  const [tab, setTab] = useTabParam(["upcoming", "past"] as const, "upcoming");

  return (
    <>
      <PageHeader
        title="Schedule"
        description="Your visits with every patient. Open a patient to book or update one."
      />
      {query.isPending ? (
        <LoadingRegion label="Loading schedule">
          <Skeleton className="h-64" />
        </LoadingRegion>
      ) : query.isError ? (
        <ErrorState error={query.error} retry={query.refetch} what="your schedule" />
      ) : (
        (() => {
          const { upcoming, past } = splitVisits(query.data);
          const list = tab === "upcoming" ? upcoming : past;
          return (
            <Tabs
              value={tab}
              onValueChange={setTab}
              label="Schedule"
              tabs={[
                { value: "upcoming", label: "Upcoming", count: upcoming.length },
                { value: "past", label: "Past", count: past.length },
              ]}
            >
              <TabPanel value={tab}>
                {list.length === 0 ? (
                  <Card>
                    <EmptyState
                      icon={CalendarDays}
                      title={tab === "upcoming" ? "Nothing booked" : "No past visits"}
                    >
                      {tab === "upcoming"
                        ? "Book a visit from a patient's record."
                        : "Visits you've had will show here."}
                    </EmptyState>
                  </Card>
                ) : (
                  <div className="space-y-6">
                    {byDay(list).map((day) => (
                      <Card key={day[0]!.id}>
                        <CardHeader
                          title={formatDayLong(day[0]!.scheduledAt)}
                          description={
                            tab === "upcoming" ? relativeDays(day[0]!.scheduledAt) : undefined
                          }
                        />
                        <div className="divide-y divide-line">
                          {day.map((v) => (
                            <VisitCard key={v.id} visit={v} viewer="doctor" />
                          ))}
                        </div>
                      </Card>
                    ))}
                  </div>
                )}
              </TabPanel>
            </Tabs>
          );
        })()
      )}
    </>
  );
}
