import { getSessionToken, setSessionToken } from "../features/auth/session";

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
  signal?: AbortSignal;
}

export async function apiRequest<T>(
  path: string,
  options: RequestOptions = {},
) {
  if (!path.startsWith("/api/"))
    throw new Error("API 请求必须使用同源 /api/ 路径。");
  const token = options.authenticated ? getSessionToken() : null;
  if (options.authenticated && !token) {
    throw new ApiError("请先登录账号。", 401, "UNAUTHORIZED");
  }
  let response: Response;
  try {
    response = await fetch(path, {
      method: options.method ?? "GET",
      headers: {
        Accept: "application/json",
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
      signal: options.signal
        ? AbortSignal.any([options.signal, AbortSignal.timeout(15_000)])
        : AbortSignal.timeout(15_000),
    });
  } catch {
    if (options.signal?.aborted) throw options.signal.reason;
    throw new ApiError(
      "暂时无法连接服务，请检查网络后重试。",
      0,
      "NETWORK_ERROR",
    );
  }
  if (response.status === 401 && token && getSessionToken() === token) {
    setSessionToken(null);
  }
  let body: unknown;
  try {
    body = await response.json();
  } catch {
    throw new ApiError(
      "服务响应异常，请检查 API 代理或稍后重试。",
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
        : "请求未完成，请稍后重试。",
      response.status,
      typeof error.code === "string" ? error.code : "REQUEST_FAILED",
      Number.isFinite(retryAfter) && retryAfter > 0 ? Math.ceil(retryAfter) : 0,
    );
  }
  return { body: body as T, authToken: response.headers.get("set-auth-token") };
}

export function errorMessage(error: unknown) {
  if (!(error instanceof ApiError)) return "操作未完成，请稍后重试。";
  return error.retryAfter
    ? `${error.message} 请在 ${error.retryAfter} 秒后重试。`
    : error.message;
}
