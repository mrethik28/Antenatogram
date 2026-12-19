import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { doctor, fakeApi, patient, sessionFor } from "../../test/fakeApi.ts";
import { measurement, overview, pregnancy } from "../../test/fixtures.ts";
import { renderApp } from "../../test/renderApp.tsx";
import { loggedInBefore, resetBetweenTests } from "../../test/session.ts";

resetBetweenTests();

const p = pregnancy();
const bp = Array.from({ length: 10 }, (_, i) =>
  measurement(p, { type: "bloodpressure", value: 110 + i, value2: 70, daysAgo: (10 - i) * 7 }),
);
const hc = measurement(p, {
  type: "hc",
  value: 250,
  recordedBy: { id: doctor.id, fullName: doctor.fullName, role: "doctor" },
});

function asPatient(extra = {}) {
  loggedInBefore();
  return fakeApi({
    "POST /auth/refresh": { status: 200, body: sessionFor(patient) },
    [`GET /patients/${patient.id}/pregnancies`]: { status: 200, body: [p] },
    [`GET /pregnancies/${p.id}/measurements`]: { status: 200, body: [...bp, hc] },
    [`GET /patients/${patient.id}/overview`]: { status: 200, body: overview(p) },
    ...extra,
  });
}

describe("readings", () => {
  it("charts a reading type and lists the latest readings, with the rest on request", async () => {
    asPatient();
    const { user } = renderApp("/app/readings?type=bloodpressure");
    expect(
      await screen.findByRole("img", { name: /Blood pressure chart: 10 readings/ }),
    ).toBeInTheDocument();
    expect(screen.getByText("General guides, not medical advice.")).toBeInTheDocument();
    expect(screen.getAllByText(/\/70 mmHg$/)).toHaveLength(8);
    await user.click(screen.getByRole("button", { name: "Show all 10 readings" }));
    expect(screen.getAllByText(/\/70 mmHg$/)).toHaveLength(10);
  });

  it("lets patients see scan measurements but not add or change them", async () => {
    asPatient();
    renderApp("/app/readings?type=hc");
    expect(
      await screen.findByRole("img", { name: /Head circumference chart/ }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Add/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Delete reading/ })).not.toBeInTheDocument();
    expect(screen.getByText(/by Dr. Meera Iyer/)).toBeInTheDocument();
  });

  it("checks a blood pressure reading before saving it", async () => {
    const fake = asPatient({
      [`POST /pregnancies/${p.id}/measurements`]: { status: 201, body: bp[0] },
    });
    const { user } = renderApp("/app/readings?type=bloodpressure");
    await user.click(await screen.findByRole("button", { name: /Add/ }));
    const dialog = await screen.findByRole("dialog", { name: "Add a reading" });
    await user.type(within(dialog).getByLabelText("Systolic (top)"), "80");
    await user.type(within(dialog).getByLabelText("Diastolic (bottom)"), "120");
    await user.click(within(dialog).getByRole("button", { name: "Save reading" }));
    expect(
      await within(dialog).findByText("Diastolic pressure should be lower than systolic"),
    ).toBeInTheDocument();
    expect(fake.called(`POST /pregnancies/${p.id}/measurements`)).toHaveLength(0);

    await user.clear(within(dialog).getByLabelText("Systolic (top)"));
    await user.type(within(dialog).getByLabelText("Systolic (top)"), "130");
    await user.click(within(dialog).getByRole("button", { name: "Save reading" }));
    expect(await screen.findByText("Reading saved")).toBeInTheDocument();
    expect(fake.called(`POST /pregnancies/${p.id}/measurements`)[0]!.body).toMatchObject({
      type: "bloodpressure",
      value: 130,
      value2: 120,
    });
  });

  it("asks for a pregnancy before readings", async () => {
    loggedInBefore();
    fakeApi({
      "POST /auth/refresh": { status: 200, body: sessionFor(patient) },
      [`GET /patients/${patient.id}/pregnancies`]: { status: 200, body: [] },
    });
    renderApp("/app/readings");
    expect(
      await screen.findByRole("heading", { name: "Add a pregnancy first" }),
    ).toBeInTheDocument();
  });
});
