import { afterEach, vi } from "vitest";
import { setSession } from "../lib/session.ts";

/** Each test starts logged out, in a browser that has never logged in, with a fresh fetch. */
export function resetBetweenTests() {
  afterEach(() => {
    setSession(null);
    localStorage.clear();
    vi.unstubAllGlobals();
  });
}

/** Pretend this browser logged in before, so the app tries to restore the session on load. */
export function loggedInBefore() {
  localStorage.setItem("antenatogram.maybeSignedIn", "1");
}
