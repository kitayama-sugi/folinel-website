import { afterEach, expect, test, spyOn } from "bun:test";
import { measure, summarize, delay } from "../src/features/status/probes";
const nativeFetch = globalThis.fetch;
const signal = new AbortController().signal;
afterEach(() => {
  globalThis.fetch = nativeFetch;
});
test("失败不按零延迟计入 P95 和平均值", () => {
  const samples = Array.from({ length: 100 }, (_, i) => ({
    at: "",
    ms: i + 1,
  }));
  expect(summarize([...samples, { at: "", ms: null }])).toEqual({
    average: 50.5,
    count: 101,
    failed: 1,
    p95: 95,
    failureRate: 0.99,
  });
  expect(summarize([]).failureRate).toBeNull();
  expect(summarize([{ at: "", ms: null }]).p95).toBeNull();
});
test("单次下载仅读取选中目标，校验完整长度", async () => {
  const fetch = spyOn(globalThis, "fetch")
    .mockResolvedValueOnce(
      new Response(new Uint8Array(1024), {
        headers: { "content-type": "application/octet-stream" },
      }),
    )
    .mockResolvedValueOnce(
      new Response(new Uint8Array(99), {
        headers: { "content-type": "application/octet-stream" },
      }),
    );
  expect((await measure("download/1", signal)).ms).toBeNumber();
  expect(fetch.mock.calls[0][0]).toBe("/api/v1/diagnostics/download/1");
  expect(fetch.mock.calls[0][1]).toMatchObject({
    credentials: "omit",
    cache: "no-store",
  });
  expect((await measure("download/1", signal)).ms).toBeNull();
  expect(fetch).toHaveBeenCalledTimes(2);
});
test("限流只发一次，不自动重试", async () => {
  const fetch = spyOn(globalThis, "fetch").mockResolvedValueOnce(
    new Response(null, { status: 429 }),
  );
  expect((await measure("sync", signal)).error).toBe("HTTP 429");
  expect(fetch).toHaveBeenCalledTimes(1);
});
test("手动停止立刻结束等待", async () => {
  const controller = new AbortController();
  const waiting = delay(30000, controller.signal);
  controller.abort();
  await waiting;
});
