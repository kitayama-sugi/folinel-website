import { afterEach, beforeEach, expect, test } from "bun:test";
import {
  getVerifiedUserId,
  sessionRevision,
  setSessionToken,
  verifySessionUser,
  getSessionEmail,
} from "../src/features/auth/session";
import {
  AI_CONFIG_STORAGE_KEY,
  DEFAULT_AI_CONFIG,
  readAiConfig,
  saveAiConfig,
} from "../src/features/library/ai/config";
import {
  AI_HISTORY_STORAGE_KEY,
  loadAiHistory,
  readAiHistory,
  saveAiHistory,
  type AiConversation,
} from "../src/features/library/ai/history";

const previous = Object.getOwnPropertyDescriptor(globalThis, "window");
const data = new Map<string, string>();
const config = { ...DEFAULT_AI_CONFIG, apiKey: "fixture" };
const chat: AiConversation = {
  id: "1",
  articleId: "a",
  articleTitle: "demo",
  title: "chat",
  quote: "hello",
  createdAt: 1,
  updatedAt: 1,
  messages: [],
};
beforeEach(() => {
  data.clear();
  Object.defineProperty(globalThis, "window", {
    configurable: true,
    value: {
      localStorage: {
        getItem: (key: string) => data.get(key) ?? null,
        setItem: (key: string, value: string) => data.set(key, value),
        removeItem: (key: string) => data.delete(key),
      },
      dispatchEvent: () => true,
    },
  });
  setSessionToken("first-token", "first@example.org");
});
afterEach(() => {
  setSessionToken(null);
  if (previous) Object.defineProperty(globalThis, "window", previous);
  else Reflect.deleteProperty(globalThis, "window");
});
test("legacy data stays untouched, even after verification and new writes", () => {
  data.set(AI_CONFIG_STORAGE_KEY, JSON.stringify(config));
  data.set(AI_HISTORY_STORAGE_KEY, JSON.stringify([chat]));
  expect(readAiConfig().apiKey).toBe("");
  verifySessionUser("first-token", "a");
  expect(readAiConfig().apiKey).toBe("");
  expect(readAiHistory()).toEqual([]);
  saveAiConfig(DEFAULT_AI_CONFIG, "a");
  saveAiHistory([], "a");
  expect(data.get(AI_CONFIG_STORAGE_KEY)).toBe(JSON.stringify(config));
  expect(data.get(AI_HISTORY_STORAGE_KEY)).toBe(JSON.stringify([chat]));
});
test("a late verification or history flush cannot cross a session boundary", () => {
  const revision = sessionRevision();
  verifySessionUser("first-token", "a");
  expect(saveAiConfig(config, "a").saved).toBe(true);
  expect(saveAiHistory([chat], "a").saved).toBe(true);
  setSessionToken("next-token");
  expect(sessionRevision()).not.toBe(revision);
  expect(getSessionEmail()).toBeNull();
  verifySessionUser("first-token", "a");
  expect(getVerifiedUserId()).toBeNull();
  verifySessionUser("next-token", "b");
  expect(saveAiHistory([], "a").saved).toBe(false);
  expect(saveAiConfig(config, "a").saved).toBe(false);
  expect(readAiHistory()).toEqual([]);
  expect(readAiConfig().apiKey).toBe("");
  setSessionToken("renewed-token");
  verifySessionUser("renewed-token", "a");
  expect(readAiConfig().apiKey).toBe("fixture");
  expect(readAiHistory()).toEqual([chat]);
  expect([...data.keys()].some((k) => k.includes("first-token"))).toBe(false);
});
test("malformed history and inaccessible storage are distinguishable from empty history", () => {
  verifySessionUser("first-token", "a");
  expect(loadAiHistory("a")).toEqual({ ok: true, history: [] });
  data.set(`${AI_HISTORY_STORAGE_KEY}:a`, "truncated");
  expect(loadAiHistory("a").ok).toBe(false);
  Object.defineProperty(window, "localStorage", {
    get() {
      throw new Error("disabled");
    },
  });
  expect(loadAiHistory("a").ok).toBe(false);
  expect(saveAiConfig(config, "a").saved).toBe(false);
  expect(saveAiHistory([chat], "a").saved).toBe(false);
});
