import { getSessionToken, setSessionToken } from "../features/auth/session";
import * as m from "../paraglide/messages.js";

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string,
    readonly retryAfter = 0,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

interface RequestOptions {
  method?: "GET" | "POST" | "PATCH";
  body?: unknown;
  authenticated?: boolean;
  syncClient?: string;
  signal?: AbortSignal;
  keepalive?: boolean;
}

export async function apiRequest<T>(
  path: string,
  options: RequestOptions = {},
) {
  if (!path.startsWith("/api/")) throw new Error(m.api_error_same_origin());
  const token = options.authenticated ? getSessionToken() : null;
  if (options.authenticated && !token) {
    throw new ApiError(m.api_error_unauthorized(), 401, "UNAUTHORIZED");
  }
  let response: Response;
  try {
    response = await fetch(path, {
      method: options.method ?? "GET",
      headers: {
        Accept: "application/json",
        ...(options.syncClient
          ? {
              "x-folinel-sync-version": "1",
              "x-folinel-sync-client": options.syncClient,
            }
          : {}),
        ...(options.body !== undefined
          ? { "Content-Type": "application/json" }
          : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      ...(options.body !== undefined
        ? { body: JSON.stringify(options.body) }
        : {}),
      credentials: "omit",
      cache: "no-store",
      keepalive: options.keepalive,
      signal: options.signal
        ? AbortSignal.any([options.signal, AbortSignal.timeout(15_000)])
        : AbortSignal.timeout(15_000),
    });
  } catch {
    if (options.signal?.aborted) throw options.signal.reason;
    throw new ApiError(m.api_error_network(), 0, "NETWORK_ERROR");
  }
  if (response.status === 401 && token && getSessionToken() === token) {
    setSessionToken(null);
  }
  let body: unknown;
  try {
    body = await response.json();
  } catch {
    if (options.signal?.aborted) throw options.signal.reason;
    throw new ApiError(
      m.api_error_invalid_response(),
      response.status,
      "INVALID_RESPONSE",
    );
  }
  if (!response.ok) {
    const record =
      body && typeof body === "object" ? (body as Record<string, unknown>) : {};
    const error =
      record.error && typeof record.error === "object"
        ? (record.error as Record<string, unknown>)
        : record;
    const retryAfter = Number(response.headers.get("Retry-After"));
    throw new ApiError(
      typeof error.message === "string"
        ? error.message
        : m.api_error_request_failed(),
      response.status,
      typeof error.code === "string" ? error.code : "REQUEST_FAILED",
      Number.isFinite(retryAfter) && retryAfter > 0 ? Math.ceil(retryAfter) : 0,
    );
  }
  return { body: body as T, authToken: response.headers.get("set-auth-token") };
}

export function errorMessage(error: unknown) {
  if (!(error instanceof ApiError)) return m.api_error_generic();
  return error.retryAfter
    ? m.api_error_retry_after({
        message: error.message,
        seconds: error.retryAfter,
      })
    : error.message;
}
