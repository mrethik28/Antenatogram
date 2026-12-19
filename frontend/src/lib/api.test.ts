import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { apiError, fakeApi, patient, sessionFor } from "../test/fakeApi.ts";
import { api, ApiError } from "./api.ts";
import { sessionStore, setSession } from "./session.ts";

beforeEach(() => setSession(sessionFor(patient, "old-token")));
afterEach(() => {
  setSession(null);
  vi.unstubAllGlobals();
});

describe("api", () => {
  it("sends the access token and parses JSON", async () => {
    const fake = fakeApi({ "GET /me": { status: 200, body: { user: patient } } });
    await expect(api("/me")).resolves.toEqual({ user: patient });
    expect(fake.calls[0]!.headers.get("Authorization")).toBe("Bearer old-token");
  });

  it("refreshes an expired token once and retries the request", async () => {
    const fake = fakeApi({
      "GET /me": (_, init) =>
        new Headers(init.headers).get("Authorization") === "Bearer new-token"
          ? { status: 200, body: { ok: true } }
          : apiError(401, "UNAUTHENTICATED", "Expired"),
      "POST /auth/refresh": { status: 200, body: sessionFor(patient, "new-token") },
    });
    await expect(api("/me")).resolves.toEqual({ ok: true });
    expect(fake.called("POST /auth/refresh")).toHaveLength(1);
    expect(sessionStore.get()?.accessToken).toBe("new-token");
  });

  it("shares one refresh between requests that expire together", async () => {
    let resolveRefresh!: () => void;
    const gate = new Promise<void>((r) => (resolveRefresh = r));
    const fake = fakeApi({
      "GET /a": (_, init) =>
        new Headers(init.headers).get("Authorization") === "Bearer new-token"
          ? { status: 200, body: "a" }
          : apiError(401, "UNAUTHENTICATED", "Expired"),
      "GET /b": (_, init) =>
        new Headers(init.headers).get("Authorization") === "Bearer new-token"
          ? { status: 200, body: "b" }
          : apiError(401, "UNAUTHENTICATED", "Expired"),
      "POST /auth/refresh": async () => {
        await gate;
        return { status: 200, body: sessionFor(patient, "new-token") };
      },
    });
    const both = Promise.all([api("/a"), api("/b")]);
    await vi.waitFor(() => expect(fake.called("POST /auth/refresh")).toHaveLength(1));
    resolveRefresh();
    await expect(both).resolves.toEqual(["a", "b"]);
    // Each refresh token works once: a second refresh would have been treated as theft.
    expect(fake.called("POST /auth/refresh")).toHaveLength(1);
  });

  it("clears the session when it can't be refreshed", async () => {
    fakeApi({
      "GET /me": apiError(401, "UNAUTHENTICATED", "Expired"),
      "POST /auth/refresh": apiError(401, "UNAUTHENTICATED", "Log in again"),
    });
    await expect(api("/me")).rejects.toMatchObject({ status: 401 });
    expect(sessionStore.get()).toBeNull();
  });

  it("doesn't try to refresh when logging in fails", async () => {
    const fake = fakeApi({
      "POST /auth/login": apiError(401, "INVALID_CREDENTIALS", "Wrong email or password"),
    });
    await expect(api("/auth/login", { method: "POST", body: {} })).rejects.toMatchObject({
      code: "INVALID_CREDENTIALS",
    });
    expect(fake.called("POST /auth/refresh")).toHaveLength(0);
  });

  it("turns validation errors into per-field messages", async () => {
    fakeApi({
      "POST /x": apiError(400, "VALIDATION_ERROR", "Check the highlighted fields", {
        email: "Enter a valid email",
      }),
    });
    const error = await api("/x", { method: "POST", body: {} }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).fields).toEqual({ email: "Enter a valid email" });
  });

  it("reports a network failure in plain words", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));
    await expect(api("/me")).rejects.toMatchObject({ code: "NETWORK", status: 0 });
  });

  it("returns nothing for successes without a body", async () => {
    fakeApi({ "POST /auth/logout": { status: 204 }, "POST /accepted": { status: 202 } });
    await expect(api("/auth/logout", { method: "POST" })).resolves.toBeUndefined();
    await expect(api("/accepted", { method: "POST" })).resolves.toBeUndefined();
  });
});
