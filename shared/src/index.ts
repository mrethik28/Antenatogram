/** Account roles. A user picks one at sign-up. */
export const ROLES = ["patient", "doctor"] as const;
export type Role = (typeof ROLES)[number];

/**
 * Kinds of measurement recorded during a pregnancy.
 * Self-monitoring: weight, blood sugar, temperature, blood pressure.
 * Foetal biometry (ultrasound): head circumference (hc), abdominal circumference (ac),
 * femur length (fl), biparietal diameter (bpd).
 */
export const MEASUREMENT_TYPES = [
  "weight",
  "bloodsugar",
  "temperature",
  "bloodpressure",
  "hc",
  "ac",
  "fl",
  "bpd",
] as const;
export type MeasurementType = (typeof MEASUREMENT_TYPES)[number];
