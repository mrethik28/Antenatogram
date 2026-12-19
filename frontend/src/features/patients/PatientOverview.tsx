import type { MeasurementType, PatientOverview as Overview } from "@antenatogram/shared";
import { CalendarDays } from "lucide-react";
import { Card, CardBody, CardHeader } from "../../components/ui/Card.tsx";
import { ErrorState } from "../../components/ui/ErrorState.tsx";
import { LoadingRegion, Skeleton } from "../../components/ui/Feedback.tsx";
import { ageFrom, formatDate, formatDateTime, relativeDays } from "../../lib/format.ts";
import { useOverview } from "../../lib/queries.ts";
import { PregnancyPanel } from "../pregnancy/PregnancyPanel.tsx";
import { LatestReadings } from "../readings/LatestReadings.tsx";

/** A doctor's first view of a patient: about them, latest readings, next visit, pregnancy. */
export function PatientOverview({
  patientId,
  readingsLink,
}: {
  patientId: string;
  readingsLink: (type: MeasurementType) => string;
}) {
  const query = useOverview(patientId);
  if (query.isPending)
    return (
      <LoadingRegion label="Loading overview">
        <Skeleton className="h-64" />
      </LoadingRegion>
    );
  if (query.isError)
    return <ErrorState error={query.error} retry={query.refetch} what="the overview" />;
  const o = query.data;

  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-2">
        <AboutCard overview={o} />
        <Card>
          <CardHeader title="Next visit" />
          <CardBody>
            {o.nextAppointment ? (
              <div className="flex gap-3">
                <CalendarDays className="mt-0.5 size-5 shrink-0 text-brand-700" aria-hidden />
                <div>
                  <p className="font-medium text-ink">
                    {formatDateTime(o.nextAppointment.scheduledAt)}
                  </p>
                  <p className="text-sm text-ink-muted">
                    {relativeDays(o.nextAppointment.scheduledAt)} · with{" "}
                    {o.nextAppointment.doctor.fullName}
                  </p>
                  {o.nextAppointment.reason && (
                    <p className="mt-1 text-sm text-ink">{o.nextAppointment.reason}</p>
                  )}
                </div>
              </div>
            ) : (
              <p className="text-ink-muted">No visit booked.</p>
            )}
          </CardBody>
        </Card>
      </div>
      {o.activePregnancy && (
        <Card>
          <CardHeader title="Latest readings" />
          <LatestReadings latest={o.latestMeasurements} linkTo={readingsLink} />
        </Card>
      )}
      <PregnancyPanel patientId={patientId} isPatient={false} />
    </div>
  );
}

function AboutCard({ overview }: { overview: Overview }) {
  const p = overview.patient.profile;
  const rows: [string, string | null][] = [
    ["Age", p.dateOfBirth ? `${ageFrom(p.dateOfBirth)} (born ${formatDate(p.dateOfBirth)})` : null],
    ["Blood group", p.bloodGroup],
    ["Height", p.heightCm ? `${p.heightCm} cm` : null],
    ["Phone", p.phone],
    [
      "Emergency contact",
      p.emergencyContactName
        ? [p.emergencyContactName, p.emergencyContactPhone].filter(Boolean).join(", ")
        : null,
    ],
    ["Lives in", [p.city, p.state].filter(Boolean).join(", ") || null],
  ];
  return (
    <Card>
      <CardHeader title="About" description={overview.patient.email} />
      <CardBody>
        <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
          {rows.map(([term, value]) => (
            <div
              key={term}
              className={
                term === "Emergency contact" || term === "Age" ? "col-span-2 sm:col-span-1" : ""
              }
            >
              <dt className="text-sm text-ink-muted">{term}</dt>
              <dd className={value ? "font-medium break-words text-ink" : "text-ink-faint"}>
                {value ?? "Not given"}
              </dd>
            </div>
          ))}
        </dl>
        {p.lifestyleNotes && (
          <div className="mt-4 border-t border-line pt-3">
            <p className="text-sm text-ink-muted">Lifestyle notes</p>
            <p className="mt-0.5 text-[0.9375rem] whitespace-pre-line text-ink">
              {p.lifestyleNotes}
            </p>
          </div>
        )}
      </CardBody>
    </Card>
  );
}
