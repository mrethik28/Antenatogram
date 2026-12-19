import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { doctor, fakeApi, patient, sessionFor } from "../../test/fakeApi.ts";
import { renderApp } from "../../test/renderApp.tsx";
import { loggedInBefore, resetBetweenTests } from "../../test/session.ts";

resetBetweenTests();

const linked = {
  id: doctor.id,
  fullName: doctor.fullName,
  email: doctor.email,
  specialty: "Obstetrics",
  clinicName: "Sunrise Women's Clinic",
  city: "Pune",
  linkedAt: "2026-06-01T10:00:00.000Z",
};

describe("my care", () => {
  it("shows a one-time invite code to give a doctor", async () => {
    loggedInBefore();
    fakeApi({
      "POST /auth/refresh": { status: 200, body: sessionFor(patient) },
      "GET /me/doctors": { status: 200, body: [] },
      "POST /me/invite-codes": {
        status: 201,
        body: { code: "ABCD-2345", expiresAt: "2026-12-20T10:00:00.000Z" },
      },
    });
    const { user } = renderApp("/app/care");
    expect(await screen.findByRole("heading", { name: "No doctors yet" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Get an invite code" }));
    expect(await screen.findByText("ABCD-2345")).toBeInTheDocument();
  });

  it("removes a doctor after asking", async () => {
    let doctors = [linked];
    loggedInBefore();
    const fake = fakeApi({
      "POST /auth/refresh": { status: 200, body: sessionFor(patient) },
      "GET /me/doctors": () => ({ status: 200, body: doctors }),
      [`DELETE /me/doctors/${doctor.id}`]: () => {
        doctors = [];
        return { status: 204 };
      },
    });
    const { user } = renderApp("/app/care");
    await user.click(await screen.findByRole("button", { name: "Remove" }));
    const dialog = screen.getByRole("dialog", { name: `Remove ${doctor.fullName}?` });
    await user.click(within(dialog).getByRole("button", { name: "Remove doctor" }));
    expect(await screen.findByRole("heading", { name: "No doctors yet" })).toBeInTheDocument();
    expect(fake.called(`DELETE /me/doctors/${doctor.id}`)).toHaveLength(1);
  });

  it("opens the tab named in the address", async () => {
    loggedInBefore();
    fakeApi({
      "POST /auth/refresh": { status: 200, body: sessionFor(patient) },
      [`GET /patients/${patient.id}/history`]: {
        status: 200,
        body: [
          {
            id: "h1",
            category: "allergy",
            title: "Penicillin",
            details: null,
            occurredOn: null,
            createdAt: "",
            updatedAt: "",
          },
        ],
      },
    });
    renderApp("/app/care?tab=history");
    expect(await screen.findByText("Penicillin")).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Medical history" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
  });
});
