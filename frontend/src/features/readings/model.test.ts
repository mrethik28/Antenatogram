import { describe, expect, it } from "vitest";
import { formatReading, niceAxis, weekOf, weekTicks } from "./model.ts";

describe("niceAxis", () => {
  it("rounds to clean ticks around the data", () => {
    expect(niceAxis(58, 149).ticks).toEqual([50, 75, 100, 125, 150]);
    expect(niceAxis(36.4, 38).ticks).toEqual([36, 36.5, 37, 37.5, 38]);
    expect(niceAxis(62.1, 66.4).ticks).toEqual([62, 64, 66, 68]);
  });

  it("copes with a single value", () => {
    const { ticks } = niceAxis(70, 70);
    expect(ticks[0]).toBeLessThan(70);
    expect(ticks.at(-1)).toBeGreaterThan(70);
  });
});

describe("weekOf", () => {
  it("gives the week of pregnancy as a decimal", () => {
    expect(weekOf("2026-03-01T10:00:00Z", { lmp: "2026-01-04" })).toBe(8.1);
    expect(weekOf("2026-01-04T00:00:00Z", { lmp: "2026-01-04" })).toBe(0);
  });
});

describe("formatReading", () => {
  it("formats each kind of reading with its unit", () => {
    expect(formatReading({ type: "bloodpressure", value: 118, value2: 76 })).toBe("118/76 mmHg");
    expect(formatReading({ type: "temperature", value: 36.8, value2: null })).toBe("36.8 °C");
    expect(formatReading({ type: "weight", value: 64.2, value2: null })).toBe("64.2 kg");
  });
});

describe("weekTicks", () => {
  it("marks every 4 weeks over a long span and every 2 over a short one", () => {
    expect(weekTicks(5, 29)).toEqual([8, 12, 16, 20, 24, 28]);
    expect(weekTicks(5, 13)).toEqual([6, 8, 10, 12]);
  });
});
