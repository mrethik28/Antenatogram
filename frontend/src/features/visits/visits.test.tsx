import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { fakeApi, patient, sessionFor } from "../../test/fakeApi.ts";
import { appointment } from "../../test/fixtures.ts";
import { renderApp } from "../../test/renderApp.tsx";
import { loggedInBefore, resetBetweenTests } from "../../test/session.ts";

resetBetweenTests();

describe("visits", () => {
  it("lets a patient cancel an upcoming visit, and only an upcoming one", async () => {
    const upcoming = appointment({ inDays: 5, reason: "Growth scan" });
    const done = appointment({ inDays: -20, status: "completed", summary: "All looks well." });
    let visits = [upcoming, done];
    loggedInBefore();
    const fake = fakeApi({
      "POST /auth/refresh": { status: 200, body: sessionFor(patient) },
      "GET /appointments": () => ({ status: 200, body: visits }),
      [`PATCH /appointments/${upcoming.id}`]: (body) => {
        visits = [{ ...upcoming, status: "cancelled" }, done];
        return { status: 200, body: { ...upcoming, ...(body as object) } };
      },
      [`GET /patients/${patient.id}/overview`]: { status: 404 },
    });
    const { user } = renderApp("/app/appointments");
    expect(await screen.findByText("Growth scan")).toBeInTheDocument();
    expect(screen.getByText("All looks well.")).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "Cancel visit" })).toHaveLength(1);

    await user.click(screen.getByRole("button", { name: "Cancel visit" }));
    const dialog = screen.getByRole("dialog", { name: "Cancel this visit?" });
    await user.click(within(dialog).getByRole("button", { name: "Cancel visit" }));
    expect(await screen.findByRole("heading", { name: "No upcoming visits" })).toBeInTheDocument();
    expect(fake.called(`PATCH /appointments/${upcoming.id}`)[0]!.body).toEqual({
      status: "cancelled",
    });
  });
});
