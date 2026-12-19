import type { Session, User } from "@antenatogram/shared";
import { API_URL } from "./config.ts";

/**
 * The signed-in session. The access token lives only in this module's memory: never in
 * localStorage, never in a cookie JavaScript can read. The refresh token is an HttpOnly cookie
 * that this code never sees; the browser sends it to /auth/refresh.
 */

type Listener = () => void;
let current: Session | null = null;
let refreshTimer: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<Listener>();

export const sessionStore = {
  get: () => current,
  subscribe(listener: Listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
};

function emit() {
  for (const listener of listeners) listener();
}

/*
 * A hint, not a secret: whether this browser may hold a refresh cookie. Without it, visitors who
 * have never logged in would send a refresh request (and get a 401) on every page load.
 */
const HINT_KEY = "antenatogram.maybeSignedIn";

function setHint(on: boolean) {
  try {
    if (on) localStorage.setItem(HINT_KEY, "1");
    else localStorage.removeItem(HINT_KEY);
  } catch {
    // Storage can be unavailable (private modes, embedded views); restoring just always tries.
  }
}

/** Whether it's worth asking the API to restore a session on page load. */
export function mayBeSignedIn() {
  try {
    return localStorage.getItem(HINT_KEY) === "1";
  } catch {
    return true;
  }
}

/** Store a session and schedule its refresh a minute before the access token expires. */
export function setSession(session: Session | null) {
  current = session;
  setHint(session !== null);
  scheduleRefresh(session ? Math.max(session.expiresIn - 60, 10) : null);
  emit();
}

/** Update the signed-in user (e.g. after a name change) without touching the tokens. */
export function updateSessionUser(user: Partial<User>) {
  if (current) {
    current = { ...current, user: { ...current.user, ...user } };
    emit();
  }
}

function scheduleRefresh(seconds: number | null) {
  clearTimeout(refreshTimer);
  if (seconds !== null) refreshTimer = setTimeout(() => void refreshSession(), seconds * 1000);
}

// --- Refreshing ------------------------------------------------------------------------------

let inflight: Promise<Session | null> | null = null;
const OFFLINE = Symbol("offline");

async function requestRefresh(): Promise<Session | null | typeof OFFLINE> {
  try {
    const res = await fetch(`${API_URL}/auth/refresh`, { method: "POST", credentials: "include" });
    if (res.ok) return (await res.json()) as Session;
    // 401: there's no session to restore. Other failures (e.g. the API restarting) aren't proof
    // of that, so treat them like being offline.
    return res.status === 401 ? null : OFFLINE;
  } catch {
    return OFFLINE;
  }
}

/**
 * Exchange the refresh cookie for a new session. Each refresh token works once, so concurrent
 * refreshes would look like theft to the API. Calls in this tab share one request, and the
 * Web Locks API makes tabs take turns, each using the cookie the previous one received.
 */
export function refreshSession(): Promise<Session | null> {
  inflight ??= (async () => {
    const run = () => requestRefresh();
    const next =
      typeof navigator !== "undefined" && navigator.locks
        ? await navigator.locks.request("antenatogram-refresh", run)
        : await run();
    if (next === OFFLINE) {
      // Keep what we have (requests will report the connection problem) and try again soon.
      scheduleRefresh(30);
      return current;
    }
    setSession(next);
    return next;
  })().finally(() => {
    inflight = null;
  });
  return inflight;
}

// --- Other tabs ------------------------------------------------------------------------------

type TabMessage = { type: "logged-in" } | { type: "logged-out" };
const channel =
  typeof BroadcastChannel !== "undefined" ? new BroadcastChannel("antenatogram-auth") : null;

/** Tell other open tabs that this one logged in or out, so they follow. */
export function announce(message: TabMessage) {
  channel?.postMessage(message);
}

channel?.addEventListener("message", (event: MessageEvent<TabMessage>) => {
  if (event.data.type === "logged-out") setSession(null);
  if (event.data.type === "logged-in" && !current) void refreshSession();
});
