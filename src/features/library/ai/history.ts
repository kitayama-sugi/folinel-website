import { getVerifiedUserId } from "../../auth/session";
import { readAccountJson, writeAccountJson } from "./storage";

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

export const AI_HISTORY_STORAGE_KEY = "lateron.reader.ai.history.v1";
const MAX_HISTORY_ITEMS = 60;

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

export function loadAiHistory(owner: string | null) {
  const { ok, value } = readAccountJson(AI_HISTORY_STORAGE_KEY, owner);
  if (!Array.isArray(value)) return { ok: ok && value === null, history: [] };
  const history = value
    .map(normalizeConversation)
    .filter((conv): conv is AiConversation => conv !== null)
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .slice(0, MAX_HISTORY_ITEMS);
  return { ok, history };
}

export function readAiHistory(): AiConversation[] {
  return loadAiHistory(getVerifiedUserId()).history;
}

export function saveAiHistory(
  conversations: AiConversation[],
  owner: string | null,
) {
  const next = [...conversations]
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .slice(0, MAX_HISTORY_ITEMS);
  const saved = writeAccountJson(AI_HISTORY_STORAGE_KEY, owner, next);
  return { saved, next };
}

export function writeAiHistory(
  conversations: AiConversation[],
): AiConversation[] {
  return saveAiHistory(conversations, getVerifiedUserId()).next;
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
