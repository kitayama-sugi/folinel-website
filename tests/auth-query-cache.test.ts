import { expect, test } from "bun:test";
import { QueryClient } from "@tanstack/react-query";
import {
  isPrivateQuery,
  isRetiredPrivateQuery,
} from "../src/features/auth/queryCache";
import {
  sessionRevision,
  setSessionToken,
  subscribeSession,
} from "../src/features/auth/session";
import { apiRequest } from "../src/lib/api";

function createClient() {
  return new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  });
}

test("private query matching includes bodies, not similarly named or public queries", () => {
  for (const queryKey of [
    ["account", "session", 1],
    ["library", 1],
    ["library-body", 1, "body"],
  ]) {
    expect(isPrivateQuery({ queryKey })).toBe(true);
  }
  for (const queryKey of [
    [],
    ["slots", "pricing"],
    ["library-public"],
    ["accounting"],
  ]) {
    expect(isPrivateQuery({ queryKey })).toBe(false);
  }
});

test("retirement uses each family's revision, not the body key", () => {
  const client = createClient();
  const oldKeys = [
    ["account", "session", 1],
    ["library", 1],
    ["library-body", 1, 2],
  ];
  const retained = [
    ["account", "session", 2],
    ["library", 2],
    ["library-body", 2, "body"],
    ["slots", "pricing"],
  ];
  try {
    for (const queryKey of [...oldKeys, ...retained])
      client.setQueryData(queryKey, "cached");
    client.removeQueries({
      predicate: (query) => isRetiredPrivateQuery(query, 2),
    });
    for (const key of oldKeys) expect(client.getQueryData(key)).toBeUndefined();
    for (const key of retained) expect(client.getQueryData(key)).toBe("cached");
  } finally {
    client.clear();
  }
});

test("private cancellation aborts a body request and late results cannot cross revisions", async () => {
  const client = createClient();
  let signal!: AbortSignal;
  let resolve!: (value: string) => void;
  const oldKey = ["library-body", 1, "same-body"];
  const currentKey = ["library-body", 2, "same-body"];
  try {
    client.setQueryData(["slots", "pricing"], "public");
    const request = client
      .fetchQuery({
        queryKey: oldKey,
        queryFn: (context) => {
          signal = context.signal;
          return new Promise<string>((done) => {
            resolve = done;
          });
        },
      })
      .catch(() => undefined);
    await client.cancelQueries({ predicate: isPrivateQuery });
    expect(signal.aborted).toBe(true);
    client.removeQueries({ predicate: isPrivateQuery });
    client.setQueryData(currentKey, "current");
    resolve("late private body");
    await request;
    expect(client.getQueryData(oldKey)).toBeUndefined();
    expect(client.getQueryData(currentKey)).toBe("current");
    expect(client.getQueryData(["slots", "pricing"])).toBe("public");
  } finally {
    client.clear();
  }
});

test("session changes and a 401 retire old bodies while preserving public caches", async () => {
  const originalWindow = Object.getOwnPropertyDescriptor(globalThis, "window");
  const originalFetch = globalThis.fetch;
  Object.defineProperty(globalThis, "window", {
    configurable: true,
    value: {},
  });
  const client = createClient();
  setSessionToken("first");
  const first = sessionRevision();
  const stop = subscribeSession(() => {
    client.removeQueries({
      predicate: (query) => isRetiredPrivateQuery(query, sessionRevision()),
    });
  });
  try {
    client.setQueryData(["slots", "pricing"], "public");
    client.setQueryData(["library-body", first, "body"], "first private body");
    client.setQueryData(["library-body", first + 1, "body"], "next body");
    setSessionToken("second");
    expect(
      client.getQueryData(["library-body", first, "body"]),
    ).toBeUndefined();
    const second = sessionRevision();
    expect(client.getQueryData(["library-body", second, "body"])).toBe(
      "next body",
    );
    globalThis.fetch = (async () =>
      Response.json(
        { error: { code: "UNAUTHORIZED" } },
        { status: 401 },
      )) as typeof fetch;
    await expect(
      apiRequest("/api/test", { authenticated: true }),
    ).rejects.toMatchObject({ status: 401 });
    expect(
      client.getQueryData(["library-body", second, "body"]),
    ).toBeUndefined();
    expect(client.getQueryData(["slots", "pricing"])).toBe("public");
  } finally {
    stop();
    setSessionToken(null);
    client.clear();
    globalThis.fetch = originalFetch;
    if (originalWindow)
      Object.defineProperty(globalThis, "window", originalWindow);
    else Reflect.deleteProperty(globalThis, "window");
  }
});
