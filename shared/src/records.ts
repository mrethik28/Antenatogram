import { z } from "zod";
import { MEASUREMENT_TYPES, type MeasurementType } from "./constants.ts";
import { addDays, daysBetween, isIsoDate, today } from "./dates.ts";

// ---------------------------------------------------------------------------------------------
// Building blocks

export const IsoDateSchema = z.string().refine(isIsoDate, "Enter a valid date (YYYY-MM-DD)");

/** An instant with a time zone, e.g. 2026-05-01T09:30:00Z or 2026-05-01T15:00:00+05:30. */
export const IsoDateTimeSchema = z.iso.datetime({
  offset: true,
  message: "Enter a valid date and time",
});

/** Optional free text: trimmed, and an empty string means "clear it". */
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Use at most ${max} characters`)
    .transform((v) => (v === "" ? null : v))
    .nullable()
    .optional();

const PhoneSchema = z
  .string()
  .trim()
  .regex(/^\+?[0-9 ()-]{7,20}$/, "Enter a valid phone number")
  .nullable()
  .optional()
  .or(z.literal("").transform(() => null));

export const UuidSchema = z.uuid("Not a valid id");

/**
 * The latest date that can be "today" somewhere. Dates are compared in UTC, but just after
 * midnight in India (UTC+5:30) the local date is already a day ahead.
 */
const latestToday = () => addDays(today(), 1);

// ---------------------------------------------------------------------------------------------
// Profiles

export const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"] as const;
export type BloodGroup = (typeof BLOOD_GROUPS)[number];

export const UpdatePatientProfileSchema = z
  .object({
    fullName: z.string().trim().min(1, "Enter your name").max(100),
    dateOfBirth: IsoDateSchema.nullable()
      .refine((d) => d === null || d <= latestToday(), "Date of birth can't be in the future")
      .refine((d) => d === null || d >= "1900-01-01", "Enter a valid date of birth"),
    phone: PhoneSchema,
    bloodGroup: z.enum(BLOOD_GROUPS).nullable(),
    heightCm: z.number().int().min(100, "Enter your height in cm").max(250).nullable(),
    city: optionalText(100),
    state: optionalText(100),
    emergencyContactName: optionalText(100),
    emergencyContactPhone: PhoneSchema,
    lifestyleNotes: optionalText(2000),
  })
  .partial();
export type UpdatePatientProfileInput = z.input<typeof UpdatePatientProfileSchema>;

export const UpdateDoctorProfileSchema = z
  .object({
    fullName: z.string().trim().min(1, "Enter your name").max(100),
    phone: PhoneSchema,
    specialty: optionalText(100),
    registrationNumber: optionalText(50),
    clinicName: optionalText(150),
    city: optionalText(100),
    state: optionalText(100),
  })
  .partial();
export type UpdateDoctorProfileInput = z.input<typeof UpdateDoctorProfileSchema>;

// ---------------------------------------------------------------------------------------------
// Doctor–patient links

/** Letters and digits that can't be confused with each other when read aloud or typed. */
export const INVITE_CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export const INVITE_CODE_LENGTH = 8;

/** Accepts "abcd-2345", "ABCD 2345" or "ABCD2345"; normalises to "ABCD2345". */
export const InviteCodeSchema = z
  .string()
  .transform((v) => v.toUpperCase().replace(/[\s-]/g, ""))
  .pipe(
    z
      .string()
      .length(INVITE_CODE_LENGTH, "Enter the 8-character code")
      .regex(new RegExp(`^[${INVITE_CODE_ALPHABET}]+$`), "That isn't a valid code"),
  );

export const RedeemInviteSchema = z.object({ code: InviteCodeSchema });
export type RedeemInviteInput = z.input<typeof RedeemInviteSchema>;

// ---------------------------------------------------------------------------------------------
// Pregnancies

export const CONCEPTION_METHODS = ["natural", "ivf"] as const;
export const PREGNANCY_STATUSES = ["active", "delivered", "ended"] as const;
export type PregnancyStatus = (typeof PREGNANCY_STATUSES)[number];

/** How far back an LMP can be for a pregnancy that's still going: 44 weeks. */
const MAX_ACTIVE_DAYS = 44 * 7;

const pregnancyFields = {
  lmp: IsoDateSchema,
  /** Set when the due date was revised, e.g. by an ultrasound or IVF dating. */
  dueDate: IsoDateSchema.nullable().optional(),
  conception: z.enum(CONCEPTION_METHODS).default("natural"),
  /** 75 g oral glucose tolerance test, 2-hour value. */
  gttMgDl: z.number().int().min(30).max(600).nullable().optional(),
  hba1c: z.number().min(3).max(20).nullable().optional(),
};

const checkDueDate = (v: { lmp?: string; dueDate?: string | null }, ctx: z.RefinementCtx) => {
  if (!v.lmp || !v.dueDate) return;
  const days = daysBetween(v.lmp, v.dueDate);
  if (days < 240 || days > 300) {
    ctx.addIssue({
      code: "custom",
      path: ["dueDate"],
      message: "The due date should be 34 to 43 weeks after the LMP",
    });
  }
};

export const CreatePregnancySchema = z.object(pregnancyFields).superRefine((v, ctx) => {
  const now = today();
  if (v.lmp > latestToday())
    ctx.addIssue({ code: "custom", path: ["lmp"], message: "The LMP can't be in the future" });
  else if (v.lmp < addDays(now, -MAX_ACTIVE_DAYS)) {
    ctx.addIssue({ code: "custom", path: ["lmp"], message: "That's more than 44 weeks ago" });
  }
  checkDueDate(v, ctx);
});
export type CreatePregnancyInput = z.input<typeof CreatePregnancySchema>;

export const UpdatePregnancySchema = z
  .object({
    ...pregnancyFields,
    conception: z.enum(CONCEPTION_METHODS),
    status: z.enum(PREGNANCY_STATUSES),
    /** The delivery date, or when the pregnancy ended. */
    endedOn: IsoDateSchema.nullable(),
    outcomeNotes: optionalText(2000),
  })
  .partial()
  .superRefine((v, ctx) => {
    checkDueDate(v, ctx);
    if (v.status && v.status !== "active" && !v.endedOn) {
      ctx.addIssue({ code: "custom", path: ["endedOn"], message: "Enter the date" });
    }
    if (v.endedOn && v.endedOn > latestToday()) {
      ctx.addIssue({
        code: "custom",
        path: ["endedOn"],
        message: "This date can't be in the future",
      });
    }
  });
export type UpdatePregnancyInput = z.input<typeof UpdatePregnancySchema>;

// ---------------------------------------------------------------------------------------------
// Measurements

export interface MeasurementSpec {
  label: string;
  unit: string;
  min: number;
  max: number;
  /** Only blood pressure has a second value (diastolic). */
  min2?: number;
  max2?: number;
  /** Ultrasound measurements are entered by doctors only. */
  doctorOnly: boolean;
}

/** What each measurement means, its unit, and the range of plausible values. */
export const MEASUREMENTS: Record<MeasurementType, MeasurementSpec> = {
  weight: { label: "Weight", unit: "kg", min: 25, max: 250, doctorOnly: false },
  bloodsugar: { label: "Blood sugar", unit: "mg/dL", min: 20, max: 600, doctorOnly: false },
  temperature: { label: "Temperature", unit: "°C", min: 34, max: 43, doctorOnly: false },
  bloodpressure: {
    label: "Blood pressure",
    unit: "mmHg",
    min: 60,
    max: 260,
    min2: 30,
    max2: 160,
    doctorOnly: false,
  },
  hc: { label: "Head circumference", unit: "mm", min: 10, max: 450, doctorOnly: true },
  ac: { label: "Abdominal circumference", unit: "mm", min: 10, max: 450, doctorOnly: true },
  fl: { label: "Femur length", unit: "mm", min: 5, max: 100, doctorOnly: true },
  bpd: { label: "Biparietal diameter", unit: "mm", min: 5, max: 120, doctorOnly: true },
};

/** Two decimal places at most, which is what the database stores. */
const reading = z
  .number({ message: "Enter a number" })
  .refine(
    (n) => Number.isFinite(n) && Math.abs(n * 100 - Math.round(n * 100)) < 1e-6,
    "Use at most 2 decimal places",
  );

const checkReading = (
  v: { type: MeasurementType; value: number; value2?: number | null },
  ctx: z.RefinementCtx,
) => {
  const spec = MEASUREMENTS[v.type];
  if (v.value < spec.min || v.value > spec.max) {
    ctx.addIssue({
      code: "custom",
      path: ["value"],
      message: `${spec.label} should be between ${spec.min} and ${spec.max} ${spec.unit}`,
    });
  }
  if (spec.min2 !== undefined && spec.max2 !== undefined) {
    if (v.value2 === undefined || v.value2 === null) {
      ctx.addIssue({ code: "custom", path: ["value2"], message: "Enter the diastolic pressure" });
    } else if (v.value2 < spec.min2 || v.value2 > spec.max2) {
      ctx.addIssue({
        code: "custom",
        path: ["value2"],
        message: `Diastolic pressure should be between ${spec.min2} and ${spec.max2} mmHg`,
      });
    } else if (v.value2 >= v.value) {
      ctx.addIssue({
        code: "custom",
        path: ["value2"],
        message: "Diastolic pressure should be lower than systolic",
      });
    }
  } else if (v.value2 !== undefined && v.value2 !== null) {
    ctx.addIssue({
      code: "custom",
      path: ["value2"],
      message: "Only blood pressure has a second value",
    });
  }
};

/** Readings can't be in the future (a little slack allows for clock differences). */
const notInFuture = (at: string) => Date.parse(at) <= Date.now() + 5 * 60 * 1000;

export const CreateMeasurementSchema = z
  .object({
    type: z.enum(MEASUREMENT_TYPES),
    value: reading,
    value2: reading.nullable().optional(),
    measuredAt: IsoDateTimeSchema.refine(notInFuture, "This can't be in the future"),
    note: optionalText(500),
  })
  .superRefine(checkReading);
export type CreateMeasurementInput = z.input<typeof CreateMeasurementSchema>;

/** The type can't change; to fix a wrong type, delete the reading and add a new one. */
export const UpdateMeasurementSchema = z
  .object({
    value: reading,
    value2: reading.nullable(),
    measuredAt: IsoDateTimeSchema.refine(notInFuture, "This can't be in the future"),
    note: optionalText(500),
  })
  .partial();
export type UpdateMeasurementInput = z.input<typeof UpdateMeasurementSchema>;

/** Check an updated reading against its type, once the stored and new values are merged. */
export function validateReading(v: {
  type: MeasurementType;
  value: number;
  value2: number | null;
}) {
  return z
    .object({ type: z.enum(MEASUREMENT_TYPES), value: z.number(), value2: z.number().nullable() })
    .superRefine(checkReading)
    .parse(v);
}

export const MeasurementQuerySchema = z.object({
  type: z.enum(MEASUREMENT_TYPES).optional(),
});

// ---------------------------------------------------------------------------------------------
// Appointments

export const APPOINTMENT_STATUSES = ["scheduled", "completed", "cancelled"] as const;
export type AppointmentStatus = (typeof APPOINTMENT_STATUSES)[number];

export const CreateAppointmentSchema = z.object({
  scheduledAt: IsoDateTimeSchema,
  durationMinutes: z.number().int().min(5).max(240).default(30),
  location: optionalText(200),
  reason: optionalText(500),
});
export type CreateAppointmentInput = z.input<typeof CreateAppointmentSchema>;

export const UpdateAppointmentSchema = z
  .object({
    scheduledAt: IsoDateTimeSchema,
    durationMinutes: z.number().int().min(5).max(240),
    location: optionalText(200),
    reason: optionalText(500),
    status: z.enum(APPOINTMENT_STATUSES),
    /** The doctor's notes from the visit. */
    summary: optionalText(5000),
  })
  .partial();
export type UpdateAppointmentInput = z.input<typeof UpdateAppointmentSchema>;

export const AppointmentQuerySchema = z.object({
  from: IsoDateTimeSchema.optional(),
  to: IsoDateTimeSchema.optional(),
  status: z.enum(APPOINTMENT_STATUSES).optional(),
});

// ---------------------------------------------------------------------------------------------
// Documents

export const DOCUMENT_KINDS = ["scan", "report", "prescription", "other"] as const;
export type DocumentKind = (typeof DOCUMENT_KINDS)[number];

/** What can be uploaded. The type is checked from the file's contents, not its name. */
export const DOCUMENT_MIME_TYPES = ["application/pdf", "image/jpeg", "image/png"] as const;
export const DOCUMENT_MAX_BYTES = 10 * 1024 * 1024;

/** The form fields sent alongside the file. */
export const UploadDocumentSchema = z.object({
  kind: z.enum(DOCUMENT_KINDS),
  title: z.string().trim().min(1, "Give the document a title").max(200),
});
export type UploadDocumentInput = z.input<typeof UploadDocumentSchema>;

// ---------------------------------------------------------------------------------------------
// Medical history

export const HISTORY_CATEGORIES = [
  "illness",
  "surgery",
  "allergy",
  "medication",
  "previous_pregnancy",
] as const;
export type HistoryCategory = (typeof HISTORY_CATEGORIES)[number];

export const CreateHistoryItemSchema = z.object({
  category: z.enum(HISTORY_CATEGORIES),
  title: z.string().trim().min(1, "Enter a title").max(200),
  details: optionalText(2000),
  occurredOn: IsoDateSchema.refine((d) => d <= latestToday(), "This can't be in the future")
    .nullable()
    .optional(),
});
export type CreateHistoryItemInput = z.input<typeof CreateHistoryItemSchema>;

export const UpdateHistoryItemSchema = z
  .object({
    category: z.enum(HISTORY_CATEGORIES),
    title: z.string().trim().min(1, "Enter a title").max(200),
    details: optionalText(2000),
    occurredOn: IsoDateSchema.refine(
      (d) => d <= latestToday(),
      "This can't be in the future",
    ).nullable(),
  })
  .partial();
export type UpdateHistoryItemInput = z.input<typeof UpdateHistoryItemSchema>;

// ---------------------------------------------------------------------------------------------
// Lists

export const PatientSearchSchema = z.object({
  q: z.string().trim().max(100).optional(),
});
