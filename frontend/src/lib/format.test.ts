import { describe, expect, it } from "vitest";
import {
  ageFrom,
  formatBytes,
  formatWeeks,
  fromLocalInput,
  numberOrNull,
  relativeDays,
  toLocalInput,
} from "./format.ts";

describe("format", () => {
  it("writes the week of pregnancy", () => {
    expect(formatWeeks({ weeks: 28, days: 3 })).toBe("Week 28 + 3 days");
    expect(formatWeeks({ weeks: 12, days: 1 })).toBe("Week 12 + 1 day");
    expect(formatWeeks({ weeks: 12, days: 0 })).toBe("Week 12");
  });

  it("describes days from now", () => {
    const now = new Date(2026, 11, 19, 15, 0);
    expect(relativeDays(new Date(2026, 11, 19, 9, 0).toISOString(), now)).toBe("Today");
    expect(relativeDays(new Date(2026, 11, 20, 23, 0).toISOString(), now)).toBe("Tomorrow");
    expect(relativeDays(new Date(2026, 11, 25).toISOString(), now)).toBe("In 6 days");
    expect(relativeDays(new Date(2026, 11, 16).toISOString(), now)).toBe("3 days ago");
  });

  it("works out age from a date of birth", () => {
    expect(ageFrom("1994-12-20", new Date(2026, 11, 19))).toBe(31);
    expect(ageFrom("1994-12-19", new Date(2026, 11, 19))).toBe(32);
  });

  it("round-trips a local date and time", () => {
    const local = "2026-05-01T09:30";
    expect(toLocalInput(fromLocalInput(local))).toBe(local);
    expect(fromLocalInput("")).toBe("");
  });

  it("reads optional numbers from inputs", () => {
    expect(numberOrNull("")).toBeNull();
    expect(numberOrNull("12.5")).toBe(12.5);
    expect(numberOrNull("abc")).toBeNaN();
  });

  it("sizes files for people", () => {
    expect(formatBytes(900)).toBe("900 B");
    expect(formatBytes(120_000)).toBe("117 KB");
    expect(formatBytes(3 * 1024 * 1024)).toBe("3.0 MB");
  });
});
