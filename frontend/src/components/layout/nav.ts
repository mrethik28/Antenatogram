import type { Role } from "@antenatogram/shared";
import {
  Activity,
  CalendarDays,
  FileText,
  HeartHandshake,
  House,
  Users,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  /** Only highlight for this exact path (for the home tab). */
  end?: boolean;
  /** Other paths that belong to this section, e.g. a patient's page under Patients. */
  also?: string[];
}

/** The sections of the app for each role. Phones show these as the bottom tab bar. */
export const NAV: Record<Role, NavItem[]> = {
  patient: [
    { to: "/app", label: "Home", icon: House, end: true, also: ["/app/pregnancy"] },
    { to: "/app/readings", label: "Readings", icon: Activity },
    { to: "/app/appointments", label: "Visits", icon: CalendarDays },
    { to: "/app/documents", label: "Documents", icon: FileText },
    { to: "/app/care", label: "My care", icon: HeartHandshake },
  ],
  doctor: [
    { to: "/app", label: "Patients", icon: Users, end: true, also: ["/app/patients/"] },
    { to: "/app/schedule", label: "Schedule", icon: CalendarDays },
  ],
};
