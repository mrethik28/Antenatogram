import type { Session, User } from "@antenatogram/shared";
import { vi } from "vitest";

type Reply = { status: number; body?: unknown };
type Handler = (body: unknown, init: RequestInit, url: URL) => Reply | Promise<Reply>;

/**
 * Replace fetch with a fake API. Routes are "METHOD /path" (after /api/v1); unknown routes
 * return 404 so a test fails loudly rather than hanging. Every call is recorded.
 */
export type FakeRoutes = Record<string, Handler | Reply>;

export function fakeApi(routes: FakeRoutes) {
  const calls: { route: string; body: unknown; headers: Headers }[] = [];
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
    const url = new URL(input.toString());
    const route = `${init.method ?? "GET"} ${url.pathname.replace(/^\/api\/v1/, "")}`;
    const body = typeof init.body === "string" ? JSON.parse(init.body) : init.body;
    calls.push({ route, body, headers: new Headers(init.headers) });
    const handler = routes[route];
    const reply: Reply = !handler
      ? { status: 404, body: { error: { code: "NOT_FOUND", message: `No fake for ${route}` } } }
      : typeof handler === "function"
        ? await handler(body, init, url)
        : handler;
    return new Response(reply.body === undefined ? null : JSON.stringify(reply.body), {
      status: reply.status,
      headers: reply.body === undefined ? {} : { "Content-Type": "application/json" },
    });
  });
  vi.stubGlobal("fetch", fetchMock);
  return { calls, fetchMock, called: (route: string) => calls.filter((c) => c.route === route) };
}

export const patient: User = {
  id: "0190a1b2-0000-7000-8000-000000000001",
  email: "priya@example.com",
  fullName: "Priya Raman",
  role: "patient",
  emailVerified: true,
  createdAt: "2026-01-05T09:00:00.000Z",
};

export const doctor: User = {
  ...patient,
  id: "0190a1b2-0000-7000-8000-000000000002",
  email: "doctor@example.com",
  fullName: "Dr. Meera Iyer",
  role: "doctor",
};

export const sessionFor = (user: User, accessToken = "access-1"): Session => ({
  user,
  accessToken,
  expiresIn: 900,
});

export const apiError = (
  status: number,
  code: string,
  message: string,
  fields?: Record<string, string>,
): Reply => ({
  status,
  body: { error: { code, message, ...(fields ? { fields } : {}) } },
});
