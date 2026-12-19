import type { MeasurementType, Role } from "./constants.ts";
import type { GestationalAge } from "./dates.ts";
import type {
  AppointmentStatus,
  BloodGroup,
  DocumentKind,
  HistoryCategory,
  PregnancyStatus,
} from "./records.ts";

/** The signed-in user, as the API returns it. */
export interface User {
  id: string;
  email: string;
  fullName: string;
  role: Role;
  emailVerified: boolean;
  createdAt: string;
}

/** Returned by log-in and refresh. The refresh token travels only in an HttpOnly cookie. */
export interface Session {
  accessToken: string;
  /** Seconds until the access token expires. */
  expiresIn: number;
  user: User;
}

/** Stable, machine-readable error codes. The message is for people; branch on the code. */
export const ERROR_CODES = [
  "BAD_REQUEST",
  "VALIDATION_ERROR",
  "UNAUTHENTICATED",
  "INVALID_CREDENTIALS",
  "EMAIL_NOT_VERIFIED",
  "INVALID_OR_EXPIRED_TOKEN",
  "FORBIDDEN",
  "NOT_FOUND",
  "CONFLICT",
  "PAYLOAD_TOO_LARGE",
  "RATE_LIMITED",
  "INTERNAL",
] as const;
export type ErrorCode = (typeof ERROR_CODES)[number];

/** Every error response has this shape. */
export interface ApiError {
  error: {
    code: ErrorCode;
    message: string;
    /** For VALIDATION_ERROR: one message per invalid field, keyed by its path (e.g. "email"). */
    fields?: Record<string, string>;
  };
}

// ---------------------------------------------------------------------------------------------
// Records. Dates are "YYYY-MM-DD"; instants are ISO 8601 strings in UTC.

export interface PatientProfile {
  dateOfBirth: string | null;
  phone: string | null;
  bloodGroup: BloodGroup | null;
  heightCm: number | null;
  city: string | null;
  state: string | null;
  emergencyContactName: string | null;
  emergencyContactPhone: string | null;
  lifestyleNotes: string | null;
}

export interface DoctorProfile {
  phone: string | null;
  specialty: string | null;
  registrationNumber: string | null;
  clinicName: string | null;
  city: string | null;
  state: string | null;
}

export type Profile =
  | { role: "patient"; fullName: string; email: string; profile: PatientProfile }
  | { role: "doctor"; fullName: string; email: string; profile: DoctorProfile };

/** A doctor as their patients see them. */
export interface LinkedDoctor {
  id: string;
  fullName: string;
  email: string;
  specialty: string | null;
  clinicName: string | null;
  city: string | null;
  linkedAt: string;
}

export interface InviteCode {
  /** Formatted for reading out, e.g. "ABCD-2345". Shown once; only a hash is stored. */
  code: string;
  expiresAt: string;
}

export interface Pregnancy {
  id: string;
  patientId: string;
  lmp: string;
  /** The revised due date if one was set, otherwise 280 days after the LMP. */
  dueDate: string;
  dueDateRevised: boolean;
  conception: "natural" | "ivf";
  gttMgDl: number | null;
  hba1c: number | null;
  status: PregnancyStatus;
  endedOn: string | null;
  outcomeNotes: string | null;
  /** Today's gestational age while active; at the end date otherwise. */
  gestationalAge: GestationalAge;
  createdAt: string;
}

export interface Measurement {
  id: string;
  pregnancyId: string;
  type: MeasurementType;
  value: number;
  /** Diastolic pressure for blood pressure; null otherwise. */
  value2: number | null;
  measuredAt: string;
  note: string | null;
  recordedBy: { id: string; fullName: string; role: "patient" | "doctor" } | null;
  createdAt: string;
}

export interface Appointment {
  id: string;
  patient: { id: string; fullName: string };
  doctor: { id: string; fullName: string };
  scheduledAt: string;
  durationMinutes: number;
  location: string | null;
  reason: string | null;
  status: AppointmentStatus;
  summary: string | null;
  createdAt: string;
}

export interface DocumentMeta {
  id: string;
  patientId: string;
  kind: DocumentKind;
  title: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  uploadedBy: { id: string; fullName: string; role: "patient" | "doctor" } | null;
  createdAt: string;
}

export interface HistoryItem {
  id: string;
  category: HistoryCategory;
  title: string;
  details: string | null;
  occurredOn: string | null;
  createdAt: string;
  updatedAt: string;
}

/** One row in a doctor's patient list. */
export interface PatientSummary {
  id: string;
  fullName: string;
  email: string;
  linkedAt: string;
  activePregnancy: Pick<Pregnancy, "id" | "dueDate" | "gestationalAge"> | null;
  nextAppointment: Pick<Appointment, "id" | "scheduledAt"> | null;
}

/** Everything for a patient's home page, or the top of a doctor's view of them. */
export interface PatientOverview {
  patient: { id: string; fullName: string; email: string; profile: PatientProfile };
  activePregnancy: Pregnancy | null;
  /** The latest reading of each type in the active pregnancy. */
  latestMeasurements: Partial<Record<MeasurementType, Measurement>>;
  nextAppointment: Appointment | null;
}

/** When a doctor looked at or changed a patient's records. Shown to the patient. */
export interface AccessLogEntry {
  id: string;
  doctor: { id: string; fullName: string } | null;
  action: AccessAction;
  at: string;
}

export const ACCESS_ACTIONS = [
  "viewed_records",
  "opened_document",
  "added_record",
  "changed_record",
] as const;
export type AccessAction = (typeof ACCESS_ACTIONS)[number];
