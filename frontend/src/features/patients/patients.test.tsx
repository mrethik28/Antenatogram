import type { PatientSummary } from "@antenatogram/shared";
import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import {
  apiError,
  doctor,
  fakeApi,
  patient,
  sessionFor,
  type FakeRoutes,
} from "../../test/fakeApi.ts";
import { document, overview, pregnancy } from "../../test/fixtures.ts";
import { renderApp } from "../../test/renderApp.tsx";
import { loggedInBefore, resetBetweenTests } from "../../test/session.ts";

resetBetweenTests();

const p = pregnancy();
const summary = (fullName: string, email: string, id = patient.id): PatientSummary => ({
  id,
  fullName,
  email,
  linkedAt: "2026-06-01T10:00:00.000Z",
  activePregnancy: { id: p.id, dueDate: p.dueDate, gestationalAge: p.gestationalAge },
  nextAppointment: null,
});

function asDoctor(routes: FakeRoutes = {}) {
  loggedInBefore();
  return fakeApi({ "POST /auth/refresh": { status: 200, body: sessionFor(doctor) }, ...routes });
}

describe("a doctor's patients", () => {
  it("searches as the doctor types", async () => {
    const all = [
      summary("Priya Sharma", "priya@example.com"),
      summary("Ananya Gupta", "ananya@example.com", "x"),
    ];
    asDoctor({
      "GET /patients": (_body, _init, url) => {
        const q = url.searchParams.get("q") ?? "";
        return {
          status: 200,
          body: all.filter((s) => s.fullName.toLowerCase().includes(q.toLowerCase())),
        };
      },
    });
    const { user, router } = renderApp("/app");
    expect(await screen.findByRole("link", { name: /Priya Sharma/ })).toBeInTheDocument();
    await user.type(
      screen.getByRole("searchbox", { name: "Search patients by name or email" }),
      "anan",
    );
    expect(await screen.findByText("1 patient")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Priya Sharma/ })).not.toBeInTheDocument();
    expect(router.state.location.search).toBe("?q=anan");
  });

  it("adds a patient with their code and opens their record", async () => {
    const fake = asDoctor({
      "GET /patients": { status: 200, body: [] },
      "POST /care-links": (body) =>
        (body as { code: string }).code === "ABCD2345"
          ? { status: 201, body: { patient: { id: patient.id, fullName: patient.fullName } } }
          : apiError(400, "INVALID_OR_EXPIRED_TOKEN", "That code is invalid or has expired."),
      [`GET /patients/${patient.id}/overview`]: { status: 200, body: overview(p) },
      [`GET /patients/${patient.id}/appointments`]: { status: 200, body: [] },
      [`GET /patients/${patient.id}/pregnancies`]: { status: 200, body: [p] },
    });
    const { user, router } = renderApp("/app");
    await user.click((await screen.findAllByRole("button", { name: "Add a patient" }))[0]!);
    const dialog = screen.getByRole("dialog", { name: "Add a patient" });
    await user.type(within(dialog).getByLabelText("Invite code"), "abcd-2345");
    await user.click(within(dialog).getByRole("button", { name: "Add patient" }));
    expect(
      await screen.findByRole("heading", { level: 1, name: patient.fullName }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe(`/app/patients/${patient.id}`);
    // The code was normalised before sending.
    expect(fake.called("POST /care-links")[0]!.body).toEqual({ code: "ABCD2345" });
  });

  it("lets a doctor delete only the documents they uploaded", async () => {
    const theirs = document({ title: "Patient's own report" });
    const mine = document({
      title: "Scan I uploaded",
      kind: "scan",
      uploadedBy: { id: doctor.id, fullName: doctor.fullName, role: "doctor" },
    });
    asDoctor({
      [`GET /patients/${patient.id}/overview`]: { status: 200, body: overview(p) },
      [`GET /patients/${patient.id}/appointments`]: { status: 200, body: [] },
      [`GET /patients/${patient.id}/documents`]: { status: 200, body: [theirs, mine] },
    });
    renderApp(`/app/patients/${patient.id}?tab=documents`);
    expect(await screen.findByRole("button", { name: "Patient's own report" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Delete Scan I uploaded" })).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Delete Patient's own report" }),
    ).not.toBeInTheDocument();
  });
});
