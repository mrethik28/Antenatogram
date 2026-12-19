import { Activity, CalendarDays, FileText, HeartHandshake, House, Users } from "lucide-react";
import { useUser } from "../../auth/context.ts";
import { firstName } from "../../lib/names.ts";
import { SectionPage } from "./SectionPage.tsx";

export function HomePage() {
  const user = useUser();
  return user.role === "doctor" ? (
    <SectionPage
      title="Patients"
      description="Everyone who has shared their records with you."
      icon={Users}
      coming="Your patient list, with each pregnancy's week and next visit, is on its way."
    />
  ) : (
    <SectionPage
      title={`Hello, ${firstName(user.fullName)}`}
      description="Your pregnancy at a glance."
      icon={House}
      coming="Your week of pregnancy, latest readings and next visit will show here."
    />
  );
}

export const ReadingsPage = () => (
  <SectionPage
    title="Readings"
    description="Weight, blood pressure, blood sugar and temperature, and your scans."
    icon={Activity}
    coming="Charts by week of pregnancy, and a quick way to log a reading."
  />
);

export const AppointmentsPage = () => (
  <SectionPage
    title="Visits"
    description="Upcoming and past appointments."
    icon={CalendarDays}
    coming="Your visits and their summaries."
  />
);

export const DocumentsPage = () => (
  <SectionPage
    title="Documents"
    description="Scans, reports and prescriptions."
    icon={FileText}
    coming="Upload from your phone's camera or files, and view them here."
  />
);

export const CarePage = () => (
  <SectionPage
    title="My care"
    description="Your medical history and the doctors you share it with."
    icon={HeartHandshake}
    coming="Invite your doctor with a code, and see when they looked at your records."
  />
);

export const SchedulePage = () => (
  <SectionPage
    title="Schedule"
    description="Your upcoming appointments."
    icon={CalendarDays}
    coming="Your appointments across all patients."
  />
);
