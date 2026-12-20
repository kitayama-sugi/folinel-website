import { ApiError, apiRequest } from "../../lib/api";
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

function clientId() {
  if (syncClient) return syncClient;
  const key = "lateron.website.sync-client.v1";
  try {
    const stored = window.localStorage.getItem(key);
    if (stored) return (syncClient = stored);
    syncClient = crypto.randomUUID();
    window.localStorage.setItem(key, syncClient);
  } catch {
    syncClient = crypto.randomUUID();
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
) {
  return (
    await apiRequest<T>(path, {
      method: "POST",
      body,
      authenticated: true,
      syncClient: clientId(),
      signal,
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

export async function loadLibrary(
  signal?: AbortSignal,
): Promise<LibrarySnapshot> {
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
  const rawArticles = source.articles ?? [];
  const articles = await Promise.all(
    rawArticles.map(async (raw) => {
      signal?.throwIfAborted();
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
        if (
          !["https:", "http:"].includes(new URL(entry.canonical_url).protocol)
        )
          return invalidResponse();
      } catch {
        return invalidResponse();
      }
      const metadata = parseJson(content.result_json);
      if (!isRecord(metadata)) return invalidResponse();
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
      const body = await syncRequest<{ key: string; markdown: string }>(
        "/api/v1/account/library/crdt/body/get",
        { key: content.body_key },
        signal,
      );
      if (
        !body ||
        body.key !== content.body_key ||
        typeof body.markdown !== "string"
      )
        return invalidResponse();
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
        markdown: body.markdown,
        metadata,
      };
    }),
  );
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
) {
  const response = await syncRequest<{ changed: boolean }>(
    "/api/v1/account/library/crdt/extension",
    { operation: { entry, time: savedMicros(), ...operation } },
  );
  if (!response || typeof response.changed !== "boolean") invalidResponse();
  return response;
}

export function setEntryFlag(
  entry: string,
  field: "is_read" | "is_starred" | "is_archived",
  value: boolean,
) {
  return writeLibraryOperation(entry, { type: "flag", field, value });
}

export function saveReadingPosition(
  entry: string,
  block: number,
  text: string,
  progress: number,
) {
  return writeLibraryOperation(entry, {
    type: "position",
    block,
    text,
    fraction: 0,
    progress,
  });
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
