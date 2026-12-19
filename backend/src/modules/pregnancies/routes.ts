import {
  CreateMeasurementSchema,
  CreatePregnancySchema,
  daysBetween,
  dueDateFromLmp,
  MEASUREMENTS,
  MeasurementQuerySchema,
  UpdateMeasurementSchema,
  UpdatePregnancySchema,
  validateReading,
  type Measurement,
  type MeasurementType,
  type PatientOverview,
} from "@antenatogram/shared";
import { and, asc, count, desc, eq } from "drizzle-orm";
import { Router } from "express";
import type { Db } from "../../db/client.ts";
import { measurements, pregnancies, users } from "../../db/schema.ts";
import { newId } from "../../lib/crypto.ts";
import { forbidden, HttpError, notFound } from "../../lib/errors.ts";
import { idParam } from "../../lib/params.ts";
import { authOf } from "../../middleware/auth.ts";
import type { Access } from "../access.ts";
import { nextAppointment } from "../appointments/routes.ts";
import { isDuplicateKey } from "../../lib/dbErrors.ts";
import { loadPatientProfile } from "../profiles/routes.ts";
import { toMeasurement, toPregnancy } from "./mappers.ts";

/** Upper bound on readings per pregnancy: years of several readings a day. */
export const MAX_MEASUREMENTS_PER_PREGNANCY = 5000;

const conflict = (message: string) => new HttpError(409, "CONFLICT", message);
const activeConflict = () =>
  conflict("There's already an active pregnancy. End it before starting a new one.");

/** Measurements with the person who recorded each one. */
function selectMeasurements(db: Db) {
  return db
    .select({
      m: measurements,
      recorder: { id: users.id, fullName: users.fullName, role: users.role },
    })
    .from(measurements)
    .leftJoin(users, eq(users.id, measurements.recordedBy));
}

export function pregnancyRoutes(deps: { db: Db; access: Access }) {
  const { db, access } = deps;
  const router = Router();

  async function loadPregnancy(id: string) {
    const [row] = await db.select().from(pregnancies).where(eq(pregnancies.id, id));
    if (!row) throw notFound();
    return row;
  }

  async function loadMeasurement(id: string) {
    const [row] = await db
      .select({ m: measurements, patientId: pregnancies.patientId })
      .from(measurements)
      .innerJoin(pregnancies, eq(pregnancies.id, measurements.pregnancyId))
      .where(eq(measurements.id, id));
    if (!row) throw notFound();
    return row;
  }

  async function measurementDto(id: string): Promise<Measurement> {
    const [row] = await selectMeasurements(db).where(eq(measurements.id, id));
    if (!row) throw notFound();
    return toMeasurement(row.m, row.recorder);
  }

  // --- Overview -------------------------------------------------------------------------------

  router.get("/patients/:patientId/overview", async (req, res) => {
    const patientId = idParam(req, "patientId");
    await access.assertPatient(authOf(req), patientId, "viewed_records");

    const [patient] = await db.select().from(users).where(eq(users.id, patientId));
    if (!patient || patient.role !== "patient") throw notFound();

    const [active] = await db
      .select()
      .from(pregnancies)
      .where(and(eq(pregnancies.patientId, patientId), eq(pregnancies.status, "active")));

    const latestMeasurements: Partial<Record<MeasurementType, Measurement>> = {};
    if (active) {
      // Newest first; keep the first of each type.
      const rows = await selectMeasurements(db)
        .where(eq(measurements.pregnancyId, active.id))
        .orderBy(desc(measurements.measuredAt));
      for (const row of rows) latestMeasurements[row.m.type] ??= toMeasurement(row.m, row.recorder);
    }

    const overview: PatientOverview = {
      patient: {
        id: patient.id,
        fullName: patient.fullName,
        email: patient.email,
        profile: await loadPatientProfile(db, patientId),
      },
      activePregnancy: active ? toPregnancy(active) : null,
      latestMeasurements,
      nextAppointment: await nextAppointment(db, patientId),
    };
    res.json(overview);
  });

  // --- Pregnancies ----------------------------------------------------------------------------

  router.get("/patients/:patientId/pregnancies", async (req, res) => {
    const patientId = idParam(req, "patientId");
    await access.assertPatient(authOf(req), patientId, "viewed_records");
    const rows = await db
      .select()
      .from(pregnancies)
      .where(eq(pregnancies.patientId, patientId))
      .orderBy(desc(pregnancies.lmp));
    res.json(rows.map(toPregnancy));
  });

  router.post("/patients/:patientId/pregnancies", async (req, res) => {
    const patientId = idParam(req, "patientId");
    await access.assertPatient(authOf(req), patientId, "added_record");
    const input = CreatePregnancySchema.parse(req.body);

    const id = newId();
    try {
      await db.insert(pregnancies).values({
        id,
        patientId,
        lmp: input.lmp,
        dueDateRevised:
          input.dueDate && input.dueDate !== dueDateFromLmp(input.lmp) ? input.dueDate : null,
        conception: input.conception,
        gttMgDl: input.gttMgDl ?? null,
        hba1c: input.hba1c ?? null,
      });
    } catch (err) {
      if (isDuplicateKey(err)) throw activeConflict();
      throw err;
    }
    res.status(201).json(toPregnancy(await loadPregnancy(id)));
  });

  router.patch("/pregnancies/:pregnancyId", async (req, res) => {
    const current = await loadPregnancy(idParam(req, "pregnancyId"));
    await access.assertPatient(authOf(req), current.patientId, "changed_record");
    const input = UpdatePregnancySchema.parse(req.body);

    const lmp = input.lmp ?? current.lmp;
    const revised =
      input.dueDate === undefined
        ? current.dueDateRevised
        : input.dueDate && input.dueDate !== dueDateFromLmp(lmp)
          ? input.dueDate
          : null;
    if (revised) {
      const days = daysBetween(lmp, revised);
      if (days < 240 || days > 300) {
        throw new HttpError(400, "VALIDATION_ERROR", "Check the highlighted fields.", {
          dueDate: "The due date should be 34 to 43 weeks after the LMP",
        });
      }
    }
    const status = input.status ?? current.status;

    try {
      await db
        .update(pregnancies)
        .set({
          lmp,
          dueDateRevised: revised,
          conception: input.conception,
          gttMgDl: input.gttMgDl,
          hba1c: input.hba1c,
          status,
          // Reopening a pregnancy clears its end date.
          endedOn: status === "active" ? null : (input.endedOn ?? current.endedOn),
          outcomeNotes: input.outcomeNotes,
        })
        .where(eq(pregnancies.id, current.id));
    } catch (err) {
      if (isDuplicateKey(err)) throw activeConflict();
      throw err;
    }
    res.json(toPregnancy(await loadPregnancy(current.id)));
  });

  // --- Measurements ---------------------------------------------------------------------------

  router.get("/pregnancies/:pregnancyId/measurements", async (req, res) => {
    const pregnancy = await loadPregnancy(idParam(req, "pregnancyId"));
    await access.assertPatient(authOf(req), pregnancy.patientId, "viewed_records");
    const { type } = MeasurementQuerySchema.parse(req.query);
    const rows = await selectMeasurements(db)
      .where(
        and(
          eq(measurements.pregnancyId, pregnancy.id),
          type ? eq(measurements.type, type) : undefined,
        ),
      )
      .orderBy(asc(measurements.measuredAt));
    res.json(rows.map((row) => toMeasurement(row.m, row.recorder)));
  });

  router.post("/pregnancies/:pregnancyId/measurements", async (req, res) => {
    const auth = authOf(req);
    const pregnancy = await loadPregnancy(idParam(req, "pregnancyId"));
    await access.assertPatient(auth, pregnancy.patientId, "added_record");
    const input = CreateMeasurementSchema.parse(req.body);
    if (MEASUREMENTS[input.type].doctorOnly && auth.role !== "doctor") {
      throw forbidden("Only a doctor can record ultrasound measurements.");
    }

    const [{ total } = { total: 0 }] = await db
      .select({ total: count() })
      .from(measurements)
      .where(eq(measurements.pregnancyId, pregnancy.id));
    if (total >= MAX_MEASUREMENTS_PER_PREGNANCY) {
      throw conflict("This pregnancy has reached the limit on readings.");
    }

    const id = newId();
    await db.insert(measurements).values({
      id,
      pregnancyId: pregnancy.id,
      type: input.type,
      value: input.value,
      value2: input.value2 ?? null,
      measuredAt: new Date(input.measuredAt),
      note: input.note ?? null,
      recordedBy: auth.userId,
    });
    res.status(201).json(await measurementDto(id));
  });

  /** Readings can be changed only by whoever recorded them. */
  async function loadOwnMeasurement(measurementId: string, auth: ReturnType<typeof authOf>) {
    const row = await loadMeasurement(measurementId);
    await access.assertPatient(auth, row.patientId, "changed_record");
    if (row.m.recordedBy !== auth.userId) {
      throw forbidden("You can only change readings you recorded.");
    }
    return row.m;
  }

  router.patch("/measurements/:measurementId", async (req, res) => {
    const auth = authOf(req);
    const current = await loadOwnMeasurement(idParam(req, "measurementId"), auth);
    const input = UpdateMeasurementSchema.parse(req.body);
    if (Object.keys(input).length === 0) return void res.json(await measurementDto(current.id));
    const merged = validateReading({
      type: current.type,
      value: input.value ?? current.value,
      value2: input.value2 === undefined ? current.value2 : input.value2,
    });
    await db
      .update(measurements)
      .set({
        value: merged.value,
        value2: merged.value2,
        measuredAt: input.measuredAt ? new Date(input.measuredAt) : undefined,
        note: input.note,
      })
      .where(eq(measurements.id, current.id));
    res.json(await measurementDto(current.id));
  });

  router.delete("/measurements/:measurementId", async (req, res) => {
    const current = await loadOwnMeasurement(idParam(req, "measurementId"), authOf(req));
    await db.delete(measurements).where(eq(measurements.id, current.id));
    res.status(204).end();
  });

  return router;
}
