export class PublicApiError extends Error {
  constructor(
    public kind: "http" | "network" | "timeout" | "invalid",
    public status?: number,
  ) {
    super(status ? `HTTP ${status}` : `Public API ${kind}`);
    this.name = "PublicApiError";
  }
}

export async function apiRequest<T>(
  path: string,
  { signal }: { signal?: AbortSignal },
) {
  if (!path.startsWith("/api/") || /[\\\p{Cc}]/u.test(path))
    throw new Error("Expected a local API path");
  const timeout = AbortSignal.timeout(10000);
  try {
    const response = await fetch(path, {
      method: "GET",
      credentials: "omit",
      redirect: "error",
      cache: "no-cache",
      headers: { Accept: "application/json" },
      signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
    });
    if (!response.ok) throw new PublicApiError("http", response.status);
    try {
      return { body: (await response.json()) as T };
    } catch {
      throw new PublicApiError("invalid");
    }
  } catch (error) {
    if (signal?.aborted) throw signal.reason;
    const failure =
      error instanceof PublicApiError
        ? error
        : new PublicApiError(timeout.aborted ? "timeout" : "network");
    console.warn("[Lateron public API]", {
      kind: failure.kind,
      status: failure.status,
    });
    throw failure;
  }
}
