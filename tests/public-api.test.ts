import { afterEach, expect, test } from "bun:test";
import { apiRequest } from "../src/lib/api";
const originalFetch = globalThis.fetch;
const originalWarn = console.warn;
afterEach(() => {
  globalThis.fetch = originalFetch;
  console.warn = originalWarn;
});

test("public API diagnostics contain only error category/status, never payload or query", async () => {
  const warnings: unknown[][] = [];
  console.warn = (...args) => {
    warnings.push(args);
  };
  globalThis.fetch = Object.assign(
    async () => new Response("secret payload", { status: 502 }),
    { preconnect: originalFetch.preconnect },
  );
  await expect(
    apiRequest("/api/v1/pricing?private=secret", {}),
  ).rejects.toMatchObject({ kind: "http", status: 502 });
  expect(warnings).toEqual([
    ["[Lateron public API]", { kind: "http", status: 502 }],
  ]);
  expect(JSON.stringify(warnings)).not.toContain("secret");
});

test("invalid JSON is reported as unavailable, caller cancellation stays cancellation", async () => {
  console.warn = () => {};
  globalThis.fetch = Object.assign(
    async () => new Response("<html>not JSON</html>"),
    { preconnect: originalFetch.preconnect },
  );
  await expect(apiRequest("/api/v1/releases/latest", {})).rejects.toMatchObject(
    { kind: "invalid" },
  );
  const controller = new AbortController();
  const reason = new Error("caller cancelled");
  controller.abort(reason);
  const warnings: unknown[] = [];
  console.warn = (...args) => {
    warnings.push(args);
  };
  globalThis.fetch = Object.assign(
    async () => {
      throw reason;
    },
    { preconnect: originalFetch.preconnect },
  );
  await expect(
    apiRequest("/api/v1/releases/latest", { signal: controller.signal }),
  ).rejects.toBe(reason);
  expect(warnings).toHaveLength(0);
  await expect(apiRequest("https://api.example/a", {})).rejects.toThrow(
    "local API path",
  );
});
