import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { makeApp, useTestDb, type TestApp } from "../../../test/helpers.ts";
import { actor, as, files, link, lmpForWeek, time, url, type Actor } from "../../../test/world.ts";
import { accessLog, inviteCodes } from "../../db/schema.ts";

describe("linking doctors and patients", () => {
  const db = useTestDb();
  let t: TestApp;
  let patient: Actor;
  let doctor: Actor;
  beforeEach(async () => {
    t = await makeApp(db());
    patient = await actor(t, "patient", "Priya Sharma");
    doctor = await actor(t, "doctor", "Dr. Meera Iyer");
  });

  it("works with a code the patient shares", async () => {
    const { body } = await as(t, patient).post("/api/v1/me/invite-codes").expect(201);
    expect(body.code).toMatch(/^[A-Z2-9]{4}-[A-Z2-9]{4}$/);
    expect(Date.parse(body.expiresAt) - Date.now()).toBeGreaterThan(23 * 3600_000);

    // Codes are forgiving about case, spaces and dashes.
    const typed = body.code.toLowerCase().replace("-", " ");
    const res = await as(t, doctor).post("/api/v1/care-links", { code: typed }).expect(201);
    expect(res.body.patient).toEqual({ id: patient.id, fullName: "Priya Sharma" });

    const doctors = await as(t, patient).get("/api/v1/me/doctors").expect(200);
    expect(doctors.body).toEqual([
      expect.objectContaining({ id: doctor.id, fullName: "Dr. Meera Iyer" }),
    ]);
    const patients = await as(t, doctor).get("/api/v1/patients").expect(200);
    expect(patients.body).toEqual([expect.objectContaining({ id: patient.id })]);
  });

  it("gives many patients codes at once", async () => {
    // Regression: replacing a patient's unused code locked the index gap where new codes go,
    // so patients asking for codes at the same moment deadlocked.
    const crowd = await Promise.all(
      Array.from({ length: 6 }, (_, i) => actor(t, "patient", `Patient ${i}`)),
    );
    const statuses = await Promise.all(
      crowd.map((p) =>
        as(t, p)
          .post("/api/v1/me/invite-codes")
          .then((r) => r.status),
      ),
    );
    expect(statuses).toEqual(Array(6).fill(201));
  });

  it("stores only a hash of the code", async () => {
    const { body } = await as(t, patient).post("/api/v1/me/invite-codes").expect(201);
    const [row] = await db().select().from(inviteCodes);
    expect(row!.codeHash).toMatch(/^[0-9a-f]{64}$/);
    expect(row!.codeHash).not.toContain(body.code.replace("-", ""));
  });

  it("uses each code once, and a new code cancels the old one", async () => {
    const first = (await as(t, patient).post("/api/v1/me/invite-codes")).body.code;
    const second = (await as(t, patient).post("/api/v1/me/invite-codes")).body.code;
    await as(t, doctor).post("/api/v1/care-links", { code: first }).expect(400);
    await as(t, doctor).post("/api/v1/care-links", { code: second }).expect(201);
    const other = await actor(t, "doctor", "Dr. Other");
    const res = await as(t, other).post("/api/v1/care-links", { code: second }).expect(400);
    expect(res.body.error.code).toBe("INVALID_OR_EXPIRED_TOKEN");
  });

  it("rejects expired codes", async () => {
    const { code } = (await as(t, patient).post("/api/v1/me/invite-codes")).body;
    await db()
      .update(inviteCodes)
      .set({ expiresAt: new Date(Date.now() - 1000) });
    await as(t, doctor).post("/api/v1/care-links", { code }).expect(400);
  });

  it("limits how many wrong codes a doctor can try", async () => {
    for (let i = 0; i < 10; i++) {
      await as(t, doctor).post("/api/v1/care-links", { code: "AAAA-AAAA" }).expect(400);
    }
    const res = await as(t, doctor).post("/api/v1/care-links", { code: "AAAA-AAAA" }).expect(429);
    expect(res.body.error.code).toBe("RATE_LIMITED");
  });

  it("is only for the right roles", async () => {
    await as(t, doctor).post("/api/v1/me/invite-codes").expect(403);
    await as(t, patient).post("/api/v1/care-links", { code: "AAAA-AAAA" }).expect(403);
    await as(t, patient).get("/api/v1/patients").expect(403);
    await as(t, doctor).get("/api/v1/me/doctors").expect(403);
  });

  it("ends a doctor's access as soon as the patient removes them, and can be redone", async () => {
    await link(t, patient, doctor);
    await as(t, doctor).get(url.overview(patient.id)).expect(200);

    await as(t, patient).delete(`/api/v1/me/doctors/${doctor.id}`).expect(204);
    await as(t, doctor).get(url.overview(patient.id)).expect(404);
    expect((await as(t, doctor).get("/api/v1/patients")).body).toEqual([]);
    await as(t, patient).delete(`/api/v1/me/doctors/${doctor.id}`).expect(404);

    await link(t, patient, doctor);
    await as(t, doctor).get(url.overview(patient.id)).expect(200);
  });

  it("logs doctors' access for the patient to see, once per 10 minutes", async () => {
    await link(t, patient, doctor);
    await as(t, doctor).get(url.overview(patient.id)).expect(200);
    await as(t, doctor).get(url.pregnancies(patient.id)).expect(200);
    // The patient's own views aren't logged.
    await as(t, patient).get(url.overview(patient.id)).expect(200);

    const log = await as(t, patient).get("/api/v1/me/access-log").expect(200);
    expect(log.body).toEqual([
      expect.objectContaining({
        action: "viewed_records",
        doctor: { id: doctor.id, fullName: "Dr. Meera Iyer" },
      }),
    ]);

    await db()
      .update(accessLog)
      .set({ createdAt: new Date(Date.now() - 11 * 60_000) });
    await as(t, doctor).get(url.overview(patient.id)).expect(200);
    expect((await as(t, patient).get("/api/v1/me/access-log")).body).toHaveLength(2);
  });

  it("lets doctors search their patients by name or email", async () => {
    const other = await actor(t, "patient", "Ananya Gupta");
    await link(t, patient, doctor);
    await link(t, other, doctor);
    const search = (q: string) =>
      as(t, doctor)
        .get(`/api/v1/patients?q=${encodeURIComponent(q)}`)
        .then((r) => r.body);
    expect(await search("ananya")).toEqual([expect.objectContaining({ id: other.id })]);
    expect(await search(patient.email)).toEqual([expect.objectContaining({ id: patient.id })]);
    // LIKE wildcards are matched literally.
    expect(await search("%")).toEqual([]);
  });

  it("shows each patient's pregnancy week and next appointment in the doctor's list", async () => {
    await link(t, patient, doctor);
    await as(t, patient)
      .post(url.pregnancies(patient.id), { lmp: lmpForWeek(20) })
      .expect(201);
    const appt = await as(t, doctor)
      .post(url.patientAppointments(patient.id), { scheduledAt: time.daysFromNow(3) })
      .expect(201);
    const [row] = (await as(t, doctor).get("/api/v1/patients").expect(200)).body;
    expect(row.activePregnancy.gestationalAge.weeks).toBe(20);
    expect(row.nextAppointment.id).toBe(appt.body.id);
  });
});

/**
 * Every route that touches a patient's records, called by everyone who shouldn't get in:
 * another patient, a doctor who was never linked, and a doctor whose access was removed.
 * They must all get 404 (not 403), so the answer doesn't confirm the records exist.
 */
describe("who can reach a patient's records", () => {
  const db = useTestDb({ resetEach: false });
  let t: TestApp;
  let owner: Actor;
  let linkedDoctor: Actor;
  const outsiders: Record<string, Actor> = {};
  const ids = {} as Record<
    "pregnancy" | "measurement" | "appointment" | "document" | "historyItem",
    string
  >;

  beforeAll(async () => {
    t = await makeApp(db());
    owner = await actor(t, "patient", "Owner");
    linkedDoctor = await actor(t, "doctor", "Linked Doctor");
    outsiders["another patient"] = await actor(t, "patient", "Another Patient");
    outsiders["an unlinked doctor"] = await actor(t, "doctor", "Unlinked Doctor");
    outsiders["a removed doctor"] = await actor(t, "doctor", "Removed Doctor");
    await link(t, owner, linkedDoctor);
    await link(t, owner, outsiders["a removed doctor"]!);
    await as(t, owner)
      .delete(`/api/v1/me/doctors/${outsiders["a removed doctor"]!.id}`)
      .expect(204);

    const me = as(t, owner);
    ids.pregnancy = (
      await me.post(url.pregnancies(owner.id), { lmp: lmpForWeek(12) }).expect(201)
    ).body.id;
    ids.measurement = (
      await me
        .post(url.measurements(ids.pregnancy), {
          type: "weight",
          value: 62.5,
          measuredAt: time.minutesAgo(5),
        })
        .expect(201)
    ).body.id;
    ids.appointment = (
      await as(t, linkedDoctor)
        .post(url.patientAppointments(owner.id), { scheduledAt: time.daysFromNow(7) })
        .expect(201)
    ).body.id;
    ids.document = (
      await me
        .upload(url.documents(owner.id), files.pdf, "scan.pdf", {
          kind: "scan",
          title: "Dating scan",
        })
        .expect(201)
    ).body.id;
    ids.historyItem = (
      await me.post(url.history(owner.id), { category: "allergy", title: "Penicillin" }).expect(201)
    ).body.id;
  });

  type Call = [label: string, run: (who: Actor) => Promise<{ status: number }>];
  const calls = (): Call[] => {
    const c = (who: Actor) => as(t, who);
    return [
      ["view the overview", (w) => c(w).get(url.overview(owner.id))],
      ["list pregnancies", (w) => c(w).get(url.pregnancies(owner.id))],
      ["start a pregnancy", (w) => c(w).post(url.pregnancies(owner.id), { lmp: lmpForWeek(4) })],
      ["change the pregnancy", (w) => c(w).patch(url.pregnancy(ids.pregnancy), { gttMgDl: 120 })],
      ["list readings", (w) => c(w).get(url.measurements(ids.pregnancy))],
      [
        "add a reading",
        (w) =>
          c(w).post(url.measurements(ids.pregnancy), {
            type: "weight",
            value: 70,
            measuredAt: time.minutesAgo(1),
          }),
      ],
      ["change a reading", (w) => c(w).patch(url.measurement(ids.measurement), { value: 63 })],
      ["delete a reading", (w) => c(w).delete(url.measurement(ids.measurement))],
      ["list appointments", (w) => c(w).get(url.patientAppointments(owner.id))],
      [
        "change an appointment",
        (w) => c(w).patch(url.appointment(ids.appointment), { status: "cancelled" }),
      ],
      ["list documents", (w) => c(w).get(url.documents(owner.id))],
      [
        "upload a document",
        (w) =>
          c(w).upload(url.documents(owner.id), files.pdf, "x.pdf", { kind: "report", title: "x" }),
      ],
      ["open a document", (w) => c(w).get(`${url.document(ids.document)}/file`)],
      ["delete a document", (w) => c(w).delete(url.document(ids.document))],
      ["read medical history", (w) => c(w).get(url.history(owner.id))],
    ];
  };

  for (const outsider of ["another patient", "an unlinked doctor", "a removed doctor"]) {
    it(`refuses ${outsider} everything, with 404s`, async () => {
      const who = outsiders[outsider]!;
      const results: Record<string, number> = {};
      for (const [label, run] of calls()) results[label] = (await run(who)).status;
      const expected = Object.fromEntries(calls().map(([label]) => [label, 404]));
      expect(results).toEqual(expected);
    });
  }

  it("refuses role-restricted writes before checking ownership", async () => {
    const patient = outsiders["another patient"]!;
    const doctor = outsiders["an unlinked doctor"]!;
    await as(t, patient)
      .post(url.patientAppointments(owner.id), { scheduledAt: time.daysFromNow(1) })
      .expect(403);
    await as(t, doctor)
      .post(url.history(owner.id), { category: "allergy", title: "x" })
      .expect(403);
    await as(t, doctor).patch(url.historyItem(ids.historyItem), { title: "x" }).expect(403);
    await as(t, patient).patch(url.historyItem(ids.historyItem), { title: "x" }).expect(404);
    await as(t, patient).delete(url.historyItem(ids.historyItem)).expect(404);
  });

  it("lets the owner and the linked doctor in", async () => {
    for (const who of [owner, linkedDoctor]) {
      await as(t, who).get(url.overview(owner.id)).expect(200);
      await as(t, who).get(url.measurements(ids.pregnancy)).expect(200);
      await as(t, who).get(url.history(owner.id)).expect(200);
      await as(t, who)
        .get(`${url.document(ids.document)}/file`)
        .expect(200);
    }
  });

  it("left the records untouched after all those attempts", async () => {
    const res = await as(t, owner).get(url.measurements(ids.pregnancy)).expect(200);
    expect(res.body).toEqual([expect.objectContaining({ id: ids.measurement, value: 62.5 })]);
    const docs = await as(t, owner).get(url.documents(owner.id)).expect(200);
    expect(docs.body).toHaveLength(1);
    const pregnancies = await as(t, owner).get(url.pregnancies(owner.id)).expect(200);
    expect(pregnancies.body).toHaveLength(1);
    expect(pregnancies.body[0].gttMgDl).toBeNull();
  });

  it("treats malformed ids as not found", async () => {
    await as(t, owner).get(url.overview("not-a-uuid")).expect(404);
    await as(t, owner).get(url.measurements("1 OR 1=1")).expect(404);
  });

  it("checks access before accepting an upload", async () => {
    const big = Buffer.concat([files.pdf, Buffer.alloc(9 * 1024 * 1024)]);
    const res = await as(t, outsiders["another patient"]!)
      .upload(url.documents(owner.id), big, "big.pdf", { kind: "scan", title: "x" })
      .catch((err: { response?: { status: number } }) => err.response ?? { status: 0 });
    // Refused straight away; the connection may be cut before the body is sent.
    expect([404, 0]).toContain(res.status);
  });

  it("needs a token for every route", async () => {
    for (const path of [
      url.overview(owner.id),
      url.measurements(ids.pregnancy),
      "/api/v1/patients",
      "/api/v1/me/profile",
    ]) {
      await t.api.get(path).expect(401);
    }
  });
});
