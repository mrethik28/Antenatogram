import { eq } from "drizzle-orm";
import { existsSync } from "node:fs";
import path from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import { makeApp, uploadDir, useTestDb, type TestApp } from "../../test/helpers.ts";
import { actor, as, files, link, lmpForWeek, time, url, type Actor } from "../../test/world.ts";
import { newId } from "../lib/crypto.ts";
import { documents, measurements } from "../db/schema.ts";

const db = useTestDb();
let t: TestApp;
let patient: Actor;
let doctor: Actor;
beforeEach(async () => {
  t = await makeApp(db());
  patient = await actor(t, "patient", "Priya Sharma");
  doctor = await actor(t, "doctor", "Dr. Meera Iyer");
  await link(t, patient, doctor);
});

const startPregnancy = async (week = 20, extra: object = {}) =>
  (
    await as(t, patient)
      .post(url.pregnancies(patient.id), { lmp: lmpForWeek(week), ...extra })
      .expect(201)
  ).body;

describe("profiles", () => {
  it("start empty and save only the fields sent", async () => {
    const empty = await as(t, patient).get("/api/v1/me/profile").expect(200);
    expect(empty.body).toMatchObject({
      role: "patient",
      fullName: "Priya Sharma",
      profile: { bloodGroup: null },
    });

    await as(t, patient)
      .patch("/api/v1/me/profile", { bloodGroup: "B+", heightCm: 162 })
      .expect(200);
    const res = await as(t, patient)
      .patch("/api/v1/me/profile", { city: "Pune", fullName: "Priya S." })
      .expect(200);
    expect(res.body).toMatchObject({
      fullName: "Priya S.",
      profile: { bloodGroup: "B+", heightCm: 162, city: "Pune", phone: null },
    });
  });

  it("clear a field when sent an empty string", async () => {
    await as(t, patient).patch("/api/v1/me/profile", { city: "Pune" }).expect(200);
    const res = await as(t, patient).patch("/api/v1/me/profile", { city: "" }).expect(200);
    expect(res.body.profile.city).toBeNull();
  });

  it("have role-specific fields", async () => {
    const res = await as(t, doctor)
      .patch("/api/v1/me/profile", { specialty: "Obstetrics", clinicName: "Sunrise Clinic" })
      .expect(200);
    expect(res.body).toMatchObject({ role: "doctor", profile: { specialty: "Obstetrics" } });
    // A patient-only field is ignored for a doctor rather than stored.
    await as(t, doctor).patch("/api/v1/me/profile", { bloodGroup: "O+" }).expect(200);
    expect((await as(t, doctor).get("/api/v1/me/profile")).body.profile).not.toHaveProperty(
      "bloodGroup",
    );
  });

  it("validate input", async () => {
    const res = await as(t, patient)
      .patch("/api/v1/me/profile", {
        heightCm: 20,
        bloodGroup: "Z",
        phone: "call me",
        dateOfBirth: "2999-01-01",
      })
      .expect(400);
    expect(Object.keys(res.body.error.fields).sort()).toEqual([
      "bloodGroup",
      "dateOfBirth",
      "heightCm",
      "phone",
    ]);
  });
});

describe("pregnancies", () => {
  it("work out the due date and gestational age", async () => {
    const p = await startPregnancy(20);
    expect(p).toMatchObject({
      status: "active",
      dueDateRevised: false,
      gestationalAge: { weeks: 20, days: 0, trimester: 2 },
    });
    expect(Date.parse(p.dueDate) - Date.parse(p.lmp)).toBe(280 * 86_400_000);
  });

  it("can have a revised due date", async () => {
    const lmp = lmpForWeek(12);
    const due = new Date(Date.parse(lmp) + 287 * 86_400_000).toISOString().slice(0, 10);
    const p = await startPregnancy(12, { dueDate: due });
    expect(p).toMatchObject({ dueDate: due, dueDateRevised: true, gestationalAge: { weeks: 11 } });
  });

  it("allow one active pregnancy at a time", async () => {
    const p = await startPregnancy(30);
    const dup = await as(t, patient)
      .post(url.pregnancies(patient.id), { lmp: lmpForWeek(2) })
      .expect(409);
    expect(dup.body.error.code).toBe("CONFLICT");

    // Ending it needs a date.
    await as(t, patient).patch(url.pregnancy(p.id), { status: "delivered" }).expect(400);
    const ended = await as(t, patient)
      .patch(url.pregnancy(p.id), {
        status: "delivered",
        endedOn: lmpForWeek(0),
        outcomeNotes: "Healthy girl, 3.1 kg",
      })
      .expect(200);
    expect(ended.body).toMatchObject({ status: "delivered", gestationalAge: { weeks: 30 } });

    const next = await startPregnancy(2);
    // Reopening the old one would make two active pregnancies.
    await as(t, patient).patch(url.pregnancy(p.id), { status: "active" }).expect(409);
    expect(
      (await as(t, patient).get(url.pregnancies(patient.id))).body.map((x: { id: string }) => x.id),
    ).toEqual([next.id, p.id]);
  });

  it("reject impossible dates", async () => {
    const future = new Date(Date.now() + 5 * 86_400_000).toISOString().slice(0, 10);
    await as(t, patient).post(url.pregnancies(patient.id), { lmp: future }).expect(400);
    await as(t, patient)
      .post(url.pregnancies(patient.id), { lmp: lmpForWeek(50) })
      .expect(400);
    const res = await as(t, patient)
      .post(url.pregnancies(patient.id), { lmp: lmpForWeek(10), dueDate: lmpForWeek(0) })
      .expect(400);
    expect(res.body.error.fields).toHaveProperty("dueDate");
  });

  it("can be started by a linked doctor", async () => {
    await as(t, doctor)
      .post(url.pregnancies(patient.id), { lmp: lmpForWeek(8), conception: "ivf" })
      .expect(201);
  });
});

describe("measurements", () => {
  let pregnancyId: string;
  beforeEach(async () => {
    pregnancyId = (await startPregnancy(24)).id;
  });
  const add = (who: Actor, body: object) => as(t, who).post(url.measurements(pregnancyId), body);

  it("record who took each reading", async () => {
    const res = await add(patient, {
      type: "weight",
      value: 64.25,
      measuredAt: time.minutesAgo(10),
      note: "Morning",
    }).expect(201);
    expect(res.body).toMatchObject({
      type: "weight",
      value: 64.25,
      value2: null,
      note: "Morning",
      recordedBy: { id: patient.id, role: "patient" },
    });
  });

  it("need both numbers for blood pressure, diastolic lower", async () => {
    await add(patient, {
      type: "bloodpressure",
      value: 120,
      measuredAt: time.minutesAgo(1),
    }).expect(400);
    await add(patient, {
      type: "bloodpressure",
      value: 80,
      value2: 120,
      measuredAt: time.minutesAgo(1),
    }).expect(400);
    await add(patient, {
      type: "weight",
      value: 60,
      value2: 10,
      measuredAt: time.minutesAgo(1),
    }).expect(400);
    const ok = await add(patient, {
      type: "bloodpressure",
      value: 118,
      value2: 76,
      measuredAt: time.minutesAgo(1),
    }).expect(201);
    expect(ok.body).toMatchObject({ value: 118, value2: 76 });
  });

  it("reject implausible values, future times and too many decimals", async () => {
    const res = await add(patient, {
      type: "temperature",
      value: 50,
      measuredAt: time.minutesAgo(1),
    }).expect(400);
    expect(res.body.error.fields.value).toMatch(/between 34 and 43/);
    await add(patient, { type: "weight", value: 60, measuredAt: time.daysFromNow(1) }).expect(400);
    await add(patient, { type: "weight", value: 60.123, measuredAt: time.minutesAgo(1) }).expect(
      400,
    );
  });

  it("are range-checked by the database too", async () => {
    await expect(
      db().insert(measurements).values({
        id: newId(),
        pregnancyId,
        type: "weight",
        value: 900,
        measuredAt: new Date(),
      }),
    ).rejects.toThrow();
  });

  it("leave ultrasound measurements to doctors", async () => {
    const res = await add(patient, {
      type: "hc",
      value: 220,
      measuredAt: time.minutesAgo(1),
    }).expect(403);
    expect(res.body.error.code).toBe("FORBIDDEN");
    await add(doctor, { type: "hc", value: 220, measuredAt: time.minutesAgo(1) }).expect(201);
  });

  it("can be changed or deleted only by whoever recorded them", async () => {
    const mine = (await add(patient, { type: "weight", value: 64, measuredAt: time.minutesAgo(5) }))
      .body;
    const theirs = (
      await add(doctor, { type: "bloodsugar", value: 92, measuredAt: time.minutesAgo(5) })
    ).body;

    const changed = await as(t, patient)
      .patch(url.measurement(mine.id), { value: 64.5 })
      .expect(200);
    expect(changed.body.value).toBe(64.5);
    await as(t, patient).patch(url.measurement(theirs.id), { value: 95 }).expect(403);
    await as(t, patient).delete(url.measurement(theirs.id)).expect(403);
    await as(t, patient).delete(url.measurement(mine.id)).expect(204);
    const left = await as(t, patient).get(url.measurements(pregnancyId)).expect(200);
    expect(left.body.map((m: { id: string }) => m.id)).toEqual([theirs.id]);
  });

  it("are checked against their type when changed", async () => {
    const bp = (
      await add(patient, {
        type: "bloodpressure",
        value: 120,
        value2: 80,
        measuredAt: time.minutesAgo(5),
      })
    ).body;
    await as(t, patient).patch(url.measurement(bp.id), { value: 70 }).expect(400);
    await as(t, patient).patch(url.measurement(bp.id), { value2: null }).expect(400);
    await as(t, patient).patch(url.measurement(bp.id), {}).expect(200);
  });

  it("list oldest first, filtered by type", async () => {
    await add(patient, { type: "weight", value: 65, measuredAt: time.minutesAgo(10) });
    await add(patient, { type: "weight", value: 64, measuredAt: time.minutesAgo(60) });
    await add(patient, { type: "bloodsugar", value: 90, measuredAt: time.minutesAgo(30) });
    const res = await as(t, doctor)
      .get(`${url.measurements(pregnancyId)}?type=weight`)
      .expect(200);
    expect(res.body.map((m: { value: number }) => m.value)).toEqual([64, 65]);
    await as(t, doctor)
      .get(`${url.measurements(pregnancyId)}?type=height`)
      .expect(400);
  });

  it("show the latest of each type in the overview", async () => {
    await add(patient, { type: "weight", value: 64, measuredAt: time.minutesAgo(60) });
    await add(patient, { type: "weight", value: 65, measuredAt: time.minutesAgo(10) });
    await add(doctor, { type: "fl", value: 44, measuredAt: time.minutesAgo(5) });
    const res = await as(t, patient).get(url.overview(patient.id)).expect(200);
    expect(res.body.activePregnancy.id).toBe(pregnancyId);
    expect(res.body.latestMeasurements.weight.value).toBe(65);
    expect(res.body.latestMeasurements.fl.recordedBy.role).toBe("doctor");
    expect(res.body.latestMeasurements).not.toHaveProperty("bloodsugar");
  });
});

describe("appointments", () => {
  const book = (body: object = {}) =>
    as(t, doctor).post(url.patientAppointments(patient.id), {
      scheduledAt: time.daysFromNow(2),
      location: "Sunrise Clinic, Room 4",
      reason: "Anomaly scan",
      ...body,
    });

  it("are booked by doctors and seen by both sides", async () => {
    const appt = (await book().expect(201)).body;
    expect(appt).toMatchObject({
      status: "scheduled",
      durationMinutes: 30,
      patient: { id: patient.id, fullName: "Priya Sharma" },
      doctor: { id: doctor.id, fullName: "Dr. Meera Iyer" },
    });
    expect((await as(t, patient).get("/api/v1/appointments")).body).toHaveLength(1);
    expect((await as(t, doctor).get("/api/v1/appointments")).body).toHaveLength(1);
    expect((await as(t, patient).get(url.overview(patient.id))).body.nextAppointment.id).toBe(
      appt.id,
    );
  });

  it("can't be booked by patients", async () => {
    await as(t, patient)
      .post(url.patientAppointments(patient.id), { scheduledAt: time.daysFromNow(2) })
      .expect(403);
  });

  it("can be completed with a summary by the doctor", async () => {
    const appt = (await book().expect(201)).body;
    const res = await as(t, doctor)
      .patch(url.appointment(appt.id), {
        status: "completed",
        summary: "All normal. Next visit in 4 weeks.",
      })
      .expect(200);
    expect(res.body).toMatchObject({
      status: "completed",
      summary: "All normal. Next visit in 4 weeks.",
    });
  });

  it("can only be cancelled by the patient", async () => {
    const appt = (await book().expect(201)).body;
    await as(t, patient).patch(url.appointment(appt.id), { location: "My house" }).expect(403);
    await as(t, patient).patch(url.appointment(appt.id), { status: "completed" }).expect(403);
    await as(t, patient).patch(url.appointment(appt.id), { status: "cancelled" }).expect(200);
    await as(t, patient).patch(url.appointment(appt.id), { status: "cancelled" }).expect(403);
  });

  it("can't be changed by another doctor, even one linked to the patient", async () => {
    const appt = (await book().expect(201)).body;
    const colleague = await actor(t, "doctor", "Dr. Colleague");
    await link(t, patient, colleague);
    await as(t, colleague).patch(url.appointment(appt.id), { status: "cancelled" }).expect(404);
  });

  it("stop being editable by the doctor once unlinked", async () => {
    const appt = (await book().expect(201)).body;
    await as(t, patient).delete(`/api/v1/me/doctors/${doctor.id}`).expect(204);
    await as(t, doctor).patch(url.appointment(appt.id), { status: "completed" }).expect(404);
  });

  it("filter the schedule by time and status", async () => {
    await book({ scheduledAt: time.daysFromNow(1) });
    await book({ scheduledAt: time.daysFromNow(10) });
    const soon = await as(t, doctor)
      .get(`/api/v1/appointments?to=${encodeURIComponent(time.daysFromNow(5))}`)
      .expect(200);
    expect(soon.body).toHaveLength(1);
    const cancelled = await as(t, doctor).get("/api/v1/appointments?status=cancelled").expect(200);
    expect(cancelled.body).toEqual([]);
  });
});

describe("documents", () => {
  const upload = (
    who: Actor,
    file: Buffer,
    name: string,
    fields = { kind: "report", title: "Blood test" },
  ) => as(t, who).upload(url.documents(patient.id), file, name, fields);

  it("store PDFs and images, and serve them back", async () => {
    const res = await upload(patient, files.pdf, "blood-test.pdf").expect(201);
    expect(res.body).toMatchObject({
      kind: "report",
      title: "Blood test",
      fileName: "blood-test.pdf",
      mimeType: "application/pdf",
      sizeBytes: files.pdf.length,
      uploadedBy: { id: patient.id },
    });
    const file = await as(t, doctor)
      .get(`${url.document(res.body.id)}/file`)
      .buffer(true)
      .expect(200);
    expect(file.headers["content-type"]).toBe("application/pdf");
    expect(file.headers["content-disposition"]).toMatch(/^inline; filename="blood-test.pdf"/);
    expect(file.headers["x-content-type-options"]).toBe("nosniff");
    expect(Buffer.compare(file.body as Buffer, files.pdf)).toBe(0);

    const download = await as(t, patient).get(`${url.document(res.body.id)}/file?download=1`);
    expect(download.headers["content-disposition"]).toMatch(/^attachment;/);

    const png = await upload(patient, files.png, "scan.png", {
      kind: "scan",
      title: "Scan",
    }).expect(201);
    expect(png.body.mimeType).toBe("image/png");
  });

  it("judge a file by its contents, not its name", async () => {
    const res = await upload(patient, files.text, "report.pdf").expect(400);
    expect(res.body.error.fields).toEqual({ file: "Upload a PDF, JPEG or PNG file." });
    // A real PDF with a misleading name is still a PDF.
    const renamed = await upload(patient, files.pdf, "photo.jpg").expect(201);
    expect(renamed.body.mimeType).toBe("application/pdf");
  });

  it("reject files over 10 MB", async () => {
    const big = Buffer.concat([files.pdf, Buffer.alloc(10 * 1024 * 1024)]);
    const res = await upload(patient, big, "big.pdf").expect(413);
    expect(res.body.error.code).toBe("PAYLOAD_TOO_LARGE");
  });

  it("need a title, a kind and a file", async () => {
    await upload(patient, files.pdf, "x.pdf", { kind: "selfie", title: "" } as never).expect(400);
    await as(t, patient)
      .post(url.documents(patient.id))
      .field("kind", "report")
      .field("title", "x")
      .expect(400);
  });

  it("keep only a safe version of the file name, and a random name on disk", async () => {
    const res = await upload(patient, files.pdf, '../../etc/pass"wd.pdf').expect(201);
    expect(res.body.fileName).toBe("passwd.pdf");
    const [row] = await db().select().from(documents).where(eq(documents.id, res.body.id));
    expect(row!.storageKey).toMatch(/^[0-9a-f-]{36}$/);
    expect(existsSync(path.join(uploadDir, row!.storageKey))).toBe(true);
  });

  it("can be deleted by the patient, or by the doctor who uploaded them", async () => {
    const byPatient = (await upload(patient, files.pdf, "a.pdf").expect(201)).body;
    const byDoctor = (await upload(doctor, files.pdf, "b.pdf").expect(201)).body;
    await as(t, doctor).delete(url.document(byPatient.id)).expect(403);
    await as(t, doctor).delete(url.document(byDoctor.id)).expect(204);
    await as(t, patient).delete(url.document(byPatient.id)).expect(204);

    const rows = await db().select().from(documents);
    expect(rows).toEqual([]);
    await as(t, patient)
      .get(`${url.document(byPatient.id)}/file`)
      .expect(404);
  });
});

describe("medical history", () => {
  it("is kept by the patient and readable by their doctor", async () => {
    const item = (
      await as(t, patient)
        .post(url.history(patient.id), {
          category: "surgery",
          title: "Appendectomy",
          occurredOn: "2019-06-01",
        })
        .expect(201)
    ).body;
    const updated = await as(t, patient)
      .patch(url.historyItem(item.id), { details: "Laparoscopic" })
      .expect(200);
    expect(updated.body).toMatchObject({
      title: "Appendectomy",
      details: "Laparoscopic",
      occurredOn: "2019-06-01",
    });

    const seen = await as(t, doctor).get(url.history(patient.id)).expect(200);
    expect(seen.body).toEqual([expect.objectContaining({ id: item.id })]);
    await as(t, doctor).patch(url.historyItem(item.id), { title: "x" }).expect(403);

    await as(t, patient).delete(url.historyItem(item.id)).expect(204);
    expect((await as(t, patient).get(url.history(patient.id))).body).toEqual([]);
  });

  it("validates input", async () => {
    const res = await as(t, patient)
      .post(url.history(patient.id), { category: "hobby", title: "", occurredOn: "2999-01-01" })
      .expect(400);
    expect(Object.keys(res.body.error.fields).sort()).toEqual(["category", "occurredOn", "title"]);
  });
});
