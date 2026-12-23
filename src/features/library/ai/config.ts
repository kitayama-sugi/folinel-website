import { getVerifiedUserId } from "../../auth/session";
import { readAccountJson, writeAccountJson } from "./storage";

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

export const AI_CONFIG_STORAGE_KEY = "lateron.reader.ai.config.v1";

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
export const AI_CONFIG_CHANGE_EVENT = "lateron-ai-config-change";

export function readAiConfig(owner = getVerifiedUserId()): AiConfig {
  const { value } = readAccountJson(AI_CONFIG_STORAGE_KEY, owner);
  return value ? normalizeAiConfig(value) : { ...DEFAULT_AI_CONFIG };
}

export function saveAiConfig(config: AiConfig, owner: string | null) {
  const normalized = normalizeAiConfig(config);
  const saved = writeAccountJson(AI_CONFIG_STORAGE_KEY, owner, normalized);
  if (saved) window.dispatchEvent(new Event(AI_CONFIG_CHANGE_EVENT));
  return { saved, normalized };
}

export function writeAiConfig(config: AiConfig): AiConfig {
  return saveAiConfig(config, getVerifiedUserId()).normalized;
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
