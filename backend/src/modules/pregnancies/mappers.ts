import {
  dueDateFromLmp,
  gestationalAge,
  today,
  type Measurement,
  type Pregnancy,
} from "@antenatogram/shared";
import type { MeasurementRow, PregnancyRow, UserRow } from "../../db/schema.ts";

export function toPregnancy(row: PregnancyRow): Pregnancy {
  const dueDate = row.dueDateRevised ?? dueDateFromLmp(row.lmp);
  // An ended pregnancy's age is frozen at its end date.
  const asOf = row.status === "active" ? today() : (row.endedOn ?? today());
  return {
    id: row.id,
    patientId: row.patientId,
    lmp: row.lmp,
    dueDate,
    dueDateRevised: row.dueDateRevised !== null,
    conception: row.conception,
    gttMgDl: row.gttMgDl,
    hba1c: row.hba1c,
    status: row.status,
    endedOn: row.endedOn,
    outcomeNotes: row.outcomeNotes,
    gestationalAge: gestationalAge(row.lmp, asOf, row.dueDateRevised ?? undefined),
    createdAt: row.createdAt.toISOString(),
  };
}

export function toMeasurement(
  row: MeasurementRow,
  recorder: Pick<UserRow, "id" | "fullName" | "role"> | null,
): Measurement {
  return {
    id: row.id,
    pregnancyId: row.pregnancyId,
    type: row.type,
    value: row.value,
    value2: row.value2,
    measuredAt: row.measuredAt.toISOString(),
    note: row.note,
    recordedBy: recorder?.id
      ? { id: recorder.id, fullName: recorder.fullName, role: recorder.role }
      : null,
    createdAt: row.createdAt.toISOString(),
  };
}
