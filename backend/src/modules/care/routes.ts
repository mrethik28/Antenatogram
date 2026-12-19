import {
  INVITE_CODE_ALPHABET,
  INVITE_CODE_LENGTH,
  PatientSearchSchema,
  RedeemInviteSchema,
  type AccessLogEntry,
  type InviteCode,
  type LinkedDoctor,
  type PatientSummary,
} from "@antenatogram/shared";
import { and, asc, desc, eq, gt, gte, inArray, isNull, like, or } from "drizzle-orm";
import { Router, type RequestHandler } from "express";
import { randomInt } from "node:crypto";
import type { Db } from "../../db/client.ts";
import {
  accessLog,
  appointments,
  careLinks,
  doctorProfiles,
  inviteCodes,
  pregnancies,
  users,
} from "../../db/schema.ts";
import { newId, sha256 } from "../../lib/crypto.ts";
import { HttpError, notFound } from "../../lib/errors.ts";
import { idParam } from "../../lib/params.ts";
import { authOf, requireRole } from "../../middleware/auth.ts";
import { toPregnancy } from "../pregnancies/mappers.ts";

const INVITE_TTL_MS = 24 * 60 * 60 * 1000;
const ACCESS_LOG_LIMIT = 100;

/** A random code from an alphabet without look-alike characters: about 40 bits. */
function generateCode(): string {
  let code = "";
  for (let i = 0; i < INVITE_CODE_LENGTH; i++) {
    code += INVITE_CODE_ALPHABET[randomInt(INVITE_CODE_ALPHABET.length)];
  }
  return code;
}
const formatCode = (code: string) => `${code.slice(0, 4)}-${code.slice(4)}`;

/** Escape LIKE wildcards so a search for "50%" means the text "50%". */
const likePattern = (q: string) => `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;

export function careRoutes(deps: { db: Db; redeemLimit: RequestHandler }) {
  const { db } = deps;
  const router = Router();
  const patientOnly = requireRole("patient");
  const doctorOnly = requireRole("doctor");

  // --- Patients: invite, list and remove their doctors, see who looked --------------------------

  /** A new code replaces any unused one, so only the latest code works. */
  router.post("/me/invite-codes", patientOnly, async (req, res) => {
    const patientId = authOf(req).userId;
    const code = generateCode();
    const expiresAt = new Date(Date.now() + INVITE_TTL_MS);
    await db.transaction(async (tx) => {
      // Find the old codes with a plain read and delete them by id. A DELETE that searched by
      // patient would lock the index gap where new codes go, so patients asking for codes at
      // the same moment deadlocked.
      const old = await tx
        .select({ id: inviteCodes.id })
        .from(inviteCodes)
        .where(and(eq(inviteCodes.patientId, patientId), isNull(inviteCodes.usedAt)));
      if (old.length > 0) {
        await tx.delete(inviteCodes).where(
          inArray(
            inviteCodes.id,
            old.map((c) => c.id),
          ),
        );
      }
      await tx
        .insert(inviteCodes)
        .values({ id: newId(), patientId, codeHash: sha256(code), expiresAt });
    });
    const body: InviteCode = { code: formatCode(code), expiresAt: expiresAt.toISOString() };
    res.status(201).json(body);
  });

  router.get("/me/doctors", patientOnly, async (req, res) => {
    const rows = await db
      .select({
        id: users.id,
        fullName: users.fullName,
        email: users.email,
        specialty: doctorProfiles.specialty,
        clinicName: doctorProfiles.clinicName,
        city: doctorProfiles.city,
        linkedAt: careLinks.linkedAt,
      })
      .from(careLinks)
      .innerJoin(users, eq(users.id, careLinks.doctorId))
      .leftJoin(doctorProfiles, eq(doctorProfiles.userId, careLinks.doctorId))
      .where(and(eq(careLinks.patientId, authOf(req).userId), isNull(careLinks.revokedAt)))
      .orderBy(asc(users.fullName));
    const doctors: LinkedDoctor[] = rows.map((r) => ({ ...r, linkedAt: r.linkedAt.toISOString() }));
    res.json(doctors);
  });

  /** Stop sharing records with a doctor. Their access ends immediately. */
  router.delete("/me/doctors/:doctorId", patientOnly, async (req, res) => {
    const [result] = await db
      .update(careLinks)
      .set({ revokedAt: new Date() })
      .where(
        and(
          eq(careLinks.patientId, authOf(req).userId),
          eq(careLinks.doctorId, idParam(req, "doctorId")),
          isNull(careLinks.revokedAt),
        ),
      );
    if (result.affectedRows === 0) throw notFound();
    res.status(204).end();
  });

  router.get("/me/access-log", patientOnly, async (req, res) => {
    const rows = await db
      .select({
        id: accessLog.id,
        action: accessLog.action,
        at: accessLog.createdAt,
        doctorId: users.id,
        doctorName: users.fullName,
      })
      .from(accessLog)
      .leftJoin(users, eq(users.id, accessLog.doctorId))
      .where(eq(accessLog.patientId, authOf(req).userId))
      .orderBy(desc(accessLog.createdAt))
      .limit(ACCESS_LOG_LIMIT);
    const entries: AccessLogEntry[] = rows.map((r) => ({
      id: r.id,
      action: r.action,
      at: r.at.toISOString(),
      doctor: r.doctorId && r.doctorName ? { id: r.doctorId, fullName: r.doctorName } : null,
    }));
    res.json(entries);
  });

  // --- Doctors: link with a code, list patients ---------------------------------------------

  router.post("/care-links", doctorOnly, deps.redeemLimit, async (req, res) => {
    const doctorId = authOf(req).userId;
    const { code } = RedeemInviteSchema.parse(req.body);

    const patient = await db.transaction(async (tx) => {
      const [invite] = await tx
        .select()
        .from(inviteCodes)
        .where(
          and(
            eq(inviteCodes.codeHash, sha256(code)),
            isNull(inviteCodes.usedAt),
            gt(inviteCodes.expiresAt, new Date()),
          ),
        )
        .for("update");
      if (!invite) {
        throw new HttpError(
          400,
          "INVALID_OR_EXPIRED_TOKEN",
          "That code is invalid or has expired. Ask your patient for a new one.",
        );
      }
      await tx.update(inviteCodes).set({ usedAt: new Date() }).where(eq(inviteCodes.id, invite.id));
      // Relinking a doctor who was removed reuses their row.
      await tx
        .insert(careLinks)
        .values({ id: newId(), patientId: invite.patientId, doctorId, linkedAt: new Date() })
        .onDuplicateKeyUpdate({ set: { revokedAt: null, linkedAt: new Date() } });
      const [row] = await tx
        .select({ id: users.id, fullName: users.fullName })
        .from(users)
        .where(eq(users.id, invite.patientId));
      return row!;
    });
    res.status(201).json({ patient });
  });

  router.get("/patients", doctorOnly, async (req, res) => {
    const doctorId = authOf(req).userId;
    const { q } = PatientSearchSchema.parse(req.query);
    const linked = await db
      .select({
        id: users.id,
        fullName: users.fullName,
        email: users.email,
        linkedAt: careLinks.linkedAt,
      })
      .from(careLinks)
      .innerJoin(users, eq(users.id, careLinks.patientId))
      .where(
        and(
          eq(careLinks.doctorId, doctorId),
          isNull(careLinks.revokedAt),
          q
            ? or(like(users.fullName, likePattern(q)), like(users.email, likePattern(q)))
            : undefined,
        ),
      )
      .orderBy(asc(users.fullName));

    const ids = linked.map((p) => p.id);
    const active = ids.length
      ? await db
          .select()
          .from(pregnancies)
          .where(and(inArray(pregnancies.patientId, ids), eq(pregnancies.status, "active")))
      : [];
    const upcoming = ids.length
      ? await db
          .select({
            id: appointments.id,
            patientId: appointments.patientId,
            scheduledAt: appointments.scheduledAt,
          })
          .from(appointments)
          .where(
            and(
              inArray(appointments.patientId, ids),
              eq(appointments.doctorId, doctorId),
              eq(appointments.status, "scheduled"),
              gte(appointments.scheduledAt, new Date()),
            ),
          )
          .orderBy(asc(appointments.scheduledAt))
      : [];

    const patients: PatientSummary[] = linked.map((p) => {
      const pregnancy = active.find((r) => r.patientId === p.id);
      const next = upcoming.find((a) => a.patientId === p.id);
      const dto = pregnancy && toPregnancy(pregnancy);
      return {
        ...p,
        linkedAt: p.linkedAt.toISOString(),
        activePregnancy: dto
          ? { id: dto.id, dueDate: dto.dueDate, gestationalAge: dto.gestationalAge }
          : null,
        nextAppointment: next ? { id: next.id, scheduledAt: next.scheduledAt.toISOString() } : null,
      };
    });
    res.json(patients);
  });

  return router;
}
