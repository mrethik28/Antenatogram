import type { Appointment } from "@antenatogram/shared";

/** How a visit reads to people: a scheduled visit in the past is waiting for its notes. */
export function visitStatus(a: Appointment, now = Date.now()) {
  if (a.status === "cancelled") return { label: "Cancelled", tone: "neutral" as const };
  if (a.status === "completed") return { label: "Completed", tone: "success" as const };
  return Date.parse(a.scheduledAt) >= now
    ? { label: "Upcoming", tone: "brand" as const }
    : { label: "Awaiting notes", tone: "warning" as const };
}

/** Split visits into upcoming (soonest first) and past (latest first). */
export function splitVisits(visits: Appointment[], now = Date.now()) {
  const upcoming = visits
    .filter((v) => v.status === "scheduled" && Date.parse(v.scheduledAt) >= now)
    .sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt));
  const past = visits
    .filter((v) => !upcoming.includes(v))
    .sort((a, b) => b.scheduledAt.localeCompare(a.scheduledAt));
  return { upcoming, past };
}
