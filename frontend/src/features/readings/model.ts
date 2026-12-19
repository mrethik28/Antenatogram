import {
  MEASUREMENTS,
  type Measurement,
  type MeasurementType,
  type Pregnancy,
} from "@antenatogram/shared";

export const MOTHER_TYPES = [
  "weight",
  "bloodpressure",
  "bloodsugar",
  "temperature",
] as const satisfies MeasurementType[];
export const SCAN_TYPES = ["hc", "ac", "fl", "bpd"] as const satisfies MeasurementType[];
export const ALL_TYPES: MeasurementType[] = [...MOTHER_TYPES, ...SCAN_TYPES];

/** Short tab labels; the full name comes from MEASUREMENTS. */
export const SHORT_LABEL: Record<MeasurementType, string> = {
  weight: "Weight",
  bloodpressure: "Blood pressure",
  bloodsugar: "Blood sugar",
  temperature: "Temperature",
  hc: "Head (HC)",
  ac: "Abdomen (AC)",
  fl: "Femur (FL)",
  bpd: "BPD",
};

export const isMeasurementType = (v: string | null): v is MeasurementType =>
  v !== null && (ALL_TYPES as string[]).includes(v);

/** The week of pregnancy a reading was taken in, as a decimal (28.4 = week 28 + 3 days). */
export function weekOf(measuredAt: string, pregnancy: Pick<Pregnancy, "lmp">) {
  const [y, m, d] = pregnancy.lmp.split("-").map(Number);
  const lmp = Date.UTC(y!, m! - 1, d!);
  return Math.round(((Date.parse(measuredAt) - lmp) / 86_400_000 / 7) * 10) / 10;
}

/** "122/70 mmHg", "65.4 kg" */
export function formatReading(m: Pick<Measurement, "type" | "value" | "value2">) {
  const unit = MEASUREMENTS[m.type].unit;
  const value = m.value2 === null ? `${m.value}` : `${m.value}/${m.value2}`;
  return unit === "°C" ? `${value} °C` : `${value} ${unit}`;
}

/**
 * A y-axis with clean, evenly spaced ticks (58–149 becomes 50, 75, 100, 125, 150): a step of
 * 1, 2, 2.5 or 5 times a power of ten, with both ends on a step.
 */
export function niceAxis(min: number, max: number, target = 5) {
  if (min === max) [min, max] = [min - 1, max + 1];
  const rough = (max - min) / (target - 1);
  const magnitude = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * magnitude).find((s) => s >= rough)!;
  const lo = Math.floor(min / step) * step;
  const hi = Math.ceil(max / step) * step;
  const ticks: number[] = [];
  for (let t = lo; t <= hi + step / 2; t += step) ticks.push(Math.round(t * 1000) / 1000);
  return { domain: [ticks[0]!, ticks.at(-1)!] as [number, number], ticks };
}

/** Week ticks every 2 or 4 weeks, on even weeks, inside [min, max]. */
export function weekTicks(min: number, max: number) {
  const step = max - min > 14 ? 4 : 2;
  const ticks: number[] = [];
  for (let w = Math.ceil(min / step) * step; w <= max; w += step) ticks.push(w);
  return ticks;
}
