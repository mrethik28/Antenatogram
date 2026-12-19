import { UuidSchema } from "@antenatogram/shared";
import type { Request } from "express";
import { notFound } from "./errors.ts";

/** A UUID route parameter. Anything else can't name a record, so it's a 404. */
export function idParam(req: Request, name: string): string {
  const parsed = UuidSchema.safeParse(req.params[name]);
  if (!parsed.success) throw notFound();
  return parsed.data;
}
