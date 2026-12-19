import {
  gestationalAge,
  type Appointment,
  type DocumentMeta,
  type Measurement,
  type PatientOverview,
  type Pregnancy,
  type User,
} from "@antenatogram/shared";
import { doctor, patient } from "./fakeApi.ts";

/** Plain records for tests, with sensible defaults. Dates are relative to now. */

const day = 86_400_000;
const isoDaysAgo = (n: number) => new Date(Date.now() - n * day).toISOString();
const dateDaysAgo = (n: number) => isoDaysAgo(n).slice(0, 10);

let n = 0;
const id = () => `0190a1b2-0000-7000-8000-${String(++n).padStart(12, "0")}`;

export function pregnancy(overrides: Partial<Pregnancy> = {}): Pregnancy {
  const lmp = overrides.lmp ?? dateDaysAgo(28 * 7);
  return {
    id: id(),
    patientId: patient.id,
    lmp,
    dueDate: new Date(Date.parse(`${lmp}T00:00:00Z`) + 280 * day).toISOString().slice(0, 10),
    dueDateRevised: false,
    conception: "natural",
    gttMgDl: null,
    hba1c: null,
    status: "active",
    endedOn: null,
    outcomeNotes: null,
    gestationalAge: gestationalAge(lmp, dateDaysAgo(0)),
    createdAt: isoDaysAgo(150),
    ...overrides,
  };
}

const by = (u: User) => ({ id: u.id, fullName: u.fullName, role: u.role });

export function measurement(
  p: Pregnancy,
  overrides: Partial<Measurement> & { daysAgo?: number } = {},
): Measurement {
  const { daysAgo = 1, ...rest } = overrides;
  return {
    id: id(),
    pregnancyId: p.id,
    type: "weight",
    value: 62,
    value2: null,
    measuredAt: isoDaysAgo(daysAgo),
    note: null,
    recordedBy: by(patient),
    createdAt: isoDaysAgo(daysAgo),
    ...rest,
  };
}

export function appointment(
  overrides: Partial<Appointment> & { inDays?: number } = {},
): Appointment {
  const { inDays = 3, ...rest } = overrides;
  return {
    id: id(),
    patient: { id: patient.id, fullName: patient.fullName },
    doctor: { id: doctor.id, fullName: doctor.fullName },
    scheduledAt: new Date(Date.now() + inDays * day).toISOString(),
    durationMinutes: 30,
    location: "Room 2",
    reason: "Routine check",
    status: "scheduled",
    summary: null,
    createdAt: isoDaysAgo(10),
    ...rest,
  };
}

export function document(overrides: Partial<DocumentMeta> = {}): DocumentMeta {
  return {
    id: id(),
    patientId: patient.id,
    kind: "report",
    title: "Blood test",
    fileName: "blood-test.pdf",
    mimeType: "application/pdf",
    sizeBytes: 120_000,
    uploadedBy: by(patient),
    createdAt: isoDaysAgo(5),
    ...overrides,
  };
}

export function overview(
  p: Pregnancy | null,
  overrides: Partial<PatientOverview> = {},
): PatientOverview {
  return {
    patient: {
      id: patient.id,
      fullName: patient.fullName,
      email: patient.email,
      profile: {
        dateOfBirth: "1994-05-02",
        phone: null,
        bloodGroup: "B+",
        heightCm: 160,
        city: "Pune",
        state: null,
        emergencyContactName: null,
        emergencyContactPhone: null,
        lifestyleNotes: null,
      },
    },
    activePregnancy: p,
    latestMeasurements: {},
    nextAppointment: null,
    ...overrides,
  };
}
