import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { sessionStore } from "../../lib/session.ts";
import { apiError, fakeApi, patient, sessionFor } from "../../test/fakeApi.ts";
import { renderApp } from "../../test/renderApp.tsx";
import { loggedInBefore, resetBetweenTests } from "../../test/session.ts";

resetBetweenTests();

const loggedOut = { "POST /auth/refresh": apiError(401, "UNAUTHENTICATED", "No session") };

describe("log in", () => {
  it("checks the form before sending it", async () => {
    const fake = fakeApi(loggedOut);
    const { user } = renderApp("/login");
    await user.click(await screen.findByRole("button", { name: "Log in" }));
    expect(screen.getByLabelText("Email")).toHaveAttribute("aria-invalid", "true");
    expect(fake.called("POST /auth/login")).toHaveLength(0);
  });

  it("shows the API's message for wrong details", async () => {
    fakeApi({
      ...loggedOut,
      "POST /auth/login": apiError(401, "INVALID_CREDENTIALS", "Wrong email or password"),
    });
    const { user } = renderApp("/login");
    await user.type(await screen.findByLabelText("Email"), "priya@example.com");
    await user.type(screen.getByLabelText("Password"), "not-the-password");
    await user.click(screen.getByRole("button", { name: "Log in" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Wrong email or password");
  });

  it("offers a new link when the email isn't confirmed yet", async () => {
    const fake = fakeApi({
      ...loggedOut,
      "POST /auth/login": apiError(403, "EMAIL_NOT_VERIFIED", "Confirm your email first"),
      "POST /auth/verify-email/resend": {
        status: 202,
        body: { message: "If that account needs it, we sent a link." },
      },
    });
    const { user } = renderApp("/login");
    await user.type(await screen.findByLabelText("Email"), "new@example.com");
    await user.type(screen.getByLabelText("Password"), "a-long-password");
    await user.click(screen.getByRole("button", { name: "Log in" }));
    await user.click(await screen.findByRole("button", { name: "Send a new link" }));
    expect(
      await screen.findByText("If that account needs it, we sent a link."),
    ).toBeInTheDocument();
    expect(fake.called("POST /auth/verify-email/resend")[0]!.body).toEqual({
      email: "new@example.com",
    });
  });

  it("lets someone see the password they typed", async () => {
    fakeApi(loggedOut);
    const { user } = renderApp("/login");
    const password = await screen.findByLabelText("Password");
    expect(password).toHaveAttribute("type", "password");
    await user.click(screen.getByRole("button", { name: "Show password" }));
    expect(password).toHaveAttribute("type", "text");
  });
});

describe("sign up", () => {
  it("creates an account with the chosen role and asks to check email", async () => {
    const fake = fakeApi({
      ...loggedOut,
      "POST /auth/register": { status: 202, body: { message: "Check your email" } },
    });
    const { user } = renderApp("/register");
    await user.click(await screen.findByRole("radio", { name: /I'm a doctor/ }));
    await user.type(screen.getByLabelText("Full name"), "Dr. Arjun Rao");
    await user.type(screen.getByLabelText("Email"), "arjun@example.com");
    await user.type(screen.getByLabelText("Password"), "a-long-password");
    await user.click(screen.getByRole("button", { name: "Create account" }));
    expect(await screen.findByRole("heading", { name: "Check your email" })).toBeInTheDocument();
    expect(fake.called("POST /auth/register")[0]!.body).toEqual({
      fullName: "Dr. Arjun Rao",
      email: "arjun@example.com",
      password: "a-long-password",
      role: "doctor",
    });
  });

  it("rejects a short password before sending", async () => {
    const fake = fakeApi(loggedOut);
    const { user } = renderApp("/register");
    await user.type(await screen.findByLabelText("Full name"), "Kavya");
    await user.type(screen.getByLabelText("Email"), "kavya@example.com");
    await user.type(screen.getByLabelText("Password"), "short");
    await user.click(screen.getByRole("button", { name: "Create account" }));
    expect(screen.getByLabelText("Password")).toHaveAttribute("aria-invalid", "true");
    expect(fake.called("POST /auth/register")).toHaveLength(0);
  });
});

describe("email links", () => {
  it("confirms an email once, even though development mode runs effects twice", async () => {
    const fake = fakeApi({ ...loggedOut, "POST /auth/verify-email": { status: 204 } });
    renderApp("/verify-email?token=abc123");
    expect(
      await screen.findByRole("heading", { name: "Your email is confirmed" }),
    ).toBeInTheDocument();
    expect(fake.called("POST /auth/verify-email")).toHaveLength(1);
  });

  it("explains an expired confirmation link", async () => {
    fakeApi({
      ...loggedOut,
      "POST /auth/verify-email": apiError(
        400,
        "INVALID_OR_EXPIRED_TOKEN",
        "This link has expired.",
      ),
    });
    renderApp("/verify-email?token=old-token");
    expect(
      await screen.findByRole("heading", { name: "We couldn't confirm your email" }),
    ).toBeInTheDocument();
  });

  it("resets a password and ends the session in this browser", async () => {
    loggedInBefore();
    const fake = fakeApi({
      "POST /auth/refresh": { status: 200, body: sessionFor(patient) },
      "POST /auth/password/reset": { status: 204 },
    });
    const { user } = renderApp("/reset-password?token=reset-1");
    await user.type(await screen.findByLabelText("New password"), "a-brand-new-password");
    await user.type(screen.getByLabelText("Confirm new password"), "a-brand-new-password");
    await user.click(screen.getByRole("button", { name: "Save new password" }));
    expect(await screen.findByRole("heading", { name: "Password changed" })).toBeInTheDocument();
    expect(fake.called("POST /auth/password/reset")[0]!.body).toEqual({
      token: "reset-1",
      password: "a-brand-new-password",
    });
    expect(sessionStore.get()).toBeNull();
  });

  it("catches mismatched passwords", async () => {
    fakeApi(loggedOut);
    const { user } = renderApp("/reset-password?token=reset-1");
    await user.type(await screen.findByLabelText("New password"), "a-brand-new-password");
    await user.type(screen.getByLabelText("Confirm new password"), "something-else-entirely");
    await user.click(screen.getByRole("button", { name: "Save new password" }));
    expect(await screen.findByText("The passwords don't match")).toBeInTheDocument();
  });
});
