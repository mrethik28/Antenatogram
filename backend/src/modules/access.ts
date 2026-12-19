import type { AccessAction } from "@antenatogram/shared";
import { and, eq, gt, isNull } from "drizzle-orm";
import type { Db } from "../db/client.ts";
import { accessLog, careLinks } from "../db/schema.ts";
import type { AccessTokenClaims } from "../lib/accessToken.ts";
import { newId } from "../lib/crypto.ts";
import { notFound } from "../lib/errors.ts";

/** Repeated views by the same doctor within this window are logged once. */
const LOG_DEDUPE_MS = 10 * 60 * 1000;

/**
 * The one place that decides who may see a patient's records:
 * - a patient, only their own;
 * - a doctor, only patients with an active link to them.
 *
 * Everyone else gets "not found", so the answer doesn't even confirm the records exist.
 * Doctors' access is written to the patient's access log.
 */
export function createAccess(db: Db) {
  async function hasActiveLink(patientId: string, doctorId: string): Promise<boolean> {
    const [row] = await db
      .select({ id: careLinks.id })
      .from(careLinks)
      .where(
        and(
          eq(careLinks.patientId, patientId),
          eq(careLinks.doctorId, doctorId),
          isNull(careLinks.revokedAt),
        ),
      )
      .limit(1);
    return row !== undefined;
  }

  async function log(patientId: string, doctorId: string, action: AccessAction) {
    const [recent] = await db
      .select({ id: accessLog.id })
      .from(accessLog)
      .where(
        and(
          eq(accessLog.doctorId, doctorId),
          eq(accessLog.patientId, patientId),
          eq(accessLog.action, action),
          gt(accessLog.createdAt, new Date(Date.now() - LOG_DEDUPE_MS)),
        ),
      )
      .limit(1);
    if (!recent) {
      await db.insert(accessLog).values({ id: newId(), patientId, doctorId, action });
    }
  }

  return {
    hasActiveLink,

    /**
     * Throw a 404 unless the caller may access this patient's records. For doctors, record the
     * access in the patient's log.
     */
    async assertPatient(
      auth: AccessTokenClaims,
      patientId: string,
      action: AccessAction,
    ): Promise<void> {
      if (auth.role === "patient") {
        if (auth.userId !== patientId) throw notFound();
        return;
      }
      if (!(await hasActiveLink(patientId, auth.userId))) throw notFound();
      await log(patientId, auth.userId, action);
    },
  };
}

export type Access = ReturnType<typeof createAccess>;
