import {
  UpdateDoctorProfileSchema,
  UpdatePatientProfileSchema,
  type DoctorProfile,
  type PatientProfile,
  type Profile,
} from "@antenatogram/shared";
import { eq } from "drizzle-orm";
import { Router } from "express";
import type { Db } from "../../db/client.ts";
import { doctorProfiles, patientProfiles, users } from "../../db/schema.ts";
import { unauthenticated } from "../../lib/errors.ts";
import { authOf } from "../../middleware/auth.ts";

const EMPTY_PATIENT: PatientProfile = {
  dateOfBirth: null,
  phone: null,
  bloodGroup: null,
  heightCm: null,
  city: null,
  state: null,
  emergencyContactName: null,
  emergencyContactPhone: null,
  lifestyleNotes: null,
};

const EMPTY_DOCTOR: DoctorProfile = {
  phone: null,
  specialty: null,
  registrationNumber: null,
  clinicName: null,
  city: null,
  state: null,
};

/** Copy only the profile's own fields, dropping the user id and timestamps. */
function pick<T extends object>(
  template: T,
  row: Partial<Record<keyof T, unknown>> | undefined,
): T {
  const out = { ...template };
  if (row)
    for (const key of Object.keys(template) as (keyof T)[])
      out[key] = (row[key] ?? null) as T[keyof T];
  return out;
}

export async function loadPatientProfile(db: Db, userId: string): Promise<PatientProfile> {
  const [row] = await db.select().from(patientProfiles).where(eq(patientProfiles.userId, userId));
  return pick(EMPTY_PATIENT, row);
}

export async function loadDoctorProfile(db: Db, userId: string): Promise<DoctorProfile> {
  const [row] = await db.select().from(doctorProfiles).where(eq(doctorProfiles.userId, userId));
  return pick(EMPTY_DOCTOR, row);
}

/** The signed-in user's profile. Mounted behind requireAuth. */
export function profileRoutes(deps: { db: Db }) {
  const { db } = deps;
  const router = Router();

  async function load(userId: string): Promise<Profile> {
    const [user] = await db.select().from(users).where(eq(users.id, userId));
    if (!user) throw unauthenticated();
    return user.role === "patient"
      ? {
          role: "patient",
          fullName: user.fullName,
          email: user.email,
          profile: await loadPatientProfile(db, userId),
        }
      : {
          role: "doctor",
          fullName: user.fullName,
          email: user.email,
          profile: await loadDoctorProfile(db, userId),
        };
  }

  router.get("/me/profile", async (req, res) => {
    res.json(await load(authOf(req).userId));
  });

  router.patch("/me/profile", async (req, res) => {
    const auth = authOf(req);
    const { fullName, ...fields } =
      auth.role === "patient"
        ? UpdatePatientProfileSchema.parse(req.body)
        : UpdateDoctorProfileSchema.parse(req.body);

    await db.transaction(async (tx) => {
      if (fullName !== undefined) {
        await tx.update(users).set({ fullName }).where(eq(users.id, auth.userId));
      }
      if (Object.keys(fields).length > 0) {
        const table = auth.role === "patient" ? patientProfiles : doctorProfiles;
        await tx
          .insert(table)
          .values({ userId: auth.userId, ...fields })
          .onDuplicateKeyUpdate({ set: fields });
      }
    });
    res.json(await load(auth.userId));
  });

  return router;
}
