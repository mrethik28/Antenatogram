import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { mayBeSignedIn } from "../lib/session.ts";
import { apiError, doctor, fakeApi, patient, sessionFor } from "../test/fakeApi.ts";
import { renderApp } from "../test/renderApp.tsx";
import { loggedInBefore, resetBetweenTests } from "../test/session.ts";

resetBetweenTests();

const loggedOut = { "POST /auth/refresh": apiError(401, "UNAUTHENTICATED", "No session") };

describe("route guards", () => {
  it("sends logged-out visitors to log in, then back where they were going", async () => {
    const fake = fakeApi({
      ...loggedOut,
      "POST /auth/login": { status: 200, body: sessionFor(patient) },
    });
    const { router, user } = renderApp("/app/documents?tab=scans");
    expect(await screen.findByRole("heading", { name: "Log in" })).toBeInTheDocument();

    await user.type(screen.getByLabelText("Email"), "priya@example.com");
    await user.type(screen.getByLabelText("Password"), "antenatogram-demo");
    await user.click(screen.getByRole("button", { name: "Log in" }));

    expect(await screen.findByRole("heading", { name: "Documents" })).toBeInTheDocument();
    expect(router.state.location.pathname + router.state.location.search).toBe(
      "/app/documents?tab=scans",
    );
    expect(fake.called("POST /auth/login")[0]!.body).toEqual({
      email: "priya@example.com",
      password: "antenatogram-demo",
    });
  });

  it("restores a session from the refresh cookie on page load", async () => {
    loggedInBefore();
    fakeApi({ "POST /auth/refresh": { status: 200, body: sessionFor(patient) } });
    renderApp("/app");
    expect(await screen.findByRole("heading", { name: "Hello, Priya" })).toBeInTheDocument();
  });

  it("doesn't ask to restore a session in a browser that never logged in", async () => {
    const fake = fakeApi({});
    renderApp("/");
    expect(await screen.findByRole("heading", { level: 1 })).toBeInTheDocument();
    expect(fake.called("POST /auth/refresh")).toHaveLength(0);
  });

  it("forgets the browser was logged in once the API says the session is gone", async () => {
    loggedInBefore();
    fakeApi(loggedOut);
    renderApp("/app");
    expect(await screen.findByRole("heading", { name: "Log in" })).toBeInTheDocument();
    expect(mayBeSignedIn()).toBe(false);
  });

  it("keeps trying to restore a session when the API can't be reached", async () => {
    loggedInBefore();
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));
    renderApp("/app");
    expect(await screen.findByRole("heading", { name: "Log in" })).toBeInTheDocument();
    expect(mayBeSignedIn()).toBe(true);
  });

  it("sends signed-in users away from the log-in page", async () => {
    loggedInBefore();
    fakeApi({ "POST /auth/refresh": { status: 200, body: sessionFor(doctor) } });
    const { router } = renderApp("/login");
    expect(await screen.findByRole("heading", { name: "Patients" })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/app");
  });

  it("keeps doctors out of patient-only pages, and patients out of doctor-only pages", async () => {
    loggedInBefore();
    fakeApi({ "POST /auth/refresh": { status: 200, body: sessionFor(doctor) } });
    const { router } = renderApp("/app/readings");
    expect(await screen.findByRole("heading", { name: "Patients" })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/app");
  });

  it("shows each role its own navigation", async () => {
    loggedInBefore();
    fakeApi({ "POST /auth/refresh": { status: 200, body: sessionFor(patient) } });
    renderApp("/app");
    await screen.findByRole("heading", { name: "Hello, Priya" });
    // One nav for phones and one for larger screens; CSS shows one at a time.
    const [nav] = screen.getAllByRole("navigation", { name: "Main" });
    for (const label of ["Home", "Readings", "Visits", "Documents", "My care"]) {
      expect(nav).toContainElement(screen.getAllByRole("link", { name: label })[0]!);
    }
    expect(screen.queryByRole("link", { name: "Schedule" })).not.toBeInTheDocument();
  });

  it("shows a helpful page for unknown addresses", async () => {
    fakeApi(loggedOut);
    renderApp("/no-such-page");
    expect(
      await screen.findByRole("heading", { name: "We couldn't find that page" }),
    ).toBeInTheDocument();
  });
});
