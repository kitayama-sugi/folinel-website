import { ApiError, apiRequest } from "../../lib/api";
import { getSessionToken, sessionRevision } from "../auth/session";
import * as m from "../../paraglide/messages.js";

export type MarkColor = "pink" | "purple" | "blue" | "green" | "yellow";
export type MarkStyle = "background" | "underline" | "wavy";

export interface Anchor {
  block: number;
  text: string;
  start: number;
  end: number;
}

export interface Mark {
  id: string;
  quote: string;
  color: MarkColor;
  style: MarkStyle;
  has_highlight: boolean | number;
  note?: string;
  anchors: Anchor[];
  created_at: number;
}

export interface LibraryEntry {
  id: string;
  canonical_url: string;
  title: string;
  author: string;
  summary: string;
  cover_url?: string | null;
  kind: string;
  saved_at: number;
  updated_at: number;
  is_read: boolean | number;
  is_starred: boolean | number;
  is_archived: boolean | number;
}

export interface LibraryArticle {
  entry: LibraryEntry;
  content: { body_key: string; result_json: string };
  note?: { body: string; edited_micros: number };
  position?: { position_json: string; progress: number };
  marks: Mark[];
  markdown: string;
  metadata: Record<string, unknown>;
}

export interface LibrarySnapshot {
  version: string;
  articles: LibraryArticle[];
  folders: Array<Record<string, unknown>>;
  tags: Array<Record<string, unknown>>;
  entry_folders: Array<Record<string, unknown>>;
  entry_tags: Array<Record<string, unknown>>;
}

let lastMicros = 0;
let syncClient = "";

function generateUuid(): string {
  const cryptoObj =
    typeof globalThis !== "undefined" ? globalThis.crypto : undefined;
  if (cryptoObj && typeof cryptoObj.randomUUID === "function") {
    return cryptoObj.randomUUID();
  }
  if (cryptoObj && typeof cryptoObj.getRandomValues === "function") {
    const bytes = new Uint8Array(16);
    cryptoObj.getRandomValues(bytes);
    bytes[6] = (bytes[6]! & 0x0f) | 0x40;
    bytes[8] = (bytes[8]! & 0x3f) | 0x80;
    const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join(
      "",
    );
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (char) => {
    const rand = (Math.random() * 16) | 0;
    const value = char === "x" ? rand : (rand & 0x3) | 0x8;
    return value.toString(16);
  });
}

function clientId() {
  if (syncClient) return syncClient;
  const key = "lateron.website.sync-client.v1";
  try {
    const stored = window.localStorage.getItem(key);
    if (stored) return (syncClient = stored);
    syncClient = generateUuid();
    window.localStorage.setItem(key, syncClient);
  } catch {
    syncClient = generateUuid();
  }
  return syncClient;
}

function savedMicros() {
  const current = Date.now() * 1000;
  lastMicros = Math.max(current, lastMicros + 1);
  return lastMicros;
}

async function syncRequest<T>(
  path: string,
  body: unknown,
  signal?: AbortSignal,
  keepalive?: boolean,
) {
  return (
    await apiRequest<T>(path, {
      method: "POST",
      body,
      authenticated: true,
      syncClient: clientId(),
      signal,
      keepalive,
    })
  ).body;
}

function asBool(value: boolean | number | undefined) {
  return value === true || value === 1;
}

function invalidResponse(): never {
  throw new ApiError(m.api_error_invalid_response(), 502, "INVALID_RESPONSE");
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function parseJson(value: unknown): unknown {
  if (typeof value !== "string") return invalidResponse();
  try {
    return JSON.parse(value);
  } catch {
    return invalidResponse();
  }
}

function parseAnchors(value: unknown): Anchor[] {
  const anchors = parseJson(value);
  if (
    !Array.isArray(anchors) ||
    !anchors.every(
      (anchor) =>
        isRecord(anchor) &&
        Number.isInteger(anchor.block) &&
        Number(anchor.block) >= 0 &&
        typeof anchor.text === "string" &&
        Number.isInteger(anchor.start) &&
        Number(anchor.start) >= 0 &&
        Number.isInteger(anchor.end) &&
        Number(anchor.end) > Number(anchor.start) &&
        Number(anchor.end) <= anchor.text.length,
    )
  )
    return invalidResponse();
  return anchors as Anchor[];
}

async function loadBody(key: string, signal?: AbortSignal): Promise<string> {
  const body = await syncRequest<{ key: string; markdown: string }>(
    "/api/v1/account/library/crdt/body/get",
    { key },
    signal,
  );
  if (!body || body.key !== key || typeof body.markdown !== "string") {
    return invalidResponse();
  }
  return body.markdown;
}

// Keep only the previous successful snapshot's content-addressed bodies.
// The loader belongs to a single mounted library, never to a global cache.
export function createLibraryLoader() {
  const revision = sessionRevision();
  let previous = new Map<string, string>();
  return async (signal?: AbortSignal) => {
    if (revision !== sessionRevision())
      throw new DOMException("Session changed", "AbortError");
    const snapshot = await fetchLibrary(previous, signal);
    signal?.throwIfAborted();
    if (revision !== sessionRevision())
      throw new DOMException("Session changed", "AbortError");
    const next = new Map<string, string>();
    let remaining = 16 * 1024 * 1024; // UTF-16 code units, at most ~32 MiB of text.
    for (const { content, markdown } of snapshot.articles) {
      const key = content.body_key;
      if (next.size >= 2000) break;
      if (
        next.has(key) ||
        markdown.length > remaining ||
        !/^[sp]1:[0-9a-f]{64}$/.test(key)
      )
        continue;
      remaining -= markdown.length;
      next.set(key, markdown);
    }
    previous = next;
    return snapshot;
  };
}

export function loadLibrary(signal?: AbortSignal): Promise<LibrarySnapshot> {
  return fetchLibrary(new Map(), signal);
}

async function fetchLibrary(
  previous: ReadonlyMap<string, string>,
  signal?: AbortSignal,
): Promise<LibrarySnapshot> {
  const revision = sessionRevision();
  const checkActive = () => {
    signal?.throwIfAborted();
    if (revision !== sessionRevision())
      throw new DOMException("Session changed", "AbortError");
  };
  checkActive();
  const response = await apiRequest<{
    version: string;
    articles?: Array<Record<string, unknown>>;
    folders?: Array<Record<string, unknown>>;
    tags?: Array<Record<string, unknown>>;
    entry_folders?: Array<Record<string, unknown>>;
    entry_tags?: Array<Record<string, unknown>>;
  }>("/api/v1/account/library/crdt/extension", {
    method: "POST",
    body: { reader: true },
    authenticated: true,
    syncClient: clientId(),
    signal,
  });
  const source = response.body;
  if (
    !isRecord(source) ||
    typeof source.version !== "string" ||
    (source.articles !== undefined && !Array.isArray(source.articles))
  )
    invalidResponse();
  for (const rows of [
    source.folders,
    source.tags,
    source.entry_folders,
    source.entry_tags,
  ]) {
    if (rows != null && (!Array.isArray(rows) || !rows.every(isRecord))) {
      invalidResponse();
    }
  }
  const rawArticles = source.articles ?? [];
  checkActive();
  const articles = rawArticles.map((raw) => {
    if (!isRecord(raw) || !isRecord(raw.entry) || !isRecord(raw.content))
      return invalidResponse();
    const entry = raw.entry as unknown as LibraryEntry;
    const content = raw.content as unknown as LibraryArticle["content"];
    if (
      typeof entry.id !== "string" ||
      !entry.id ||
      typeof entry.canonical_url !== "string" ||
      typeof entry.title !== "string" ||
      typeof entry.author !== "string" ||
      typeof entry.summary !== "string" ||
      !Number.isFinite(entry.saved_at) ||
      typeof content.body_key !== "string" ||
      !content.body_key
    )
      return invalidResponse();
    try {
      if (!["https:", "http:"].includes(new URL(entry.canonical_url).protocol))
        return invalidResponse();
    } catch {
      return invalidResponse();
    }
    const metadata = parseJson(content.result_json);
    if (!isRecord(metadata)) return invalidResponse();
    if (
      raw.note != null &&
      (!isRecord(raw.note) ||
        (raw.note.body != null && typeof raw.note.body !== "string"))
    )
      return invalidResponse();
    if (
      raw.position != null &&
      (!isRecord(raw.position) ||
        (raw.position.progress != null &&
          !Number.isFinite(raw.position.progress)))
    )
      return invalidResponse();
    if (raw.marks !== undefined && !Array.isArray(raw.marks))
      return invalidResponse();
    const marks = ((raw.marks ?? []) as unknown[]).map((mark) => {
      if (
        !isRecord(mark) ||
        typeof mark.id !== "string" ||
        typeof mark.quote !== "string" ||
        !["pink", "purple", "blue", "green", "yellow"].includes(
          String(mark.color),
        ) ||
        !["background", "underline", "wavy"].includes(String(mark.style)) ||
        (mark.note != null && typeof mark.note !== "string")
      )
        return invalidResponse();
      return {
        ...mark,
        has_highlight: asBool(mark.has_highlight as boolean | number),
        anchors: parseAnchors(mark.anchors_json),
      } as unknown as Mark;
    });
    return {
      entry: {
        ...entry,
        is_read: asBool(entry.is_read),
        is_starred: asBool(entry.is_starred),
        is_archived: asBool(entry.is_archived),
      },
      content,
      note: raw.note as LibraryArticle["note"],
      position: raw.position as LibraryArticle["position"],
      marks,
      markdown: "",
      metadata,
    };
  });
  const bodies = new Map<string, string>();
  const keys = new Set(articles.map((article) => article.content.body_key));
  const queue = keys.values();
  const controller = new AbortController();
  const requestSignal = signal
    ? AbortSignal.any([signal, controller.signal])
    : controller.signal;
  async function worker() {
    for (const key of queue) {
      checkActive();
      requestSignal.throwIfAborted();
      const markdown =
        previous.get(key) ?? (await loadBody(key, requestSignal));
      bodies.set(key, markdown);
    }
  }
  try {
    await Promise.all(Array.from({ length: Math.min(8, keys.size) }, worker));
  } catch (error) {
    controller.abort();
    throw error;
  }
  checkActive();
  for (const article of articles)
    article.markdown = bodies.get(article.content.body_key)!;
  return {
    version: source.version,
    articles,
    folders: source.folders ?? [],
    tags: source.tags ?? [],
    entry_folders: source.entry_folders ?? [],
    entry_tags: source.entry_tags ?? [],
  };
}

export async function writeLibraryOperation(
  entry: string,
  operation: Record<string, unknown>,
  keepalive = false,
) {
  const response = await syncRequest<{ changed: boolean }>(
    "/api/v1/account/library/crdt/extension",
    { operation: { entry, time: savedMicros(), ...operation } },
    undefined,
    keepalive,
  );
  if (!response || typeof response.changed !== "boolean") invalidResponse();
  return response;
}
export async function writeTaxonomyOperation(
  operation: Record<string, unknown>,
) {
  const response = await syncRequest<{ changed: boolean }>(
    "/api/v1/account/library/crdt/extension",
    { operation: { time: savedMicros(), ...operation } },
  );
  if (!response || typeof response.changed !== "boolean") invalidResponse();
  return response;
}

export function createFolder(name: string, parentId?: string | null) {
  const trimmed = name.trim();
  if (!trimmed) {
    return Promise.reject(
      new ApiError(m.library_folder_name_placeholder(), 400, "INVALID_NAME"),
    );
  }
  return writeTaxonomyOperation({
    type: "folderCreate",
    id: generateUuid(),
    name: trimmed,
    parentId: parentId ?? null,
  });
}

export function updateFolder(
  id: string,
  name: string,
  parentId?: string | null,
) {
  const trimmed = name.trim();
  if (!trimmed) {
    return Promise.reject(
      new ApiError(m.library_folder_name_placeholder(), 400, "INVALID_NAME"),
    );
  }
  return writeTaxonomyOperation({
    type: "folderUpdate",
    id,
    name: trimmed,
    ...(parentId !== undefined ? { parentId } : {}),
  });
}

export function deleteFolder(id: string) {
  return writeTaxonomyOperation({
    type: "folderDelete",
    id,
  });
}

export function createTag(name: string) {
  const trimmed = name.trim();
  if (!trimmed) {
    return Promise.reject(
      new ApiError(m.library_tag_name_placeholder(), 400, "INVALID_NAME"),
    );
  }
  return writeTaxonomyOperation({
    type: "tagCreate",
    id: generateUuid(),
    name: trimmed,
  });
}

export function updateTag(id: string, name: string) {
  const trimmed = name.trim();
  if (!trimmed) {
    return Promise.reject(
      new ApiError(m.library_tag_name_placeholder(), 400, "INVALID_NAME"),
    );
  }
  return writeTaxonomyOperation({
    type: "tagUpdate",
    id,
    name: trimmed,
  });
}

export function deleteTag(id: string) {
  return writeTaxonomyOperation({
    type: "tagDelete",
    id,
  });
}

export function setEntryFlag(
  entry: string,
  field: "is_read" | "is_starred" | "is_archived",
  value: boolean,
) {
  return writeLibraryOperation(entry, { type: "flag", field, value });
}

export function setEntryFolder(entry: string, folderId: string | null) {
  return writeLibraryOperation(entry, { type: "folder", folder: folderId });
}

export function setEntryTag(entry: string, tagId: string, enabled: boolean) {
  return writeLibraryOperation(entry, { type: "tag", tag: tagId, enabled });
}

export function saveReadingPosition(
  entry: string,
  block: number,
  text: string,
  progress: number,
  keepalive = false,
) {
  return writeLibraryOperation(
    entry,
    {
      type: "position",
      block,
      text,
      fraction: 0,
      progress,
    },
    keepalive,
  );
}

export function saveArticleNote(entry: string, text: string) {
  return writeLibraryOperation(entry, { type: "note", text });
}

export function saveHighlight(
  entry: string,
  quote: string,
  anchors: Anchor[],
  color: MarkColor = "purple",
  style: MarkStyle = "background",
) {
  return writeLibraryOperation(entry, {
    type: "highlight",
    quote,
    anchors,
    color,
    style,
  });
}

export function saveThought(
  entry: string,
  quote: string,
  anchors: Anchor[],
  text: string,
) {
  return writeLibraryOperation(entry, {
    type: "writeThought",
    quote,
    anchors,
    text,
    writer: clientId(),
  });
}

export function removeHighlight(
  entry: string,
  quote: string,
  anchors: Anchor[],
) {
  return writeLibraryOperation(entry, { type: "unhighlight", quote, anchors });
}

/**
 * 订阅 CRDT 的轻量更新通知。SSE 只负责唤醒当前查询，正文仍通过
 * 原有 extension/body 接口读取，避免把同步日志暴露给网页。
 */
export function watchLibraryEvents(onUpdate: () => void) {
  const controller = new AbortController();
  let active = true;
  const token = getSessionToken();
  const isCurrent = () =>
    active &&
    !controller.signal.aborted &&
    !!token &&
    getSessionToken() === token;

  const wait = (milliseconds: number) =>
    new Promise<void>((resolve) => {
      const finish = () => {
        window.clearTimeout(timer);
        controller.signal.removeEventListener("abort", finish);
        resolve();
      };
      const timer = window.setTimeout(finish, milliseconds);
      controller.signal.addEventListener("abort", finish, { once: true });
      if (controller.signal.aborted) finish();
    });

  const run = async () => {
    while (isCurrent()) {
      try {
        const response = await fetch("/api/v1/account/library/crdt/events", {
          headers: {
            Accept: "text/event-stream",
            Authorization: `Bearer ${token}`,
            "x-folinel-sync-version": "1",
            "x-folinel-sync-client": clientId(),
          },
          credentials: "omit",
          cache: "no-store",
          signal: controller.signal,
        });
        if (!isCurrent() || !response.ok || !response.body) {
          await response.body?.cancel();
          if (
            !isCurrent() ||
            [400, 401, 403, 404, 405, 410, 501].includes(response.status)
          )
            return;
        } else {
          const reader = response.body.getReader();
          const decoder = new TextDecoder();
          let buffer = "";
          let event = "";
          let skipLeadingLf = false;
          try {
            while (isCurrent()) {
              const chunk = await reader.read();
              if (!isCurrent() || chunk.done) break;
              let text = decoder.decode(chunk.value, { stream: true });
              if (text.length && skipLeadingLf) {
                if (text.startsWith("\n")) text = text.slice(1);
                skipLeadingLf = false;
              }
              buffer += text;
              let separator: RegExpExecArray | null;
              while ((separator = /\r\n|\r|\n/.exec(buffer))) {
                skipLeadingLf =
                  separator[0] === "\r" &&
                  separator.index === buffer.length - 1;
                const line = buffer.slice(0, separator.index);
                buffer = buffer.slice(separator.index + separator[0].length);
                if (!line) {
                  if (event === "update" && isCurrent()) onUpdate();
                  event = "";
                } else {
                  const colon = line.indexOf(":");
                  const field = colon < 0 ? line : line.slice(0, colon);
                  const value =
                    colon < 0 ? "" : line.slice(colon + 1).replace(/^ /, "");
                  if (field === "event") event = value;
                }
              }
              if (buffer.length > 65_536) throw new Error("Invalid SSE line");
            }
          } finally {
            try {
              await reader.cancel();
            } finally {
              reader.releaseLock();
            }
          }
        }
      } catch {
        // Temporary failures retry after a delay; cancellation exits the loop.
      }
      if (isCurrent()) await wait(1500);
    }
  };

  void run();
  return () => {
    active = false;
    controller.abort();
  };
}
