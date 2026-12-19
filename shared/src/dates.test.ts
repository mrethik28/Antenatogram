import { describe, expect, it } from "vitest";
import { addDays, daysBetween, dueDateFromLmp, gestationalAge, isIsoDate } from "./dates.ts";

describe("dates", () => {
  it("validate real calendar dates only", () => {
    expect(isIsoDate("2026-02-28")).toBe(true);
    expect(isIsoDate("2028-02-29")).toBe(true);
    expect(isIsoDate("2026-02-29")).toBe(false);
    expect(isIsoDate("2026-13-01")).toBe(false);
    expect(isIsoDate("26-01-01")).toBe(false);
  });

  it("add days across month and year ends", () => {
    expect(addDays("2026-12-25", 10)).toBe("2027-01-04");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
    expect(daysBetween("2026-01-01", "2026-12-31")).toBe(364);
  });

  it("put the due date 280 days after the LMP", () => {
    expect(dueDateFromLmp("2026-01-01")).toBe("2026-10-08");
  });

  it("count gestational age in weeks and days", () => {
    expect(gestationalAge("2026-01-01", "2026-01-01")).toMatchObject({
      weeks: 0,
      days: 0,
      trimester: 1,
    });
    expect(gestationalAge("2026-01-01", "2026-04-08")).toMatchObject({
      weeks: 13,
      days: 6,
      trimester: 1,
    });
    expect(gestationalAge("2026-01-01", "2026-04-09")).toMatchObject({
      weeks: 14,
      days: 0,
      trimester: 2,
    });
    expect(gestationalAge("2026-01-01", "2026-07-16")).toMatchObject({
      weeks: 28,
      days: 0,
      trimester: 3,
    });
  });

  it("count back from a corrected due date", () => {
    // Dated 7 days later than the LMP suggests: the pregnancy is a week younger.
    const age = gestationalAge("2026-01-01", "2026-04-09", "2026-10-15");
    expect(age).toMatchObject({ weeks: 13, days: 0 });
  });

  it("never goes negative", () => {
    expect(gestationalAge("2026-01-10", "2026-01-01").totalDays).toBe(0);
  });
});
