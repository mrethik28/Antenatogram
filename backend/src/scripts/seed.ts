// `npm run db:seed`: replace everything in the database with demo data.
// Every name, reading and report here is made up.
import { addDays, type MeasurementType } from "@antenatogram/shared";
import { sql } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import { parseEnv } from "../config/env.ts";
import { createDb, createPool, type Db } from "../db/client.ts";
import {
  appointments,
  careLinks,
  doctorProfiles,
  documents,
  historyItems,
  measurements,
  patientProfiles,
  pregnancies,
  users,
} from "../db/schema.ts";
import { newId } from "../lib/crypto.ts";
import { hashPassword } from "../lib/password.ts";
import { createDiskStorage } from "../lib/storage.ts";

export const DEMO_PASSWORD = "antenatogram-demo";

const env = parseEnv(process.env);
if (env.NODE_ENV === "production") {
  console.error("Refusing to seed a production database.");
  process.exit(1);
}

const DAY = 86_400_000;
const todayUtc = new Date(new Date().toISOString().slice(0, 10) + "T00:00:00Z");
/** The LMP that makes today the given week of pregnancy. */
const lmpForWeek = (week: number) => addDays(todayUtc.toISOString().slice(0, 10), -week * 7);
/** A moment on a day of the pregnancy, at a given local-ish hour (stored as UTC). */
const atPregnancyDay = (lmp: string, day: number, hourUtc: number) =>
  new Date(Date.parse(`${lmp}T00:00:00Z`) + day * DAY + hourUtc * 3600_000);

/** Small, repeatable noise, so readings look real but every seed is identical. */
function noise(seed: number) {
  let s = seed;
  return (spread: number) => {
    s = (s * 1103515245 + 12345) % 2 ** 31;
    return ((s / 2 ** 31) * 2 - 1) * spread;
  };
}
const round = (n: number, places = 1) => Math.round(n * 10 ** places) / 10 ** places;

/** Approximate median foetal biometry in mm by week (after Hadlock), for demo scans. */
const BIOMETRY: Record<number, Record<"bpd" | "hc" | "ac" | "fl", number>> = {
  12: { bpd: 21, hc: 73, ac: 61, fl: 8 },
  16: { bpd: 35, hc: 124, ac: 106, fl: 21 },
  20: { bpd: 47, hc: 175, ac: 150, fl: 33 },
  24: { bpd: 59, hc: 222, ac: 195, fl: 43 },
  28: { bpd: 71, hc: 263, ac: 237, fl: 53 },
};

type Reading = {
  type: MeasurementType;
  value: number;
  value2?: number;
  at: Date;
  by: string;
  note?: string;
};

/** A pregnancy's readings from week 6 to today. */
function readingsFor(opts: {
  lmp: string;
  week: number;
  patientId: string;
  doctorId: string;
  startKg: number;
  seed: number;
}) {
  const n = noise(opts.seed);
  const out: Reading[] = [];
  const lastDay = opts.week * 7;
  for (let day = 6 * 7; day <= lastDay; day += 7) {
    const week = day / 7;
    // Little gain in the first trimester, then about 0.45 kg a week.
    const gain = week <= 13 ? (week - 6) * 0.1 : 0.7 + (week - 13) * 0.45;
    out.push({
      type: "weight",
      value: round(opts.startKg + gain + n(0.3)),
      at: atPregnancyDay(opts.lmp, day, 2),
      by: opts.patientId,
    });
    out.push({
      type: "bloodsugar",
      value: Math.round(84 + n(8)),
      at: atPregnancyDay(opts.lmp, day, 2),
      by: opts.patientId,
      note: "Fasting",
    });
    out.push({
      type: "bloodpressure",
      value: Math.round(112 + week * 0.2 + n(6)),
      value2: Math.round(72 + n(5)),
      at: atPregnancyDay(opts.lmp, day + 3, 13),
      by: opts.patientId,
    });
    if (week % 3 === 0) {
      out.push({
        type: "temperature",
        value: round(36.7 + n(0.3)),
        at: atPregnancyDay(opts.lmp, day + 1, 14),
        by: opts.patientId,
      });
    }
  }
  for (const [weekText, values] of Object.entries(BIOMETRY)) {
    const week = Number(weekText);
    if (week > opts.week || week === 16) continue;
    for (const [type, median] of Object.entries(values)) {
      out.push({
        type: type as MeasurementType,
        value: round(median * (1 + n(0.03))),
        at: atPregnancyDay(opts.lmp, week * 7 + 2, 5),
        by: opts.doctorId,
        note: "Ultrasound",
      });
    }
  }
  return out;
}

/** A one-page PDF with lines of text: enough to open in any viewer. */
function simplePdf(lines: string[]): Buffer {
  const esc = (s: string) => s.replace(/[\\()]/g, (c) => `\\${c}`);
  const text = lines
    .map((line, i) => `BT /F1 ${i === 0 ? 16 : 11} Tf 56 ${770 - i * 22} Td (${esc(line)}) Tj ET`)
    .join("\n");
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    `<< /Length ${Buffer.byteLength(text)} >>\nstream\n${text}\nendstream`,
  ];
  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [];
  objects.forEach((body, i) => {
    offsets.push(Buffer.byteLength(pdf));
    pdf += `${i + 1} 0 obj\n${body}\nendobj\n`;
  });
  const xref = Buffer.byteLength(pdf);
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  pdf += offsets.map((o) => `${String(o).padStart(10, "0")} 00000 n \n`).join("");
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(pdf, "latin1");
}

async function clear(db: Db, storage: Awaited<ReturnType<typeof createDiskStorage>>) {
  const stored = await db.select({ key: documents.storageKey }).from(documents);
  for (const { key } of stored) await storage.remove(key);
  const [tables] = (await db.execute(
    sql`SELECT table_name AS name FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name <> '__drizzle_migrations'`,
  )) as unknown as [{ name: string }[]];
  await db.execute(sql`SET FOREIGN_KEY_CHECKS = 0`);
  for (const { name } of tables) await db.execute(sql.raw(`TRUNCATE TABLE \`${name}\``));
  await db.execute(sql`SET FOREIGN_KEY_CHECKS = 1`);
}

const pool = createPool(env);
const db = createDb(pool);
const storage = await createDiskStorage(env.UPLOAD_DIR);

try {
  await clear(db, storage);
  const passwordHash = await hashPassword(DEMO_PASSWORD);
  const verified = new Date();
  const person = (email: string, fullName: string, role: "patient" | "doctor") => ({
    id: newId(),
    email,
    fullName,
    role,
    passwordHash,
    emailVerifiedAt: verified,
  });

  const doctor = person("doctor@example.com", "Dr. Meera Iyer", "doctor");
  const priya = person("priya@example.com", "Priya Sharma", "patient");
  const ananya = person("ananya@example.com", "Ananya Gupta", "patient");
  const kavya = person("kavya@example.com", "Kavya Nair", "patient");
  await db.insert(users).values([doctor, priya, ananya, kavya]);

  await db.insert(doctorProfiles).values({
    userId: doctor.id,
    specialty: "Obstetrics & Gynaecology",
    clinicName: "Sunrise Women's Clinic",
    registrationNumber: "MMC-2011-04821",
    phone: "+91 20 4000 1234",
    city: "Pune",
    state: "Maharashtra",
  });
  await db.insert(patientProfiles).values([
    {
      userId: priya.id,
      dateOfBirth: "1995-03-14",
      bloodGroup: "B+",
      heightCm: 162,
      phone: "+91 98200 11111",
      city: "Pune",
      state: "Maharashtra",
      emergencyContactName: "Rahul Sharma (husband)",
      emergencyContactPhone: "+91 98200 22222",
      lifestyleNotes: "Vegetarian. Walks 30 minutes most days. Doesn't smoke or drink.",
    },
    {
      userId: ananya.id,
      dateOfBirth: "1992-11-02",
      bloodGroup: "O+",
      heightCm: 158,
      city: "Pune",
      state: "Maharashtra",
    },
    { userId: kavya.id, dateOfBirth: "1998-07-21", city: "Mumbai", state: "Maharashtra" },
  ]);
  await db.insert(careLinks).values([
    {
      id: newId(),
      patientId: priya.id,
      doctorId: doctor.id,
      linkedAt: new Date(Date.now() - 150 * DAY),
    },
    {
      id: newId(),
      patientId: ananya.id,
      doctorId: doctor.id,
      linkedAt: new Date(Date.now() - 30 * DAY),
    },
  ]);

  // Priya: 28 weeks, first pregnancy, everything normal so far.
  const priyaLmp = lmpForWeek(28);
  const priyaPregnancy = newId();
  // Ananya: 11 weeks, second pregnancy, IVF.
  const ananyaLmp = lmpForWeek(11);
  const ananyaPregnancy = newId();
  await db.insert(pregnancies).values([
    {
      id: priyaPregnancy,
      patientId: priya.id,
      lmp: priyaLmp,
      conception: "natural",
      gttMgDl: 118,
      hba1c: 5.1,
    },
    { id: ananyaPregnancy, patientId: ananya.id, lmp: ananyaLmp, conception: "ivf" },
  ]);

  const toRows = (pregnancyId: string, readings: Reading[]) =>
    readings.map((r) => ({
      id: newId(),
      pregnancyId,
      type: r.type,
      value: r.value,
      value2: r.value2 ?? null,
      measuredAt: r.at,
      note: r.note ?? null,
      recordedBy: r.by,
    }));
  const priyaReadings = toRows(
    priyaPregnancy,
    readingsFor({
      lmp: priyaLmp,
      week: 28,
      patientId: priya.id,
      doctorId: doctor.id,
      startKg: 58,
      seed: 7,
    }),
  );
  const ananyaReadings = toRows(
    ananyaPregnancy,
    readingsFor({
      lmp: ananyaLmp,
      week: 11,
      patientId: ananya.id,
      doctorId: doctor.id,
      startKg: 64,
      seed: 11,
    }),
  );
  await db.insert(measurements).values([...priyaReadings, ...ananyaReadings]);

  const visit = (
    patientId: string,
    lmp: string,
    week: number,
    reason: string,
    summary?: string,
  ) => {
    const at = atPregnancyDay(lmp, week * 7 + 2, 5);
    return {
      id: newId(),
      patientId,
      doctorId: doctor.id,
      scheduledAt: at,
      durationMinutes: 30,
      location: "Sunrise Women's Clinic, Room 2",
      reason,
      status: (summary ? "completed" : "scheduled") as "completed" | "scheduled",
      summary: summary ?? null,
    };
  };
  await db.insert(appointments).values([
    visit(
      priya.id,
      priyaLmp,
      8,
      "Booking visit",
      "Confirmed pregnancy. Started folic acid. Booking bloods ordered.",
    ),
    visit(
      priya.id,
      priyaLmp,
      12,
      "Dating scan",
      "Dating scan matches LMP. NT normal. Combined screening low risk.",
    ),
    visit(
      priya.id,
      priyaLmp,
      20,
      "Anomaly scan",
      "Anomaly scan normal. Placenta posterior, clear of the cervix.",
    ),
    visit(
      priya.id,
      priyaLmp,
      24,
      "Routine check",
      "BP and weight on track. Glucose tolerance test booked.",
    ),
    visit(
      priya.id,
      priyaLmp,
      28,
      "Growth scan and GTT results",
      "GTT normal (118 mg/dL at 2 h). Growth on the 50th centile. Anti-D not needed (B+).",
    ),
    {
      ...visit(priya.id, priyaLmp, 32, "Routine check"),
      scheduledAt: new Date(todayUtc.getTime() + 3 * DAY + 5 * 3600_000),
    },
    {
      ...visit(priya.id, priyaLmp, 34, "Growth scan"),
      scheduledAt: new Date(todayUtc.getTime() + 17 * DAY + 6 * 3600_000),
    },
    visit(
      ananya.id,
      ananyaLmp,
      7,
      "Viability scan",
      "Single live intrauterine pregnancy, heartbeat seen.",
    ),
    {
      ...visit(ananya.id, ananyaLmp, 12, "Dating scan and NT"),
      scheduledAt: new Date(todayUtc.getTime() + 6 * DAY + 4 * 3600_000),
    },
  ]);

  await db.insert(historyItems).values([
    {
      id: newId(),
      patientId: priya.id,
      category: "allergy",
      title: "Penicillin",
      details: "Rash as a child.",
    },
    {
      id: newId(),
      patientId: priya.id,
      category: "medication",
      title: "Folic acid 5 mg",
      details: "Once a day since week 6.",
    },
    {
      id: newId(),
      patientId: priya.id,
      category: "medication",
      title: "Iron and calcium",
      details: "From week 14.",
    },
    {
      id: newId(),
      patientId: priya.id,
      category: "surgery",
      title: "Appendectomy",
      occurredOn: "2012-08-20",
    },
    {
      id: newId(),
      patientId: ananya.id,
      category: "previous_pregnancy",
      title: "Caesarean delivery, 38 weeks",
      details: "Healthy boy, 3.2 kg.",
      occurredOn: "2021-04-11",
    },
    {
      id: newId(),
      patientId: ananya.id,
      category: "illness",
      title: "Hypothyroidism",
      details: "On thyroxine 50 mcg.",
    },
    { id: newId(), patientId: ananya.id, category: "medication", title: "Thyroxine 50 mcg" },
  ]);

  const report = async (
    patientId: string,
    uploadedBy: string,
    kind: "scan" | "report",
    title: string,
    fileName: string,
    lines: string[],
  ) => {
    const file = simplePdf(lines);
    const storageKey = randomUUID();
    await storage.save(storageKey, file);
    await db.insert(documents).values({
      id: newId(),
      patientId,
      uploadedBy,
      kind,
      title,
      fileName,
      mimeType: "application/pdf",
      sizeBytes: file.length,
      storageKey,
    });
  };
  await report(priya.id, doctor.id, "scan", "Anomaly scan (20 weeks)", "anomaly-scan-20w.pdf", [
    "Anomaly scan report - DEMO DATA",
    "Patient: Priya Sharma        Gestation: 20 weeks",
    "Single live foetus. Biometry consistent with dates.",
    "BPD 47 mm   HC 175 mm   AC 150 mm   FL 33 mm",
    "Anatomy survey normal. Placenta posterior, clear of the os.",
    "Amniotic fluid normal.",
    "This is made-up sample data for the Antenatogram demo.",
  ]);
  await report(priya.id, priya.id, "report", "Glucose tolerance test", "gtt-results.pdf", [
    "75 g oral glucose tolerance test - DEMO DATA",
    "Fasting: 82 mg/dL    1 hour: 141 mg/dL    2 hours: 118 mg/dL",
    "Result: normal.",
    "This is made-up sample data for the Antenatogram demo.",
  ]);

  console.log(
    `Seeded ${priyaReadings.length + ananyaReadings.length} readings for 3 patients and 1 doctor.\n`,
  );
  console.log(`Every demo account's password is: ${DEMO_PASSWORD}\n`);
  console.table([
    { email: doctor.email, role: "doctor", notes: "Linked to Priya and Ananya" },
    { email: priya.email, role: "patient", notes: "28 weeks, full history" },
    { email: ananya.email, role: "patient", notes: "11 weeks, IVF, second pregnancy" },
    { email: kavya.email, role: "patient", notes: "No records yet; try linking her to the doctor" },
  ]);
} finally {
  await pool.end();
}
