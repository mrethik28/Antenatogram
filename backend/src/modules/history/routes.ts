import {
  CreateHistoryItemSchema,
  UpdateHistoryItemSchema,
  type HistoryItem,
} from "@antenatogram/shared";
import { asc, count, desc, eq } from "drizzle-orm";
import { Router } from "express";
import type { Db } from "../../db/client.ts";
import { historyItems, type HistoryItemRow } from "../../db/schema.ts";
import { newId } from "../../lib/crypto.ts";
import { HttpError, notFound } from "../../lib/errors.ts";
import { idParam } from "../../lib/params.ts";
import { authOf, requireRole } from "../../middleware/auth.ts";
import type { Access } from "../access.ts";

export const MAX_HISTORY_ITEMS = 500;

function toHistoryItem(row: HistoryItemRow): HistoryItem {
  return {
    id: row.id,
    category: row.category,
    title: row.title,
    details: row.details,
    occurredOn: row.occurredOn,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

/** Patients keep their own medical history; their linked doctors can read it. */
export function historyRoutes(deps: { db: Db; access: Access }) {
  const { db, access } = deps;
  const router = Router();

  async function load(id: string) {
    const [row] = await db.select().from(historyItems).where(eq(historyItems.id, id));
    if (!row) throw notFound();
    return row;
  }

  /** A patient's own item, or 404. */
  async function loadOwn(req: Parameters<typeof authOf>[0]) {
    const row = await load(idParam(req, "itemId"));
    if (row.patientId !== authOf(req).userId) throw notFound();
    return row;
  }

  router.get("/patients/:patientId/history", async (req, res) => {
    const patientId = idParam(req, "patientId");
    await access.assertPatient(authOf(req), patientId, "viewed_records");
    const rows = await db
      .select()
      .from(historyItems)
      .where(eq(historyItems.patientId, patientId))
      .orderBy(asc(historyItems.category), desc(historyItems.occurredOn), asc(historyItems.title));
    res.json(rows.map(toHistoryItem));
  });

  router.post("/patients/:patientId/history", requireRole("patient"), async (req, res) => {
    const patientId = idParam(req, "patientId");
    await access.assertPatient(authOf(req), patientId, "added_record");
    const input = CreateHistoryItemSchema.parse(req.body);
    const [{ total } = { total: 0 }] = await db
      .select({ total: count() })
      .from(historyItems)
      .where(eq(historyItems.patientId, patientId));
    if (total >= MAX_HISTORY_ITEMS) {
      throw new HttpError(409, "CONFLICT", "You've reached the limit on history items.");
    }
    const id = newId();
    await db.insert(historyItems).values({
      id,
      patientId,
      category: input.category,
      title: input.title,
      details: input.details ?? null,
      occurredOn: input.occurredOn ?? null,
    });
    res.status(201).json(toHistoryItem(await load(id)));
  });

  router.patch("/history/:itemId", requireRole("patient"), async (req, res) => {
    const current = await loadOwn(req);
    const input = UpdateHistoryItemSchema.parse(req.body);
    if (Object.keys(input).length > 0) {
      await db.update(historyItems).set(input).where(eq(historyItems.id, current.id));
    }
    res.json(toHistoryItem(await load(current.id)));
  });

  router.delete("/history/:itemId", requireRole("patient"), async (req, res) => {
    const current = await loadOwn(req);
    await db.delete(historyItems).where(eq(historyItems.id, current.id));
    res.status(204).end();
  });

  return router;
}
