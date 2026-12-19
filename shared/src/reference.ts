import type { MeasurementType } from "./constants.ts";

/*
 * General reference values shown alongside readings, so a chart has context. They are broad
 * guides for orientation, not clinical thresholds for any one person, and the app says so
 * wherever it shows them.
 */

export type FoetalMeasure = "bpd" | "hc" | "ac" | "fl";

/** Approximate median foetal biometry in mm by week of pregnancy (after Hadlock). */
export const FOETAL_MEDIANS: Record<number, Record<FoetalMeasure, number>> = {
  12: { bpd: 21, hc: 73, ac: 61, fl: 8 },
  16: { bpd: 35, hc: 124, ac: 106, fl: 21 },
  20: { bpd: 47, hc: 175, ac: 150, fl: 33 },
  24: { bpd: 59, hc: 222, ac: 195, fl: 43 },
  28: { bpd: 71, hc: 263, ac: 237, fl: 53 },
  32: { bpd: 81, hc: 296, ac: 276, fl: 61 },
  36: { bpd: 88, hc: 320, ac: 311, fl: 69 },
  40: { bpd: 94, hc: 335, ac: 343, fl: 74 },
};

/** The median for a week, interpolated between the table's rows; null outside weeks 12–40. */
export function foetalMedian(type: FoetalMeasure, week: number): number | null {
  const weeks = Object.keys(FOETAL_MEDIANS).map(Number);
  const first = weeks[0]!;
  const last = weeks.at(-1)!;
  if (week < first || week > last) return null;
  const lower = Math.max(...weeks.filter((w) => w <= week));
  const upper = Math.min(...weeks.filter((w) => w >= week));
  const a = FOETAL_MEDIANS[lower]![type];
  if (upper === lower) return a;
  const b = FOETAL_MEDIANS[upper]![type];
  return a + ((b - a) * (week - lower)) / (upper - lower);
}

export interface ReferenceGuide {
  /** A shaded band of typical values. */
  band?: { from: number; to: number; label: string };
  /** Dashed lines at notable values. */
  lines?: { value: number; label: string }[];
  /** One plain sentence on how to read the chart. */
  note: string;
}

export const REFERENCE: Record<MeasurementType, ReferenceGuide> = {
  weight: {
    note: "Healthy weight gain depends on your weight before pregnancy. Your doctor can tell you what to aim for.",
  },
  bloodpressure: {
    lines: [
      { value: 140, label: "140 systolic" },
      { value: 90, label: "90 diastolic" },
    ],
    note: "Readings at or above 140/90 are worth telling your doctor about.",
  },
  bloodsugar: {
    band: { from: 70, to: 140, label: "Common target range" },
    note: "Common targets are under 95 mg/dL fasting and under 140 an hour after meals.",
  },
  temperature: {
    band: { from: 36.1, to: 37.5, label: "Typical range" },
    lines: [{ value: 38, label: "Fever (38 °C)" }],
    note: "A temperature of 38 °C or more is a fever.",
  },
  hc: { note: "The dashed line is the typical size for the week." },
  ac: { note: "The dashed line is the typical size for the week." },
  fl: { note: "The dashed line is the typical size for the week." },
  bpd: { note: "The dashed line is the typical size for the week." },
};
