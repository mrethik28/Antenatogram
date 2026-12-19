import {
  AppointmentQuerySchema,
  CreateAppointmentSchema,
  UpdateAppointmentSchema,
  type Appointment,
} from "@antenatogram/shared";
import { and, asc, eq, gte, lte, type SQL } from "drizzle-orm";
import { alias } from "drizzle-orm/mysql-core";
import { Router } from "express";
import type { Db } from "../../db/client.ts";
import { appointments, users, type AppointmentRow } from "../../db/schema.ts";
import { newId } from "../../lib/crypto.ts";
import { forbidden, notFound } from "../../lib/errors.ts";
import { idParam } from "../../lib/params.ts";
import { authOf, requireRole } from "../../middleware/auth.ts";
import type { Access } from "../access.ts";

const patientUser = alias(users, "patient_user");
const doctorUser = alias(users, "doctor_user");

/** Appointments with the names of the patient and doctor. */
function selectAppointments(db: Db, where: SQL | undefined) {
  return db
    .select({
      a: appointments,
      patientName: patientUser.fullName,
      doctorName: doctorUser.fullName,
    })
    .from(appointments)
    .innerJoin(patientUser, eq(patientUser.id, appointments.patientId))
    .innerJoin(doctorUser, eq(doctorUser.id, appointments.doctorId))
    .where(where)
    .orderBy(asc(appointments.scheduledAt));
}

function toAppointment(row: {
  a: AppointmentRow;
  patientName: string;
  doctorName: string;
}): Appointment {
  const { a } = row;
  return {
    id: a.id,
    patient: { id: a.patientId, fullName: row.patientName },
    doctor: { id: a.doctorId, fullName: row.doctorName },
    scheduledAt: a.scheduledAt.toISOString(),
    durationMinutes: a.durationMinutes,
    location: a.location,
    reason: a.reason,
    status: a.status,
    summary: a.summary,
    createdAt: a.createdAt.toISOString(),
  };
}

/** A patient's next scheduled appointment, with any doctor. */
export async function nextAppointment(db: Db, patientId: string): Promise<Appointment | null> {
  const [row] = await selectAppointments(
    db,
    and(
      eq(appointments.patientId, patientId),
      eq(appointments.status, "scheduled"),
      gte(appointments.scheduledAt, new Date()),
    ),
  ).limit(1);
  return row ? toAppointment(row) : null;
}

export function appointmentRoutes(deps: { db: Db; access: Access }) {
  const { db, access } = deps;
  const router = Router();

  async function load(id: string): Promise<Appointment> {
    const [row] = await selectAppointments(db, eq(appointments.id, id));
    if (!row) throw notFound();
    return toAppointment(row);
  }

  /** The caller's own appointments: a doctor's schedule, or a patient's visits. */
  router.get("/appointments", async (req, res) => {
    const auth = authOf(req);
    const query = AppointmentQuerySchema.parse(req.query);
    const rows = await selectAppointments(
      db,
      and(
        auth.role === "doctor"
          ? eq(appointments.doctorId, auth.userId)
          : eq(appointments.patientId, auth.userId),
        query.from ? gte(appointments.scheduledAt, new Date(query.from)) : undefined,
        query.to ? lte(appointments.scheduledAt, new Date(query.to)) : undefined,
        query.status ? eq(appointments.status, query.status) : undefined,
      ),
    );
    res.json(rows.map(toAppointment));
  });

  router.get("/patients/:patientId/appointments", async (req, res) => {
    const patientId = idParam(req, "patientId");
    await access.assertPatient(authOf(req), patientId, "viewed_records");
    const rows = await selectAppointments(db, eq(appointments.patientId, patientId));
    res.json(rows.map(toAppointment));
  });

  /** Doctors book appointments with their linked patients. */
  router.post("/patients/:patientId/appointments", requireRole("doctor"), async (req, res) => {
    const auth = authOf(req);
    const patientId = idParam(req, "patientId");
    await access.assertPatient(auth, patientId, "added_record");
    const input = CreateAppointmentSchema.parse(req.body);
    const id = newId();
    await db.insert(appointments).values({
      id,
      patientId,
      doctorId: auth.userId,
      scheduledAt: new Date(input.scheduledAt),
      durationMinutes: input.durationMinutes,
      location: input.location ?? null,
      reason: input.reason ?? null,
    });
    res.status(201).json(await load(id));
  });

  /**
   * The booking doctor can change anything while still linked to the patient. The patient can
   * only cancel an upcoming appointment.
   */
  router.patch("/appointments/:appointmentId", async (req, res) => {
    const auth = authOf(req);
    const current = await load(idParam(req, "appointmentId"));
    const input = UpdateAppointmentSchema.parse(req.body);

    if (auth.role === "doctor") {
      if (current.doctor.id !== auth.userId) throw notFound();
      await access.assertPatient(auth, current.patient.id, "changed_record");
    } else {
      if (current.patient.id !== auth.userId) throw notFound();
      const onlyCancelling =
        Object.keys(input).every((k) => k === "status") && input.status === "cancelled";
      if (!onlyCancelling)
        throw forbidden("You can cancel an appointment, but only your doctor can change it.");
      if (current.status !== "scheduled")
        throw forbidden("Only upcoming appointments can be cancelled.");
    }

    if (Object.keys(input).length === 0) return void res.json(current);
    await db
      .update(appointments)
      .set({
        scheduledAt: input.scheduledAt ? new Date(input.scheduledAt) : undefined,
        durationMinutes: input.durationMinutes,
        location: input.location,
        reason: input.reason,
        status: input.status,
        summary: input.summary,
      })
      .where(eq(appointments.id, current.id));
    res.json(await load(current.id));
  });

  return router;
}
