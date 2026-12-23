import type { AiApiProtocol, AiConfig } from "./config";

function validateBaseUrl(baseUrl: string): string {
  const trimmed = baseUrl.trim().replace(/\/+$/, "");
  if (!trimmed) {
    throw new Error("Base URL is required.");
  }
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error("Invalid Base URL.");
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new Error("Base URL must start with http:// or https://");
  }
  return trimmed;
}

export function resolveChatEndpoint(
  baseUrl: string,
  protocol: AiApiProtocol,
): string {
  const trimmed = validateBaseUrl(baseUrl);
  if (protocol === "anthropic") {
    if (/\/messages$/i.test(trimmed)) return trimmed;
    if (/\/v\d+$/i.test(trimmed)) return `${trimmed}/messages`;
    return `${trimmed}/v1/messages`;
  }

  if (/\/chat\/completions$/i.test(trimmed)) return trimmed;
  if (/\/v\d+$/i.test(trimmed)) return `${trimmed}/chat/completions`;
  return `${trimmed}/v1/chat/completions`;
}

export function resolveModelsEndpoint(baseUrl: string): string {
  const trimmed = validateBaseUrl(baseUrl)
    .replace(/\/chat\/completions$/i, "")
    .replace(/\/messages$/i, "")
    .replace(/\/models$/i, "")
    .replace(/\/+$/, "");
  if (/\/v\d+$/i.test(trimmed)) return `${trimmed}/models`;
  return `${trimmed}/v1/models`;
}

export async function fetchAiModels(
  config: Pick<AiConfig, "baseUrl" | "apiKey" | "protocol">,
  signal?: AbortSignal,
): Promise<string[]> {
  const endpoint = resolveModelsEndpoint(config.baseUrl);
  const headers: Record<string, string> = {
    Accept: "application/json",
  };
  const key = config.apiKey.trim();
  if (config.protocol === "anthropic") {
    if (key) headers["x-api-key"] = key;
    headers["anthropic-version"] = "2023-06-01";
    headers["anthropic-dangerous-direct-browser-access"] = "true";
  } else if (key) {
    headers.Authorization = `Bearer ${key}`;
  }

  let response: Response;
  try {
    response = await fetch(endpoint, {
      method: "GET",
      headers,
      signal,
    });
  } catch (failure) {
    if (signal?.aborted) throw failure;
    const message =
      failure instanceof Error && failure.message
        ? failure.message
        : "Network or CORS error";
    throw new Error(message);
  }

  if (!response.ok) {
    throw new Error(await extractProviderError(response));
  }

  const json = (await response.json()) as unknown;
  const rawList = Array.isArray(json)
    ? json
    : json && typeof json === "object"
      ? Array.isArray((json as { data?: unknown }).data)
        ? (json as { data: unknown[] }).data
        : Array.isArray((json as { models?: unknown }).models)
          ? (json as { models: unknown[] }).models
          : []
      : [];

  const seen = new Set<string>();
  for (const item of rawList) {
    let id = "";
    if (typeof item === "string") {
      id = item.trim();
    } else if (item && typeof item === "object") {
      const record = item as { id?: unknown; name?: unknown };
      if (typeof record.id === "string" && record.id.trim()) {
        id = record.id.trim();
      } else if (typeof record.name === "string" && record.name.trim()) {
        id = record.name.trim().replace(/^models\//, "");
      }
    }
    if (id) seen.add(id);
  }

  return Array.from(seen).sort((a, b) => a.localeCompare(b));
}

export async function extractProviderError(
  response: Response,
): Promise<string> {
  const text = await response.text().catch(() => "");
  if (text) {
    try {
      const parsed = JSON.parse(text) as {
        error?: { message?: string } | string;
        message?: string;
      };
      const message =
        typeof parsed.error === "string"
          ? parsed.error
          : parsed.error?.message || parsed.message;
      if (message) return `HTTP ${response.status}: ${message}`;
    } catch {
      const compact = text.replace(/\s+/g, " ").trim().slice(0, 180);
      if (compact) return `HTTP ${response.status}: ${compact}`;
    }
  }
  return `HTTP ${response.status} ${response.statusText || "Request failed"}`;
}

export async function testAiConnection(
  config: AiConfig,
  signal?: AbortSignal,
): Promise<void> {
  const endpoint = resolveChatEndpoint(config.baseUrl, config.protocol);
  if (!config.apiKey.trim()) throw new Error("API Key is required.");
  if (!config.model.trim()) throw new Error("Model name is required.");

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  let body: Record<string, unknown>;
  if (config.protocol === "anthropic") {
    headers["x-api-key"] = config.apiKey.trim();
    headers["anthropic-version"] = "2023-06-01";
    headers["anthropic-dangerous-direct-browser-access"] = "true";
    body = {
      model: config.model.trim(),
      max_tokens: 8,
      messages: [{ role: "user", content: "Hi" }],
    };
  } else {
    headers.Authorization = `Bearer ${config.apiKey.trim()}`;
    body = {
      model: config.model.trim(),
      max_tokens: 8,
      messages: [{ role: "user", content: "Hi" }],
    };
  }

  const response = await fetch(endpoint, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
    signal,
  });
  if (!response.ok) {
    throw new Error(await extractProviderError(response));
  }
}
