import { afterEach, beforeEach, expect, test } from "bun:test";
import { setSessionToken } from "../src/features/auth/session";
import {
  createFolder,
  createLibraryLoader,
  createTag,
  deleteFolder,
  deleteTag,
  isContentAddressedBodyKey,
  loadArticleBody,
  loadLibrary,
  removeHighlight,
  saveArticleNote,
  saveHighlight,
  saveReadingPosition,
  saveThought,
  setEntryFlag,
  setEntryFolder,
  setEntryTag,
  updateFolder,
  updateTag,
} from "../src/features/library/api";
import { resolveArticleBodyFetchPlan } from "../src/features/library/reader/useArticleBody";

const originalFetch = globalThis.fetch;
const originalWindow = Object.getOwnPropertyDescriptor(globalThis, "window");
const calls: Array<{ path: string; init: RequestInit }> = [];
const entry = {
  id: "entry-1",
  canonical_url: "https://example.com/article",
  title: "Article",
  author: "Author",
  summary: "Summary",
  kind: "article",
  saved_at: 1700000000,
  updated_at: 1700000000,
  is_read: 0,
  is_starred: 1,
  is_archived: 0,
};
const anchor = { block: 0, text: "Hello world", start: 0, end: 5 };
const raw = {
  entry,
  content: { body_key: "body-1", result_json: '{"publishedAt":"2026-01-01"}' },
  marks: [
    {
      id: "mark-1",
      quote: "Hello",
      color: "purple",
      style: "background",
      has_highlight: 1,
      note: "Thought",
      anchors_json: JSON.stringify([anchor]),
      created_at: 1,
    },
  ],
};
let snapshot: unknown;
let body: unknown;
let writeResponse: Response;

beforeEach(() => {
  const storage = new Map<string, string>();
  const provider = {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => {
      storage.set(key, value);
    },
    removeItem: (key: string) => {
      storage.delete(key);
    },
  };
  Object.defineProperty(globalThis, "window", {
    configurable: true,
    value: {
      localStorage: provider,
      sessionStorage: provider,
      location: { href: "http://localhost/en/library" },
    },
  });
  setSessionToken("library-test-token");
  calls.length = 0;
  snapshot = { version: "1", articles: [raw] };
  body = { key: "body-1", markdown: "Hello world" };
  writeResponse = Response.json({ changed: true });
  globalThis.fetch = (async (
    input: string | URL | Request,
    init?: RequestInit,
  ) => {
    const path = String(input);
    calls.push({ path, init: init ?? {} });
    if (path.endsWith("/body/get")) return Response.json(body);
    if (JSON.parse(String(init?.body)).reader) return Response.json(snapshot);
    return writeResponse.clone();
  }) as typeof fetch;
});

afterEach(() => {
  setSessionToken(null);
  globalThis.fetch = originalFetch;
  if (originalWindow)
    Object.defineProperty(globalThis, "window", originalWindow);
  else Reflect.deleteProperty(globalThis, "window");
});

test("library loads authenticated snapshot without eagerly fetching article bodies", async () => {
  const result = await loadLibrary();
  expect(result.version).toBe("1");
  expect(result.articles[0].entry).toMatchObject({
    is_read: false,
    is_starred: true,
    is_archived: false,
  });
  expect(result.articles[0].marks[0]).toMatchObject({
    has_highlight: true,
    anchors: [anchor],
  });
  expect(result.articles[0].markdown).toBe("");
  expect(result.articles[0].metadata).toEqual({ publishedAt: "2026-01-01" });
  expect(calls).toHaveLength(1);
  expect(calls[0]!.path).toBe("/api/v1/account/library/crdt/extension");
  expect(calls[0]!.init.method).toBe("POST");
  expect(calls[0]!.init.headers).toMatchObject({
    Authorization: "Bearer library-test-token",
    "x-folinel-sync-version": "1",
  });
  expect(
    new Headers(calls[0]!.init.headers).get("x-folinel-sync-client"),
  ).toBeTruthy();
  expect(calls[0]!.init.credentials).toBe("omit");
  expect(calls[0]!.init.cache).toBe("no-store");
});

test("empty library succeeds without fetching bodies", async () => {
  snapshot = { version: "1", articles: [] };
  expect((await loadLibrary()).articles).toEqual([]);
  expect(calls).toHaveLength(1);
});

const digest = (i: number) => `s1:${i.toString(16).padStart(64, "0")}`;
function libraryRows(count: number) {
  return Array.from({ length: count }, (_, i) => ({
    ...raw,
    entry: { ...entry, id: `entry-${i}` },
    content: { ...raw.content, body_key: digest(i) },
  }));
}

test("multi-article snapshot refresh makes zero body/get requests and pins session", async () => {
  const rows = libraryRows(23);
  const loader = createLibraryLoader();
  const fetchedBodies: string[] = [];
  globalThis.fetch = (async (url, init) => {
    if (!String(url).endsWith("/body/get"))
      return Response.json({ version: "1", articles: rows });
    const { key } = JSON.parse(String(init?.body));
    fetchedBodies.push(key);
    return Response.json({ key, markdown: key });
  }) as typeof fetch;

  const result = await loader();
  expect(result.articles).toHaveLength(rows.length);
  expect(result.articles.every((a) => a.markdown === "")).toBe(true);
  expect(fetchedBodies).toEqual([]);

  await loader();
  expect(fetchedBodies).toEqual([]);

  setSessionToken("different");
  await expect(loader()).rejects.toMatchObject({ name: "AbortError" });
  expect(fetchedBodies).toEqual([]);
});

test("loadArticleBody fetches a single article body on demand with sync headers", async () => {
  const markdown = await loadArticleBody("body-1");
  expect(markdown).toBe("Hello world");
  expect(calls).toHaveLength(1);
  expect(calls[0]!.path).toBe("/api/v1/account/library/crdt/body/get");
  expect(JSON.parse(String(calls[0]!.init.body))).toEqual({ key: "body-1" });
  expect(calls[0]!.init.headers).toMatchObject({
    Authorization: "Bearer library-test-token",
    "x-folinel-sync-version": "1",
  });
  expect(isContentAddressedBodyKey(digest(1))).toBe(true);
  expect(isContentAddressedBodyKey(`p1:${"a".repeat(64)}`)).toBe(true);
  expect(isContentAddressedBodyKey("mutable")).toBe(false);
});

test("resolveArticleBodyFetchPlan skips fetch for inline markdown or unauthenticated preview", () => {
  expect(
    resolveArticleBodyFetchPlan(
      { markdown: "", content: { body_key: digest(1), result_json: "{}" } },
      true,
    ),
  ).toEqual({
    hasInlineMarkdown: false,
    bodyKey: digest(1),
    shouldFetch: true,
    immutable: true,
  });
  expect(
    resolveArticleBodyFetchPlan(
      { markdown: "", content: { body_key: "mutable-key", result_json: "{}" } },
      true,
    ),
  ).toEqual({
    hasInlineMarkdown: false,
    bodyKey: "mutable-key",
    shouldFetch: true,
    immutable: false,
  });
  expect(
    resolveArticleBodyFetchPlan(
      {
        markdown: "# Preview body",
        content: { body_key: "preview-body-1", result_json: "{}" },
      },
      false,
    ),
  ).toEqual({
    hasInlineMarkdown: true,
    bodyKey: "preview-body-1",
    shouldFetch: false,
    immutable: false,
  });
  expect(
    resolveArticleBodyFetchPlan(
      { markdown: "", content: { body_key: digest(2), result_json: "{}" } },
      false,
    ),
  ).toEqual({
    hasInlineMarkdown: false,
    bodyKey: digest(2),
    shouldFetch: false,
    immutable: true,
  });
});

test("page lifecycle saves request keepalive without changing the position payload", async () => {
  await saveReadingPosition("entry-1", 2, "words", 0.5, true);
  expect(calls[0]!.init.keepalive).toBe(true);
  expect(JSON.parse(String(calls[0]!.init.body)).operation).toMatchObject({
    type: "position",
    block: 2,
    text: "words",
    progress: 0.5,
  });
});

test("loadLibrary preserves article order without fetching bodies", async () => {
  snapshot = {
    version: "1",
    articles: ["a", "b", "c"].map((id) => ({
      ...raw,
      entry: { ...entry, id },
      content: { ...raw.content, body_key: id === "b" ? "other" : "shared" },
    })),
  };
  const { articles } = await loadLibrary();
  expect(
    articles.map(({ entry: item, content, markdown }) => [
      item.id,
      content.body_key,
      markdown,
    ]),
  ).toEqual([
    ["a", "shared", ""],
    ["b", "other", ""],
    ["c", "shared", ""],
  ]);
  expect(calls.filter((c) => c.path.endsWith("/body/get"))).toHaveLength(0);
});

for (const invalid of [
  null,
  {},
  { version: "1", articles: {} },
  { version: "1", articles: [null] },
  { version: "1", folders: {} },
  { version: "1", tags: [null] },
  { version: "1", entry_folders: [1] },
  { version: "1", entry_tags: [[{}]] },
  { version: "1", articles: [{ ...raw, note: { body: 17 } }] },
  { version: "1", articles: [{ ...raw, position: { progress: "oops" } }] },
  {
    version: "1",
    articles: [{ ...raw, entry: { ...entry, canonical_url: "not-a-url" } }],
  },
  {
    version: "1",
    articles: [
      { ...raw, entry: { ...entry, canonical_url: "javascript:alert(1)" } },
    ],
  },
  {
    version: "1",
    articles: [{ ...raw, content: { ...raw.content, result_json: "invalid" } }],
  },
  {
    version: "1",
    articles: [{ ...raw, content: { ...raw.content, result_json: "null" } }],
  },
  {
    version: "1",
    articles: [
      { ...raw, marks: [{ ...raw.marks[0], anchors_json: "[null]" }] },
    ],
  },
  {
    version: "1",
    articles: [
      {
        ...raw,
        marks: [
          {
            ...raw.marks[0],
            anchors_json: JSON.stringify([{ ...anchor, end: 100 }]),
          },
        ],
      },
    ],
  },
]) {
  test(`malformed library response is rejected: ${JSON.stringify(invalid)}`, async () => {
    snapshot = invalid;
    await expect(loadLibrary()).rejects.toMatchObject({
      code: "INVALID_RESPONSE",
    });
  });
}

test("loadArticleBody requires matching key and Markdown string", async () => {
  await expect(loadArticleBody("")).rejects.toMatchObject({
    code: "INVALID_RESPONSE",
  });
  for (const invalid of [
    null,
    {},
    { key: "other", markdown: "private" },
    { key: "body-1", markdown: 1 },
  ]) {
    body = invalid;
    await expect(loadArticleBody("body-1")).rejects.toMatchObject({
      code: "INVALID_RESPONSE",
    });
  }
});

test("query cancellation and session changes reach loadArticleBody", async () => {
  const controller = new AbortController();
  let bodySignal: AbortSignal | null | undefined;
  globalThis.fetch = (async (
    input: string | URL | Request,
    init?: RequestInit,
  ) => {
    expect(String(input)).toEndWith("/body/get");
    bodySignal = init?.signal;
    return new Promise<Response>((_, reject) => {
      bodySignal?.addEventListener("abort", () => reject(bodySignal?.reason), {
        once: true,
      });
      controller.abort(new Error("cancelled body"));
    });
  }) as typeof fetch;
  await expect(loadArticleBody("body-1", controller.signal)).rejects.toThrow(
    "cancelled body",
  );
  expect(bodySignal?.aborted).toBe(true);

  globalThis.fetch = (async () => {
    setSessionToken("switched-session");
    return Response.json({ key: "body-1", markdown: "stale" });
  }) as typeof fetch;
  await expect(loadArticleBody("body-1")).rejects.toMatchObject({
    name: "AbortError",
  });
});

test("no account means no snapshot, body, or write request", async () => {
  setSessionToken(null);
  await expect(loadLibrary()).rejects.toMatchObject({ status: 401 });
  await expect(loadArticleBody("body-1")).rejects.toMatchObject({
    status: 401,
  });
  await expect(saveArticleNote(entry.id, "note")).rejects.toMatchObject({
    status: 401,
  });
  expect(calls).toHaveLength(0);
});

test("write helpers use explicit operations and increasing microsecond times", async () => {
  await setEntryFlag(entry.id, "is_archived", true);
  await saveArticleNote(entry.id, "note");
  await saveReadingPosition(entry.id, 0, anchor.text, 0.5);
  await saveHighlight(entry.id, "Hello", [anchor]);
  await saveThought(entry.id, "Hello", [anchor], "thought");
  const operations = calls.map(
    ({ init }) => JSON.parse(String(init.body)).operation,
  );
  expect(operations.map((operation) => operation.type)).toEqual([
    "flag",
    "note",
    "position",
    "highlight",
    "writeThought",
  ]);
  expect(operations[0]).toMatchObject({
    entry: entry.id,
    field: "is_archived",
    value: true,
  });
  expect(operations[2]).toMatchObject({
    block: 0,
    text: anchor.text,
    fraction: 0,
    progress: 0.5,
  });
  expect(operations[3]).toMatchObject({
    quote: "Hello",
    anchors: [anchor],
    color: "purple",
    style: "background",
  });
  for (let index = 1; index < operations.length; index++)
    expect(operations[index].time).toBeGreaterThan(operations[index - 1].time);
});

test("writes reject failed and malformed responses without retrying", async () => {
  writeResponse = Response.json(
    { error: { code: "RATE_LIMITED", message: "wait" } },
    { status: 429 },
  );
  await expect(saveArticleNote(entry.id, "note")).rejects.toMatchObject({
    code: "RATE_LIMITED",
  });
  expect(calls).toHaveLength(1);
  writeResponse = Response.json({});
  await expect(saveArticleNote(entry.id, "note")).rejects.toMatchObject({
    code: "INVALID_RESPONSE",
  });
  expect(calls).toHaveLength(2);
});

test("folder and tag write helpers send expected taxonomy CRDT operations", async () => {
  await createFolder("  Reading  ");
  await createFolder("Essays", "folder-root");
  await updateFolder("folder-1", "Renamed", "folder-root");
  await deleteFolder("folder-1");
  await createTag("  Design ");
  await updateTag("tag-1", "Systems");
  await deleteTag("tag-1");

  const operations = calls.map(
    ({ init }) => JSON.parse(String(init.body)).operation,
  );
  expect(operations.map((operation) => operation.type)).toEqual([
    "folderCreate",
    "folderCreate",
    "folderUpdate",
    "folderDelete",
    "tagCreate",
    "tagUpdate",
    "tagDelete",
  ]);
  expect(operations[0]).toMatchObject({ name: "Reading", parentId: null });
  expect(typeof operations[0].id).toBe("string");
  expect(operations[1]).toMatchObject({
    name: "Essays",
    parentId: "folder-root",
  });
  expect(operations[2]).toMatchObject({
    id: "folder-1",
    name: "Renamed",
    parentId: "folder-root",
  });
  expect(operations[3]).toMatchObject({ id: "folder-1" });
  expect(operations[4]).toMatchObject({ name: "Design" });
  expect(typeof operations[4].id).toBe("string");
  expect(operations[5]).toMatchObject({ id: "tag-1", name: "Systems" });
  expect(operations[6]).toMatchObject({ id: "tag-1" });

  await expect(createFolder("   ")).rejects.toMatchObject({
    code: "INVALID_NAME",
  });
  await expect(createTag("")).rejects.toMatchObject({
    code: "INVALID_NAME",
  });
});

test("entry folder and tag assignment helpers emit expected CRDT operations", async () => {
  await setEntryFolder(entry.id, "folder-1");
  await setEntryFolder(entry.id, null);
  await setEntryTag(entry.id, "tag-1", true);
  await setEntryTag(entry.id, "tag-1", false);

  const operations = calls.map(
    ({ init }) => JSON.parse(String(init.body)).operation,
  );
  expect(operations).toHaveLength(4);
  expect(operations[0]).toMatchObject({
    entry: entry.id,
    type: "folder",
    folder: "folder-1",
  });
  expect(operations[1]).toMatchObject({
    entry: entry.id,
    type: "folder",
    folder: null,
  });
  expect(operations[2]).toMatchObject({
    entry: entry.id,
    type: "tag",
    tag: "tag-1",
    enabled: true,
  });
  expect(operations[3]).toMatchObject({
    entry: entry.id,
    type: "tag",
    tag: "tag-1",
    enabled: false,
  });
});

test("highlight style and unhighlight helpers emit expected CRDT operations", async () => {
  await saveHighlight(entry.id, "Hello", [anchor], "blue", "underline");
  await saveHighlight(entry.id, "Hello", [anchor], "green", "wavy");
  await removeHighlight(entry.id, "Hello", [anchor]);

  const operations = calls.map(
    ({ init }) => JSON.parse(String(init.body)).operation,
  );
  expect(operations).toHaveLength(3);
  expect(operations[0]).toMatchObject({
    entry: entry.id,
    type: "highlight",
    quote: "Hello",
    anchors: [anchor],
    color: "blue",
    style: "underline",
  });
  expect(operations[1]).toMatchObject({
    entry: entry.id,
    type: "highlight",
    quote: "Hello",
    anchors: [anchor],
    color: "green",
    style: "wavy",
  });
  expect(operations[2]).toMatchObject({
    entry: entry.id,
    type: "unhighlight",
    quote: "Hello",
    anchors: [anchor],
  });
});

test("taxonomy ID generation falls back cleanly when crypto.randomUUID is unavailable", async () => {
  const originalCrypto = Object.getOwnPropertyDescriptor(globalThis, "crypto");
  Object.defineProperty(globalThis, "crypto", {
    value: {
      getRandomValues: (bytes: Uint8Array) => {
        for (let i = 0; i < bytes.length; i += 1)
          bytes[i] = (i * 17 + 3) & 0xff;
        return bytes;
      },
    },
    configurable: true,
  });
  try {
    await createFolder("Mobile LAN");
    await createTag("Offline");
    const operations = calls.map(
      ({ init }) => JSON.parse(String(init.body)).operation,
    );
    const uuidV4 =
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
    expect(operations[0].id).toMatch(uuidV4);
    expect(operations[1].id).toMatch(uuidV4);
  } finally {
    if (originalCrypto) {
      Object.defineProperty(globalThis, "crypto", originalCrypto);
    }
  }
});
