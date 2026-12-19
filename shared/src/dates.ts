/**
 * Calendar dates are "YYYY-MM-DD" strings, compared as UTC midnights so that time zones and
 * daylight saving never shift a date by a day.
 */

const DAY_MS = 24 * 60 * 60 * 1000;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** True for a real calendar date in YYYY-MM-DD form (rejects 2025-02-30). */
export function isIsoDate(value: string): boolean {
  if (!ISO_DATE.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

const toUtc = (date: string) => Date.parse(`${date}T00:00:00Z`);
const fromUtc = (ms: number) => new Date(ms).toISOString().slice(0, 10);

export function addDays(date: string, days: number): string {
  return fromUtc(toUtc(date) + days * DAY_MS);
}

/** Whole days from `from` to `to` (negative if `to` is earlier). */
export function daysBetween(from: string, to: string): number {
  return Math.round((toUtc(to) - toUtc(from)) / DAY_MS);
}

/** Today's date in UTC, or in the time zone of `now` if a date string is passed. */
export function today(now: Date = new Date()): string {
  return now.toISOString().slice(0, 10);
}

/** A full-term pregnancy: 40 weeks from the first day of the last menstrual period (Naegele). */
export const PREGNANCY_DAYS = 280;

export function dueDateFromLmp(lmp: string): string {
  return addDays(lmp, PREGNANCY_DAYS);
}

export interface GestationalAge {
  weeks: number;
  days: number;
  /** Total days since the LMP. */
  totalDays: number;
  trimester: 1 | 2 | 3;
}

/**
 * Gestational age on `on`, counted from the LMP. When the due date was moved (for example by
 * an early ultrasound or IVF dating), pass it and the age is counted back from it instead,
 * which is how clinicians re-date a pregnancy.
 */
export function gestationalAge(lmp: string, on: string, dueDate?: string): GestationalAge {
  const start = dueDate ? addDays(dueDate, -PREGNANCY_DAYS) : lmp;
  const totalDays = Math.max(0, daysBetween(start, on));
  const weeks = Math.floor(totalDays / 7);
  return {
    weeks,
    days: totalDays % 7,
    totalDays,
    // Trimesters: up to 13w6d, 14w0d–27w6d, 28w0d onward.
    trimester: weeks < 14 ? 1 : weeks < 28 ? 2 : 3,
  };
}
