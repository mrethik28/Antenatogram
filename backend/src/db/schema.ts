import {
  ACCESS_ACTIONS,
  APPOINTMENT_STATUSES,
  BLOOD_GROUPS,
  CONCEPTION_METHODS,
  DOCUMENT_KINDS,
  HISTORY_CATEGORIES,
  MEASUREMENT_TYPES,
  PREGNANCY_STATUSES,
  ROLES,
} from "@antenatogram/shared";
import { sql } from "drizzle-orm";
import {
  char,
  check,
  date,
  datetime,
  decimal,
  index,
  int,
  mysqlEnum,
  mysqlTable,
  smallint,
  text,
  unique,
  varchar,
} from "drizzle-orm/mysql-core";

/**
 * Conventions:
 * - Primary keys are UUIDv7 strings: random enough to be unguessable, and time-ordered so
 *   inserts stay at the end of the index.
 * - Every timestamp is UTC with millisecond precision (the connection runs in UTC).
 * - Tokens are never stored, only their SHA-256 hashes, so a leaked database can't be used to
 *   log in or reset passwords.
 */
const id = () => char("id", { length: 36 }).primaryKey();
const timestamp = (name: string) => datetime(name, { mode: "date", fsp: 3 });
const createdAt = () =>
  timestamp("created_at")
    .notNull()
    .default(sql`(CURRENT_TIMESTAMP(3))`);
const sha256 = (name: string) => char(name, { length: 64 });

export const users = mysqlTable("users", {
  id: id(),
  /** Stored lowercased; see EmailSchema. */
  email: varchar("email", { length: 254 }).notNull().unique(),
  passwordHash: varchar("password_hash", { length: 255 }).notNull(),
  fullName: varchar("full_name", { length: 100 }).notNull(),
  role: mysqlEnum("role", ROLES).notNull(),
  emailVerifiedAt: timestamp("email_verified_at"),
  createdAt: createdAt(),
  updatedAt: timestamp("updated_at")
    .notNull()
    .default(sql`(CURRENT_TIMESTAMP(3))`)
    .$onUpdate(() => new Date()),
});

/**
 * One row per refresh token. Every refresh replaces the token with a new one in the same
 * family (one family per log-in). Presenting a token that was already replaced means it was
 * copied, so the whole family is revoked.
 */
export const refreshTokens = mysqlTable(
  "refresh_tokens",
  {
    id: id(),
    userId: char("user_id", { length: 36 })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    familyId: char("family_id", { length: 36 }).notNull(),
    tokenHash: sha256("token_hash").notNull().unique(),
    expiresAt: timestamp("expires_at").notNull(),
    /** Set when this token was exchanged for its successor. */
    rotatedAt: timestamp("rotated_at"),
    /** Set on log-out, password change, or suspected theft. */
    revokedAt: timestamp("revoked_at"),
    createdAt: createdAt(),
  },
  (t) => [
    index("refresh_tokens_user_idx").on(t.userId),
    index("refresh_tokens_family_idx").on(t.familyId),
    index("refresh_tokens_expires_idx").on(t.expiresAt),
  ],
);

export const EMAIL_TOKEN_PURPOSES = ["verify_email", "reset_password"] as const;
export type EmailTokenPurpose = (typeof EMAIL_TOKEN_PURPOSES)[number];

/** Single-use tokens sent by email for verifying an address or resetting a password. */
export const emailTokens = mysqlTable(
  "email_tokens",
  {
    id: id(),
    userId: char("user_id", { length: 36 })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    purpose: mysqlEnum("purpose", EMAIL_TOKEN_PURPOSES).notNull(),
    tokenHash: sha256("token_hash").notNull().unique(),
    expiresAt: timestamp("expires_at").notNull(),
    usedAt: timestamp("used_at"),
    createdAt: createdAt(),
  },
  (t) => [
    index("email_tokens_user_purpose_idx").on(t.userId, t.purpose),
    index("email_tokens_expires_idx").on(t.expiresAt),
  ],
);

const userRef = (name: string) => char(name, { length: 36 });
const updatedAt = () =>
  timestamp("updated_at")
    .notNull()
    .default(sql`(CURRENT_TIMESTAMP(3))`)
    .$onUpdate(() => new Date());
/** Calendar dates as "YYYY-MM-DD" strings, so no time zone can shift them. */
const calendarDate = (name: string) => date(name, { mode: "string" });

// ---------------------------------------------------------------------------------------------
// Profiles: role-specific details. Every field is optional; a row is created on first save.

export const patientProfiles = mysqlTable("patient_profiles", {
  userId: userRef("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  dateOfBirth: calendarDate("date_of_birth"),
  phone: varchar("phone", { length: 20 }),
  bloodGroup: mysqlEnum("blood_group", BLOOD_GROUPS),
  heightCm: smallint("height_cm"),
  city: varchar("city", { length: 100 }),
  state: varchar("state", { length: 100 }),
  emergencyContactName: varchar("emergency_contact_name", { length: 100 }),
  emergencyContactPhone: varchar("emergency_contact_phone", { length: 20 }),
  lifestyleNotes: varchar("lifestyle_notes", { length: 2000 }),
  updatedAt: updatedAt(),
});

export const doctorProfiles = mysqlTable("doctor_profiles", {
  userId: userRef("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  phone: varchar("phone", { length: 20 }),
  specialty: varchar("specialty", { length: 100 }),
  registrationNumber: varchar("registration_number", { length: 50 }),
  clinicName: varchar("clinic_name", { length: 150 }),
  city: varchar("city", { length: 100 }),
  state: varchar("state", { length: 100 }),
  updatedAt: updatedAt(),
});

// ---------------------------------------------------------------------------------------------
// Doctor–patient links. A doctor sees a patient's records only while an active link exists.

/** One row per doctor–patient pair; unlinking sets revoked_at, relinking clears it. */
export const careLinks = mysqlTable(
  "care_links",
  {
    id: id(),
    patientId: userRef("patient_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    doctorId: userRef("doctor_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    linkedAt: timestamp("linked_at").notNull(),
    revokedAt: timestamp("revoked_at"),
    createdAt: createdAt(),
  },
  (t) => [
    unique("care_links_pair_unique").on(t.patientId, t.doctorId),
    index("care_links_doctor_idx").on(t.doctorId),
  ],
);

/** Codes a patient gives a doctor to link with them. Single-use, short-lived, stored hashed. */
export const inviteCodes = mysqlTable(
  "invite_codes",
  {
    id: id(),
    patientId: userRef("patient_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    codeHash: sha256("code_hash").notNull().unique(),
    expiresAt: timestamp("expires_at").notNull(),
    usedAt: timestamp("used_at"),
    createdAt: createdAt(),
  },
  (t) => [index("invite_codes_patient_idx").on(t.patientId)],
);

// ---------------------------------------------------------------------------------------------
// Pregnancies and measurements

export const pregnancies = mysqlTable(
  "pregnancies",
  {
    id: id(),
    patientId: userRef("patient_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    lmp: calendarDate("lmp").notNull(),
    /** Set only when the due date was revised; otherwise it's 280 days after the LMP. */
    dueDateRevised: calendarDate("due_date_revised"),
    conception: mysqlEnum("conception", CONCEPTION_METHODS).notNull().default("natural"),
    gttMgDl: smallint("gtt_mg_dl"),
    hba1c: decimal("hba1c", { precision: 3, scale: 1, mode: "number" }),
    status: mysqlEnum("status", PREGNANCY_STATUSES).notNull().default("active"),
    endedOn: calendarDate("ended_on"),
    outcomeNotes: varchar("outcome_notes", { length: 2000 }),
    /**
     * The patient's id while the pregnancy is active, NULL otherwise. Its unique index lets the
     * database itself guarantee at most one active pregnancy per patient.
     */
    activePatientId: userRef("active_patient_id").generatedAlwaysAs(
      sql`(case when \`status\` = 'active' then \`patient_id\` end)`,
      // Virtual, not stored: MySQL won't cascade deletes through a column that feeds a stored
      // generated column. A virtual one can still carry the unique index.
      { mode: "virtual" },
    ),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("pregnancies_patient_idx").on(t.patientId),
    unique("pregnancies_one_active_unique").on(t.activePatientId),
    check("pregnancies_ended_check", sql`(${t.status} = 'active') = (${t.endedOn} is null)`),
  ],
);

/** Plausible ranges, matching MEASUREMENTS in the shared package. */
const measurementRanges = sql.raw(
  [
    "(`type` = 'weight' and `value` between 25 and 250)",
    "(`type` = 'bloodsugar' and `value` between 20 and 600)",
    "(`type` = 'temperature' and `value` between 34 and 43)",
    "(`type` = 'bloodpressure' and `value` between 60 and 260)",
    "(`type` in ('hc', 'ac') and `value` between 10 and 450)",
    "(`type` = 'fl' and `value` between 5 and 100)",
    "(`type` = 'bpd' and `value` between 5 and 120)",
  ].join(" or "),
);

export const measurements = mysqlTable(
  "measurements",
  {
    id: id(),
    pregnancyId: char("pregnancy_id", { length: 36 })
      .notNull()
      .references(() => pregnancies.id, { onDelete: "cascade" }),
    type: mysqlEnum("type", MEASUREMENT_TYPES).notNull(),
    value: decimal("value", { precision: 6, scale: 2, mode: "number" }).notNull(),
    /** Diastolic pressure; only for blood pressure. */
    value2: decimal("value2", { precision: 6, scale: 2, mode: "number" }),
    measuredAt: timestamp("measured_at").notNull(),
    note: varchar("note", { length: 500 }),
    recordedBy: userRef("recorded_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: createdAt(),
  },
  (t) => [
    index("measurements_pregnancy_type_time_idx").on(t.pregnancyId, t.type, t.measuredAt),
    check("measurements_range_check", measurementRanges),
    check(
      "measurements_value2_check",
      sql`(${t.type} = 'bloodpressure') = (${t.value2} is not null)`,
    ),
  ],
);

// ---------------------------------------------------------------------------------------------
// Appointments, documents, medical history

export const appointments = mysqlTable(
  "appointments",
  {
    id: id(),
    patientId: userRef("patient_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    doctorId: userRef("doctor_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    scheduledAt: timestamp("scheduled_at").notNull(),
    durationMinutes: smallint("duration_minutes").notNull().default(30),
    location: varchar("location", { length: 200 }),
    reason: varchar("reason", { length: 500 }),
    status: mysqlEnum("status", APPOINTMENT_STATUSES).notNull().default("scheduled"),
    summary: text("summary"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("appointments_patient_time_idx").on(t.patientId, t.scheduledAt),
    index("appointments_doctor_time_idx").on(t.doctorId, t.scheduledAt),
    check("appointments_duration_check", sql`${t.durationMinutes} between 5 and 240`),
  ],
);

export const documents = mysqlTable(
  "documents",
  {
    id: id(),
    patientId: userRef("patient_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    uploadedBy: userRef("uploaded_by").references(() => users.id, { onDelete: "set null" }),
    kind: mysqlEnum("kind", DOCUMENT_KINDS).notNull(),
    title: varchar("title", { length: 200 }).notNull(),
    /** The name it was uploaded with; shown to people, never used as a path. */
    fileName: varchar("file_name", { length: 255 }).notNull(),
    mimeType: varchar("mime_type", { length: 100 }).notNull(),
    sizeBytes: int("size_bytes").notNull(),
    /** The stored file's name: random, with no extension or user input in it. */
    storageKey: char("storage_key", { length: 36 }).notNull().unique(),
    createdAt: createdAt(),
  },
  (t) => [index("documents_patient_idx").on(t.patientId, t.createdAt)],
);

export const historyItems = mysqlTable(
  "medical_history_items",
  {
    id: id(),
    patientId: userRef("patient_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    category: mysqlEnum("category", HISTORY_CATEGORIES).notNull(),
    title: varchar("title", { length: 200 }).notNull(),
    details: varchar("details", { length: 2000 }),
    occurredOn: calendarDate("occurred_on"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("medical_history_items_patient_idx").on(t.patientId)],
);

/** Every time a doctor viewed or changed a patient's records, for the patient to see. */
export const accessLog = mysqlTable(
  "access_log",
  {
    id: id(),
    patientId: userRef("patient_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    doctorId: userRef("doctor_id").references(() => users.id, { onDelete: "set null" }),
    action: mysqlEnum("action", ACCESS_ACTIONS).notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    index("access_log_patient_time_idx").on(t.patientId, t.createdAt),
    index("access_log_dedupe_idx").on(t.doctorId, t.patientId, t.action, t.createdAt),
  ],
);

export type UserRow = typeof users.$inferSelect;
export type PregnancyRow = typeof pregnancies.$inferSelect;
export type MeasurementRow = typeof measurements.$inferSelect;
export type AppointmentRow = typeof appointments.$inferSelect;
export type DocumentRow = typeof documents.$inferSelect;
export type HistoryItemRow = typeof historyItems.$inferSelect;
