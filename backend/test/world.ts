import type { Role } from "@antenatogram/shared";
import { createUser, login, type TestApp } from "./helpers.ts";

export interface Actor {
  id: string;
  email: string;
  role: Role;
  token: string;
  cookie: string;
}

/** Register, verify and log in a user. */
export async function actor(t: TestApp, role: Role, fullName: string): Promise<Actor> {
  const user = await createUser(t, { role, fullName });
  const session = await login(t, user.email);
  return {
    id: session.body.user.id,
    email: user.email,
    role,
    token: session.accessToken,
    cookie: session.cookie,
  };
}

/** Requests as a given user. */
export function as(t: TestApp, who: Actor) {
  const auth = { Authorization: `Bearer ${who.token}` };
  return {
    get: (url: string) => t.api.get(url).set(auth),
    post: (url: string, body?: object) => t.api.post(url).set(auth).send(body),
    patch: (url: string, body?: object) => t.api.patch(url).set(auth).send(body),
    delete: (url: string) => t.api.delete(url).set(auth),
    upload: (url: string, file: Buffer, name: string, fields: Record<string, string>) => {
      let req = t.api.post(url).set(auth);
      for (const [k, v] of Object.entries(fields)) req = req.field(k, v);
      return req.attach("file", file, name);
    },
  };
}

/** Link a doctor to a patient the way users do: the patient makes a code, the doctor enters it. */
export async function link(t: TestApp, patient: Actor, doctor: Actor) {
  const { body } = await as(t, patient).post("/api/v1/me/invite-codes").expect(201);
  await as(t, doctor).post("/api/v1/care-links", { code: body.code }).expect(201);
}

const API = "/api/v1";
export const url = {
  overview: (patientId: string) => `${API}/patients/${patientId}/overview`,
  pregnancies: (patientId: string) => `${API}/patients/${patientId}/pregnancies`,
  pregnancy: (id: string) => `${API}/pregnancies/${id}`,
  measurements: (pregnancyId: string) => `${API}/pregnancies/${pregnancyId}/measurements`,
  measurement: (id: string) => `${API}/measurements/${id}`,
  patientAppointments: (patientId: string) => `${API}/patients/${patientId}/appointments`,
  appointment: (id: string) => `${API}/appointments/${id}`,
  documents: (patientId: string) => `${API}/patients/${patientId}/documents`,
  document: (id: string) => `${API}/documents/${id}`,
  history: (patientId: string) => `${API}/patients/${patientId}/history`,
  historyItem: (id: string) => `${API}/history/${id}`,
};

/** The smallest files file-type recognises, for upload tests. */
export const files = {
  pdf: Buffer.from("%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n"),
  png: Buffer.from(
    "89504e470d0a1a0a0000000d4948445200000001000000010806000000" +
      "1f15c4890000000d49444154789c6360000002000154a24f5d0000000049454e44ae426082",
    "hex",
  ),
  text: Buffer.from("just some text pretending to be a PDF"),
};

const minutesAgo = (n: number) => new Date(Date.now() - n * 60_000).toISOString();
const daysFromNow = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString();
export const time = { minutesAgo, daysFromNow };

/** An LMP that puts today at the given week of pregnancy. */
export function lmpForWeek(week: number): string {
  return new Date(Date.now() - week * 7 * 86_400_000).toISOString().slice(0, 10);
}
