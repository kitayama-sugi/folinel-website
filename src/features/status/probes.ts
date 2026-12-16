import { useQuery } from "@tanstack/react-query";
export const base = "/api/v1/diagnostics";
export const targets = {
  ping: "网站网关",
  api: "账号服务",
  sync: "同步服务",
  "download/1": "下载 1 KB",
  "download/16": "下载 16 KB",
  "download/64": "下载 64 KB",
  "download/512": "下载 512 KB",
  upload: "上传 64 KB",
} as const;
export type Target = keyof typeof targets;
export const keys = Object.keys(targets) as Target[];
export const requestOptions = {
  cache: "no-store",
  credentials: "omit",
  redirect: "error",
} as const;
export const post = (body: unknown) => ({
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify(body),
});
async function read<T>(path: string, signal: AbortSignal): Promise<T> {
  const response = await fetch(`${base}/${path}`, {
    ...requestOptions,
    signal: AbortSignal.any([signal, AbortSignal.timeout(8000)]),
  });
  if (!response.ok) throw Error("服务暂不可达");
  const { data } = await response.json();
  if (!data) throw Error("返回格式错误");
  return data;
}
export function useConfig() {
  return useQuery({
    queryKey: ["config"],
    queryFn: ({ signal }) =>
      read<{
        page: boolean;
        enabled: boolean;
        sse: boolean;
        activeUntil: string | null;
      }>("config", signal),
    retry: false,
    refetchInterval: 10000,
    enabled: typeof window !== "undefined",
  });
}
export function useHealth(enabled: boolean) {
  return useQuery({
    queryKey: ["health"],
    queryFn: ({ signal }) =>
      read<{ api: boolean; sync: boolean }>("status", signal),
    retry: false,
    refetchInterval: 30000,
    enabled,
  });
}
export type Sample = { at: string; ms: number | null; error?: string };
export async function measure(
  target: Target,
  signal: AbortSignal,
): Promise<Sample> {
  const start = performance.now(),
    at = new Date().toISOString();
  const timeout = AbortSignal.timeout(10000);
  try {
    const response = await fetch(`${base}/${target}`, {
      ...requestOptions,
      ...(target === "upload" ? post({ payload: "x".repeat(65536) }) : {}),
      signal: AbortSignal.any([signal, timeout]),
    });
    if (!response.ok) return { at, ms: null, error: `HTTP ${response.status}` };
    const bytes = await response.arrayBuffer();
    const ms = Number((performance.now() - start).toFixed(1));
    if (target.startsWith("download/")) {
      if (
        bytes.byteLength !== Number(target.split("/")[1]) * 1024 ||
        !response.headers
          .get("content-type")
          ?.startsWith("application/octet-stream")
      )
        throw Error();
    } else {
      const text = new TextDecoder().decode(bytes);
      if (target === "ping") {
        if (text !== "ok") throw Error();
      } else {
        const { data } = JSON.parse(text);
        if (target === "upload" ? data?.bytes !== 65536 : data?.status !== "ok")
          throw Error();
      }
    }
    return { at, ms };
  } catch {
    return { at, ms: null, error: timeout.aborted ? "超时" : "连接或响应异常" };
  }
}
export function delay(ms: number, signal: AbortSignal) {
  return new Promise<void>((resolve) => {
    function done() {
      clearTimeout(timer);
      signal.removeEventListener("abort", done);
      resolve();
    }
    const timer = setTimeout(done, ms);
    if (signal.aborted) done();
    else signal.addEventListener("abort", done, { once: true });
  });
}
export function summarize(samples: Sample[]) {
  const times = samples
    .flatMap((s) => (s.ms === null ? [] : [s.ms]))
    .sort((a, b) => a - b);
  const failed = samples.length - times.length;
  return {
    count: samples.length,
    failed,
    average: times.length
      ? Number((times.reduce((a, b) => a + b, 0) / times.length).toFixed(1))
      : null,
    p95: times[Math.ceil(times.length * 0.95) - 1] ?? null,
    failureRate: samples.length
      ? Number(((100 * failed) / samples.length).toFixed(2))
      : null,
  };
}
