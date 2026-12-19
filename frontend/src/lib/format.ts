import type { GestationalAge } from "@antenatogram/shared";

/*
 * Formatting for people. Calendar dates ("YYYY-MM-DD") are read as local dates, so a due date
 * never shifts a day in timezones west of UTC; instants use the browser's timezone.
 */

const locale = undefined; // the browser's

function localDate(isoDate: string) {
  const [y, m, d] = isoDate.split("-").map(Number);
  return new Date(y!, m! - 1, d!);
}

const fmt = {
  date: new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", year: "numeric" }),
  dateLong: new Intl.DateTimeFormat(locale, { weekday: "long", day: "numeric", month: "long" }),
  dayMonth: new Intl.DateTimeFormat(locale, { day: "numeric", month: "short" }),
  time: new Intl.DateTimeFormat(locale, { hour: "numeric", minute: "2-digit" }),
  weekday: new Intl.DateTimeFormat(locale, { weekday: "short", day: "numeric", month: "short" }),
};

/** 13 Mar 2027 */
export const formatDate = (isoDate: string) => fmt.date.format(localDate(isoDate));

/** 13 Mar 2027, for an instant. */
export const formatDay = (iso: string) => fmt.date.format(new Date(iso));

/** Tuesday, 13 March */
export const formatDayLong = (iso: string) => fmt.dateLong.format(new Date(iso));

/** 10:30 am */
export const formatTime = (iso: string) => fmt.time.format(new Date(iso));

/** Tue, 13 Mar · 10:30 am */
export const formatDateTime = (iso: string) =>
  `${fmt.weekday.format(new Date(iso))} · ${fmt.time.format(new Date(iso))}`;

/** 13 Mar */
export const formatDayMonth = (iso: string) => fmt.dayMonth.format(new Date(iso));

/** Week 28 + 3 days */
export function formatWeeks(ga: Pick<GestationalAge, "weeks" | "days">) {
  return ga.days
    ? `Week ${ga.weeks} + ${ga.days} ${ga.days === 1 ? "day" : "days"}`
    : `Week ${ga.weeks}`;
}

/** 28w 3d, for tight spaces. */
export const formatWeeksShort = (ga: Pick<GestationalAge, "weeks" | "days">) =>
  `${ga.weeks}w ${ga.days}d`;

const ordinals = ["", "First", "Second", "Third"] as const;
export const trimesterName = (t: number) => `${ordinals[t] ?? ""} trimester`;

/** Today, Tomorrow, In 5 days, 3 days ago */
export function relativeDays(iso: string, now = new Date()) {
  const start = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.round((start(new Date(iso)) - start(now)) / 86_400_000);
  if (days === 0) return "Today";
  if (days === 1) return "Tomorrow";
  if (days === -1) return "Yesterday";
  return days > 0 ? `In ${days} days` : `${-days} days ago`;
}

/** 1.4 MB */
export function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** Age in whole years from a date of birth. */
export function ageFrom(dateOfBirth: string, now = new Date()) {
  const dob = localDate(dateOfBirth);
  let age = now.getFullYear() - dob.getFullYear();
  if (now < new Date(now.getFullYear(), dob.getMonth(), dob.getDate())) age--;
  return age;
}

// --- Form values -------------------------------------------------------------------------------

/** An instant as the value of a datetime-local input, in local time: 2026-05-01T09:30 */
export function toLocalInput(iso: string | Date = new Date()) {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** A datetime-local value back to an ISO instant; empty or invalid input gives "". */
export function fromLocalInput(value: string) {
  const d = new Date(value);
  return value && !Number.isNaN(d.getTime()) ? d.toISOString() : "";
}

/** Today as YYYY-MM-DD, in local time (for date inputs' max). */
export function localToday() {
  return toLocalInput().slice(0, 10);
}

/** "" → null, "12.5" → 12.5, "abc" → NaN (so the schema reports it). */
export function numberOrNull(value: unknown) {
  if (value === "" || value === null || value === undefined) return null;
  return typeof value === "number" ? value : Number(value);
}
