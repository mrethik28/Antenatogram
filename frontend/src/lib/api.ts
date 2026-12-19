import type { ApiError as ApiErrorBody, ErrorCode } from "@antenatogram/shared";
import { API_URL } from "./config.ts";
import { refreshSession, sessionStore, setSession } from "./session.ts";

/** A failed request, with the API's code, message and per-field errors. */
export class ApiError extends Error {
  readonly status: number;
  readonly code: ErrorCode | "NETWORK";
  readonly fields: Record<string, string>;

  constructor(
    status: number,
    code: ApiError["code"],
    message: string,
    fields: Record<string, string> = {},
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.fields = fields;
  }
}

export interface RequestOptions {
  method?: "GET" | "POST" | "PATCH" | "DELETE";
  /** Sent as JSON, or as-is when it's FormData (for uploads). */
  body?: unknown;
  query?: Record<string, string | undefined>;
  signal?: AbortSignal;
}

function buildUrl(path: string, query?: RequestOptions["query"]) {
  const url = new URL(`${API_URL}${path}`);
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== undefined && value !== "") url.searchParams.set(key, value);
  }
  return url;
}

async function send(path: string, options: RequestOptions): Promise<Response> {
  const headers = new Headers();
  const token = sessionStore.get()?.accessToken;
  if (token) headers.set("Authorization", `Bearer ${token}`);
  let body: BodyInit | undefined;
  if (options.body instanceof FormData) {
    body = options.body;
  } else if (options.body !== undefined) {
    headers.set("Content-Type", "application/json");
    body = JSON.stringify(options.body);
  }
  try {
    return await fetch(buildUrl(path, options.query), {
      method: options.method ?? "GET",
      headers,
      body,
      signal: options.signal,
      // The auth routes need the refresh cookie; the API's CORS policy allows credentials.
      credentials: "include",
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") throw err;
    throw new ApiError(
      0,
      "NETWORK",
      "Can't reach Antenatogram. Check your connection and try again.",
    );
  }
}

async function toError(res: Response): Promise<ApiError> {
  const body = (await res.json().catch(() => null)) as ApiErrorBody | null;
  if (body?.error)
    return new ApiError(res.status, body.error.code, body.error.message, body.error.fields);
  return new ApiError(res.status, "INTERNAL", "Something went wrong. Try again.");
}

/**
 * Call the API. An expired access token is refreshed once and the request retried; if the
 * session can't be refreshed, it's cleared and the caller gets the 401.
 */
export async function api<T = void>(path: string, options: RequestOptions = {}): Promise<T> {
  let res = await send(path, options);

  const isAuthRoute = path.startsWith("/auth/");
  if (res.status === 401 && !isAuthRoute && sessionStore.get()) {
    const refreshed = await refreshSession();
    if (refreshed) res = await send(path, options);
    else setSession(null);
  }

  if (!res.ok) throw await toError(res);
  // Some successes (204, some 202s) have no body.
  const text = await res.text();
  return (text ? JSON.parse(text) : undefined) as T;
}

/** Fetch a file (e.g. a document) with the session's token, as a Blob. */
export async function apiBlob(
  path: string,
  options: Omit<RequestOptions, "body"> = {},
): Promise<Blob> {
  let res = await send(path, options);
  if (res.status === 401 && sessionStore.get() && (await refreshSession()))
    res = await send(path, options);
  if (!res.ok) throw await toError(res);
  return res.blob();
}
