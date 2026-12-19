import { CalendarDays, ChevronRight, ClipboardList, HeartHandshake, Plus } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import { useUser } from "../../../auth/context.ts";
import { PageHeader } from "../../../components/layout/PageHeader.tsx";
import { Button } from "../../../components/ui/Button.tsx";
import { Card, CardBody, CardHeader } from "../../../components/ui/Card.tsx";
import { ErrorState } from "../../../components/ui/ErrorState.tsx";
import { EmptyState, LoadingRegion, Skeleton } from "../../../components/ui/Feedback.tsx";
import { Modal } from "../../../components/ui/Modal.tsx";
import { PregnancyProgress } from "../../../features/pregnancy/PregnancyCard.tsx";
import { LatestReadings } from "../../../features/readings/LatestReadings.tsx";
import { MOTHER_TYPES } from "../../../features/readings/model.ts";
import { ReadingForm } from "../../../features/readings/ReadingForm.tsx";
import { formatDateTime, formatDayLong, relativeDays } from "../../../lib/format.ts";
import { firstName } from "../../../lib/names.ts";
import { useOverview } from "../../../lib/queries.ts";
import { useTitle } from "../../../lib/useTitle.ts";
import { Baby } from "lucide-react";

/** A patient's home: this week, latest readings, next visit, and shortcuts. */
export function PatientHomePage() {
  useTitle("Home");
  const user = useUser();
  const query = useOverview(user.id);
  const [logging, setLogging] = useState(false);

  return (
    <>
      <PageHeader
        title={`Hello, ${firstName(user.fullName)}`}
        description={formatDayLong(new Date().toISOString())}
      />
      {query.isPending ? (
        <LoadingRegion label="Loading your summary">
          <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
            <Skeleton className="h-44" />
            <Skeleton className="h-44" />
          </div>
          <Skeleton className="mt-6 h-32" />
        </LoadingRegion>
      ) : query.isError ? (
        <ErrorState error={query.error} retry={query.refetch} what="your summary" />
      ) : (
        <div className="space-y-6">
          <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
            {query.data.activePregnancy ? (
              <Card>
                <CardBody>
                  <PregnancyProgress pregnancy={query.data.activePregnancy} />
                  <Link
                    to="/app/pregnancy"
                    className="mt-4 inline-flex min-h-11 items-center gap-1 text-sm font-medium text-brand-700 hover:underline"
                  >
                    Pregnancy details
                    <ChevronRight className="size-4" aria-hidden />
                  </Link>
                </CardBody>
              </Card>
            ) : (
              <Card>
                <EmptyState
                  icon={Baby}
                  title="Add your pregnancy"
                  action={
                    <Button asChild>
                      <Link to="/app/pregnancy">Add pregnancy</Link>
                    </Button>
                  }
                >
                  Enter the first day of your last period to see your week and due date.
                </EmptyState>
              </Card>
            )}
            <Card>
              <CardHeader title="Next visit" />
              <CardBody>
                {query.data.nextAppointment ? (
                  <Link to="/app/appointments" className="group flex gap-3">
                    <CalendarDays className="mt-0.5 size-5 shrink-0 text-brand-700" aria-hidden />
                    <span>
                      <span className="block font-medium text-ink group-hover:underline">
                        {formatDateTime(query.data.nextAppointment.scheduledAt)}
                      </span>
                      <span className="block text-sm text-ink-muted">
                        {relativeDays(query.data.nextAppointment.scheduledAt)} · with{" "}
                        {query.data.nextAppointment.doctor.fullName}
                      </span>
                      {query.data.nextAppointment.location && (
                        <span className="block text-sm text-ink-muted">
                          {query.data.nextAppointment.location}
                        </span>
                      )}
                    </span>
                  </Link>
                ) : (
                  <p className="text-ink-muted">
                    Nothing booked. Your doctor books visits for you.
                  </p>
                )}
              </CardBody>
            </Card>
          </div>

          {query.data.activePregnancy && (
            <Card>
              <CardHeader
                title="Latest readings"
                action={
                  <Button size="sm" onClick={() => setLogging(true)}>
                    <Plus className="size-4" aria-hidden />
                    Log a reading
                  </Button>
                }
              />
              <LatestReadings
                latest={query.data.latestMeasurements}
                linkTo={(type) => `/app/readings?type=${type}`}
              />
            </Card>
          )}

          <nav aria-label="Shortcuts" className="grid gap-3 sm:grid-cols-2">
            <Shortcut
              to="/app/care?tab=history"
              icon={ClipboardList}
              title="Medical history"
              text="Illnesses, allergies, medicines and past pregnancies"
            />
            <Shortcut
              to="/app/care"
              icon={HeartHandshake}
              title="Your doctors"
              text="Invite a doctor, or see who opened your records"
            />
          </nav>

          {query.data.activePregnancy && (
            <Modal open={logging} onOpenChange={setLogging} title="Log a reading">
              {logging && (
                <ReadingForm
                  pregnancyId={query.data.activePregnancy.id}
                  patientId={user.id}
                  types={MOTHER_TYPES}
                  initialType="weight"
                  onDone={() => setLogging(false)}
                />
              )}
            </Modal>
          )}
        </div>
      )}
    </>
  );
}

function Shortcut({
  to,
  icon: Icon,
  title,
  text,
}: {
  to: string;
  icon: typeof Baby;
  title: string;
  text: string;
}) {
  return (
    <Link
      to={to}
      className="flex items-center gap-3 rounded-lg border border-line bg-surface px-4 py-3 hover:bg-subtle"
    >
      <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-700">
        <Icon className="size-5" aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-medium text-ink">{title}</span>
        <span className="block text-sm text-ink-muted">{text}</span>
      </span>
      <ChevronRight className="size-5 shrink-0 text-ink-faint" aria-hidden />
    </Link>
  );
}
