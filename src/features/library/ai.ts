import DOMPurify from "dompurify";
import { Marked } from "marked";

export type AiApiProtocol = "openai" | "anthropic";

export interface AiProviderPreset {
  id: string;
  label: string;
  protocol: AiApiProtocol;
  baseUrl: string;
  defaultModel: string;
  placeholderModel: string;
}

export interface AiConfig {
  protocol: AiApiProtocol;
  presetId: string;
  baseUrl: string;
  apiKey: string;
  model: string;
  systemPrompt: string;
  temperature: number;
  topP: number | null;
  maxTokens: number | null;
  presencePenalty: number | null;
  frequencyPenalty: number | null;
  contextMessages: number;
  stream: boolean;
}

export interface AiChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  reasoning?: string;
  createdAt: number;
  model?: string;
  error?: boolean;
}

export interface AiConversation {
  id: string;
  articleId: string;
  articleTitle: string;
  quote: string;
  title: string;
  messages: AiChatMessage[];
  createdAt: number;
  updatedAt: number;
}

export const AI_CONFIG_STORAGE_KEY = "lateron.reader.ai.config.v1";
export const AI_HISTORY_STORAGE_KEY = "lateron.reader.ai.history.v1";
const MAX_HISTORY_ITEMS = 60;
const MAX_ARTICLE_CONTEXT_CHARS = 3600;

export const AI_PROVIDER_PRESETS: readonly AiProviderPreset[] = [
  {
    id: "deepseek",
    label: "DeepSeek",
    protocol: "openai",
    baseUrl: "https://api.deepseek.com/v1",
    defaultModel: "deepseek-chat",
    placeholderModel: "deepseek-chat / deepseek-reasoner",
  },
  {
    id: "openai",
    label: "OpenAI",
    protocol: "openai",
    baseUrl: "https://api.openai.com/v1",
    defaultModel: "gpt-4o-mini",
    placeholderModel: "gpt-4o-mini / gpt-4.1",
  },
  {
    id: "openrouter",
    label: "OpenRouter",
    protocol: "openai",
    baseUrl: "https://openrouter.ai/api/v1",
    defaultModel: "anthropic/claude-3.5-sonnet",
    placeholderModel: "anthropic/claude-3.5-sonnet",
  },
  {
    id: "siliconflow",
    label: "SiliconFlow",
    protocol: "openai",
    baseUrl: "https://api.siliconflow.cn/v1",
    defaultModel: "deepseek-ai/DeepSeek-V3",
    placeholderModel: "deepseek-ai/DeepSeek-V3",
  },
  {
    id: "moonshot",
    label: "Kimi",
    protocol: "openai",
    baseUrl: "https://api.moonshot.cn/v1",
    defaultModel: "moonshot-v1-8k",
    placeholderModel: "moonshot-v1-8k",
  },
  {
    id: "anthropic",
    label: "Claude",
    protocol: "anthropic",
    baseUrl: "https://api.anthropic.com/v1",
    defaultModel: "claude-3-5-sonnet-latest",
    placeholderModel: "claude-3-5-sonnet-latest",
  },
  {
    id: "custom",
    label: "Custom",
    protocol: "openai",
    baseUrl: "",
    defaultModel: "",
    placeholderModel: "your-model-name",
  },
] as const;

export const DEFAULT_AI_CONFIG: AiConfig = {
  protocol: "openai",
  presetId: "deepseek",
  baseUrl: "https://api.deepseek.com/v1",
  apiKey: "",
  model: "deepseek-chat",
  systemPrompt: "",
  temperature: 0.7,
  topP: null,
  maxTokens: null,
  presencePenalty: null,
  frequencyPenalty: null,
  contextMessages: 20,
  stream: true,
};

export function createAiId(prefix = "ai"): string {
  const cryptoObj =
    typeof globalThis !== "undefined" ? globalThis.crypto : undefined;
  if (cryptoObj && typeof cryptoObj.randomUUID === "function") {
    return `${prefix}_${cryptoObj.randomUUID()}`;
  }
  if (cryptoObj && typeof cryptoObj.getRandomValues === "function") {
    const bytes = new Uint8Array(8);
    cryptoObj.getRandomValues(bytes);
    const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join(
      "",
    );
    return `${prefix}_${Date.now().toString(36)}_${hex}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

function clampNumber(
  value: unknown,
  min: number,
  max: number,
  decimals: number,
): number | null {
  if (typeof value !== "number" || !Number.isFinite(value)) return null;
  const factor = 10 ** decimals;
  return Math.max(min, Math.min(max, Math.round(value * factor) / factor));
}

function clampTemperature(value: unknown): number {
  return clampNumber(value, 0, 2, 2) ?? DEFAULT_AI_CONFIG.temperature;
}

function clampMaxTokens(value: unknown): number | null {
  if (typeof value !== "number" || !Number.isFinite(value)) return null;
  const rounded = Math.round(value);
  if (rounded <= 0) return null;
  return Math.max(1, Math.min(200_000, rounded));
}

function clampContextMessages(value: unknown): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return DEFAULT_AI_CONFIG.contextMessages;
  }
  return Math.max(0, Math.min(100, Math.round(value)));
}

export function normalizeAiConfig(raw: unknown): AiConfig {
  if (!raw || typeof raw !== "object") return { ...DEFAULT_AI_CONFIG };
  const record = raw as Record<string, unknown>;
  const protocol: AiApiProtocol =
    record.protocol === "anthropic" ? "anthropic" : "openai";
  const presetId =
    typeof record.presetId === "string" &&
    AI_PROVIDER_PRESETS.some((item) => item.id === record.presetId)
      ? record.presetId
      : "custom";
  return {
    protocol,
    presetId,
    baseUrl:
      typeof record.baseUrl === "string"
        ? record.baseUrl.trim()
        : DEFAULT_AI_CONFIG.baseUrl,
    apiKey: typeof record.apiKey === "string" ? record.apiKey.trim() : "",
    model:
      typeof record.model === "string"
        ? record.model.trim()
        : DEFAULT_AI_CONFIG.model,
    systemPrompt:
      typeof record.systemPrompt === "string" ? record.systemPrompt : "",
    temperature: clampTemperature(record.temperature),
    topP: clampNumber(record.topP, 0, 1, 2),
    maxTokens: clampMaxTokens(record.maxTokens),
    presencePenalty: clampNumber(record.presencePenalty, -2, 2, 2),
    frequencyPenalty: clampNumber(record.frequencyPenalty, -2, 2, 2),
    contextMessages: clampContextMessages(record.contextMessages),
    stream: record.stream !== false,
  };
}

export function readAiConfig(): AiConfig {
  if (typeof window === "undefined") return { ...DEFAULT_AI_CONFIG };
  try {
    const stored = window.localStorage.getItem(AI_CONFIG_STORAGE_KEY);
    if (!stored) return { ...DEFAULT_AI_CONFIG };
    return normalizeAiConfig(JSON.parse(stored));
  } catch {
    return { ...DEFAULT_AI_CONFIG };
  }
}

export function writeAiConfig(config: AiConfig): AiConfig {
  const normalized = normalizeAiConfig(config);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(
        AI_CONFIG_STORAGE_KEY,
        JSON.stringify(normalized),
      );
    } catch {
      // Ignore storage quota or private-mode errors.
    }
  }
  return normalized;
}

export function isAiConfigReady(config: AiConfig): boolean {
  return Boolean(
    config.baseUrl.trim() && config.apiKey.trim() && config.model.trim(),
  );
}

export function applyPresetToConfig(
  current: AiConfig,
  presetId: string,
): AiConfig {
  const preset = AI_PROVIDER_PRESETS.find((item) => item.id === presetId);
  if (!preset) return current;
  return {
    ...current,
    presetId: preset.id,
    protocol: preset.protocol,
    baseUrl: preset.id === "custom" ? current.baseUrl : preset.baseUrl,
    model: preset.id === "custom" ? current.model : preset.defaultModel,
  };
}

function normalizeMessage(raw: unknown): AiChatMessage | null {
  if (!raw || typeof raw !== "object") return null;
  const item = raw as Record<string, unknown>;
  if (item.role !== "user" && item.role !== "assistant") return null;
  if (typeof item.content !== "string") return null;
  return {
    id: typeof item.id === "string" && item.id ? item.id : createAiId("msg"),
    role: item.role,
    content: item.content,
    reasoning:
      typeof item.reasoning === "string" && item.reasoning
        ? item.reasoning
        : undefined,
    createdAt:
      typeof item.createdAt === "number" && Number.isFinite(item.createdAt)
        ? item.createdAt
        : Date.now(),
    model: typeof item.model === "string" ? item.model : undefined,
    error: item.error === true ? true : undefined,
  };
}

function normalizeConversation(raw: unknown): AiConversation | null {
  if (!raw || typeof raw !== "object") return null;
  const item = raw as Record<string, unknown>;
  if (typeof item.id !== "string" || !item.id) return null;
  if (typeof item.articleId !== "string") return null;
  const rawMessages = Array.isArray(item.messages) ? item.messages : [];
  const messages = rawMessages
    .map(normalizeMessage)
    .filter((msg): msg is AiChatMessage => msg !== null);
  const createdAt =
    typeof item.createdAt === "number" && Number.isFinite(item.createdAt)
      ? item.createdAt
      : Date.now();
  const updatedAt =
    typeof item.updatedAt === "number" && Number.isFinite(item.updatedAt)
      ? item.updatedAt
      : createdAt;
  return {
    id: item.id,
    articleId: item.articleId,
    articleTitle:
      typeof item.articleTitle === "string" ? item.articleTitle : "",
    quote: typeof item.quote === "string" ? item.quote : "",
    title: typeof item.title === "string" ? item.title : "",
    messages,
    createdAt,
    updatedAt,
  };
}

export function readAiHistory(): AiConversation[] {
  if (typeof window === "undefined") return [];
  try {
    const stored = window.localStorage.getItem(AI_HISTORY_STORAGE_KEY);
    if (!stored) return [];
    const parsed = JSON.parse(stored);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map(normalizeConversation)
      .filter((conv): conv is AiConversation => conv !== null)
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .slice(0, MAX_HISTORY_ITEMS);
  } catch {
    return [];
  }
}

export function writeAiHistory(
  conversations: AiConversation[],
): AiConversation[] {
  const next = [...conversations]
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .slice(0, MAX_HISTORY_ITEMS);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(AI_HISTORY_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage errors.
    }
  }
  return next;
}

export function upsertAiConversation(
  conversations: AiConversation[],
  updated: AiConversation,
): AiConversation[] {
  const filtered = conversations.filter((item) => item.id !== updated.id);
  return writeAiHistory([updated, ...filtered]);
}

export function deleteAiConversation(
  conversations: AiConversation[],
  conversationId: string,
): AiConversation[] {
  return writeAiHistory(
    conversations.filter((item) => item.id !== conversationId),
  );
}

export function deriveConversationTitle(
  firstPrompt: string,
  quote: string,
  articleTitle: string,
): string {
  const cleanPrompt = firstPrompt.replace(/\s+/g, " ").trim();
  if (cleanPrompt) {
    return cleanPrompt.length > 36
      ? `${cleanPrompt.slice(0, 36)}…`
      : cleanPrompt;
  }
  const cleanQuote = quote.replace(/\s+/g, " ").trim();
  if (cleanQuote) {
    return cleanQuote.length > 32 ? `${cleanQuote.slice(0, 32)}…` : cleanQuote;
  }
  return articleTitle.trim() || "AI";
}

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

export function buildReaderSystemPrompt(options: {
  articleTitle: string;
  articleMarkdown: string;
  quote?: string;
  customSystemPrompt?: string;
}): string {
  const baseInstruction =
    options.customSystemPrompt?.trim() ||
    "You are Lateron's thoughtful reading assistant. Reply in the same language as the user's question. Be clear, structured, insightful, and grounded in the article and quoted passage.";

  const excerpt = options.articleMarkdown
    .replace(/\r\n/g, "\n")
    .trim()
    .slice(0, MAX_ARTICLE_CONTEXT_CHARS);

  const parts = [baseInstruction, `\nArticle title: ${options.articleTitle}`];
  if (options.quote?.trim()) {
    parts.push(`\nFocused passage:\n"""\n${options.quote.trim()}\n"""`);
  }
  if (excerpt) {
    parts.push(`\nArticle excerpt for context:\n${excerpt}`);
  }
  return parts.join("\n");
}

export interface AiStreamDelta {
  content?: string;
  reasoning?: string;
}

export function parseOpenAiSseChunk(dataLine: string): AiStreamDelta | null {
  const payload = dataLine.trim();
  if (!payload || payload === "[DONE]") return null;
  try {
    const parsed = JSON.parse(payload) as {
      choices?: Array<{
        delta?: {
          content?: string | null;
          reasoning_content?: string | null;
          reasoning?: string | null;
        };
        message?: {
          content?: string | null;
          reasoning_content?: string | null;
        };
      }>;
    };
    const choice = parsed.choices?.[0];
    if (!choice) return null;
    const content = choice.delta?.content ?? choice.message?.content ?? "";
    const reasoning =
      choice.delta?.reasoning_content ??
      choice.delta?.reasoning ??
      choice.message?.reasoning_content ??
      "";
    if (!content && !reasoning) return null;
    return {
      ...(content ? { content } : {}),
      ...(reasoning ? { reasoning } : {}),
    };
  } catch {
    return null;
  }
}

export function parseAnthropicSseChunk(dataLine: string): AiStreamDelta | null {
  const payload = dataLine.trim();
  if (!payload || payload === "[DONE]") return null;
  try {
    const parsed = JSON.parse(payload) as {
      type?: string;
      delta?: {
        type?: string;
        text?: string;
        thinking?: string;
      };
    };
    if (parsed.type === "content_block_delta" && parsed.delta) {
      if (parsed.delta.type === "text_delta" && parsed.delta.text) {
        return { content: parsed.delta.text };
      }
      if (parsed.delta.type === "thinking_delta" && parsed.delta.thinking) {
        return { reasoning: parsed.delta.thinking };
      }
    }
    return null;
  } catch {
    return null;
  }
}

async function extractProviderError(response: Response): Promise<string> {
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

export function buildChatRequestBody(
  config: AiConfig,
  systemPrompt: string,
  messages: Array<{ role: "user" | "assistant"; content: string }>,
): Record<string, unknown> {
  const trimmedMessages =
    config.contextMessages > 0
      ? messages.slice(-config.contextMessages)
      : messages;

  if (config.protocol === "anthropic") {
    const body: Record<string, unknown> = {
      model: config.model.trim(),
      max_tokens: config.maxTokens ?? 4096,
      temperature: config.temperature,
      system: systemPrompt,
      stream: config.stream,
      messages: trimmedMessages.map((msg) => ({
        role: msg.role,
        content: msg.content,
      })),
    };
    if (config.topP !== null) body.top_p = config.topP;
    return body;
  }

  const body: Record<string, unknown> = {
    model: config.model.trim(),
    temperature: config.temperature,
    stream: config.stream,
    messages: [
      { role: "system", content: systemPrompt },
      ...trimmedMessages.map((msg) => ({
        role: msg.role,
        content: msg.content,
      })),
    ],
  };
  if (config.topP !== null) body.top_p = config.topP;
  if (config.maxTokens !== null) body.max_tokens = config.maxTokens;
  if (config.presencePenalty !== null) {
    body.presence_penalty = config.presencePenalty;
  }
  if (config.frequencyPenalty !== null) {
    body.frequency_penalty = config.frequencyPenalty;
  }
  return body;
}

export async function streamAiCompletion(options: {
  config: AiConfig;
  systemPrompt: string;
  messages: Array<{ role: "user" | "assistant"; content: string }>;
  signal?: AbortSignal;
  onDelta: (delta: AiStreamDelta) => void;
}): Promise<{ content: string; reasoning: string }> {
  const { config, systemPrompt, messages, signal, onDelta } = options;
  if (!config.apiKey.trim()) {
    throw new Error("API Key is required.");
  }
  if (!config.model.trim()) {
    throw new Error("Model name is required.");
  }

  const endpoint = resolveChatEndpoint(config.baseUrl, config.protocol);
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Accept: config.stream
      ? "text/event-stream, application/json"
      : "application/json",
  };

  if (config.protocol === "anthropic") {
    headers["x-api-key"] = config.apiKey.trim();
    headers["anthropic-version"] = "2023-06-01";
    headers["anthropic-dangerous-direct-browser-access"] = "true";
  } else {
    headers.Authorization = `Bearer ${config.apiKey.trim()}`;
  }

  const body = buildChatRequestBody(config, systemPrompt, messages);
  let response: Response;
  try {
    response = await fetch(endpoint, {
      method: "POST",
      headers,
      body: JSON.stringify(body),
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

  const contentType = response.headers.get("content-type") ?? "";
  if (!response.body || contentType.includes("application/json")) {
    const json = (await response.json()) as Record<string, unknown>;
    if (config.protocol === "anthropic") {
      const blocks = Array.isArray(json.content)
        ? (json.content as Array<{
            type?: string;
            text?: string;
            thinking?: string;
          }>)
        : [];
      const content = blocks
        .filter(
          (block) => block.type === "text" && typeof block.text === "string",
        )
        .map((block) => block.text!)
        .join("");
      const reasoning = blocks
        .filter(
          (block) =>
            block.type === "thinking" && typeof block.thinking === "string",
        )
        .map((block) => block.thinking!)
        .join("");
      if (content || reasoning) onDelta({ content, reasoning });
      return { content, reasoning };
    }
    const choices = Array.isArray(json.choices)
      ? (json.choices as Array<{
          message?: { content?: string; reasoning_content?: string };
        }>)
      : [];
    const content = choices[0]?.message?.content ?? "";
    const reasoning = choices[0]?.message?.reasoning_content ?? "";
    if (content || reasoning) onDelta({ content, reasoning });
    return { content, reasoning };
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let fullContent = "";
  let fullReasoning = "";

  const emit = (delta: AiStreamDelta | null) => {
    if (!delta) return;
    if (delta.content) fullContent += delta.content;
    if (delta.reasoning) fullReasoning += delta.reasoning;
    onDelta(delta);
  };

  try {
    while (true) {
      const chunk = await reader.read();
      if (chunk.done) break;
      buffer += decoder.decode(chunk.value, { stream: true });
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop() ?? "";
      for (const rawLine of lines) {
        const line = rawLine.trim();
        if (!line.startsWith("data:")) continue;
        const data = line.slice(5);
        emit(
          config.protocol === "anthropic"
            ? parseAnthropicSseChunk(data)
            : parseOpenAiSseChunk(data),
        );
      }
    }
    if (buffer.trim().startsWith("data:")) {
      const data = buffer.trim().slice(5);
      emit(
        config.protocol === "anthropic"
          ? parseAnthropicSseChunk(data)
          : parseOpenAiSseChunk(data),
      );
    }
  } finally {
    reader.releaseLock();
  }

  return { content: fullContent, reasoning: fullReasoning };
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

const aiMarked = new Marked({
  gfm: true,
  breaks: true,
});

export function renderAiMarkdown(markdown: string): string {
  const html = aiMarked.parse(markdown, { async: false });
  const rawHtml = typeof html === "string" ? html : "";
  if (typeof window === "undefined") return rawHtml;
  const clean = DOMPurify.sanitize(rawHtml, {
    USE_PROFILES: { html: true },
    FORBID_TAGS: ["style", "script", "iframe", "object", "embed", "form"],
  });
  return clean.replace(
    /<a\s+/g,
    '<a target="_blank" rel="noopener noreferrer" ',
  );
}
