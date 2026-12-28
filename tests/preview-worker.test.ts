import { afterEach, expect, test } from "bun:test";
import worker, { type Env } from "../worker";

const root = new URL("../", import.meta.url);
const originalFetch = globalThis.fetch;
const noIndex = "noindex, nofollow, noarchive";
afterEach(() => {
  globalThis.fetch = originalFetch;
});
const request = (path: string, init?: RequestInit) =>
  new Request(`https://whispera.ink${path}`, init);
function preview() {
  const calls: string[] = [];
  const env: Env = {
    WEBSITE_PREVIEW: "true",
    WEBSITE_API_ORIGIN: "https://api.whispera.ink",
    ASSETS: {
      async fetch(input) {
        const path = new URL(input.url).pathname;
        calls.push(path);
        if (path.endsWith(".html"))
          return new Response("<h1>预览内容</h1>", {
            headers: { "Content-Type": "text/html; charset=utf-8" },
          });
        if (path === "/assets/index-Abc12345.js")
          return new Response("asset", {
            headers: { "Content-Type": "text/javascript" },
          });
        return new Response(null, { status: 404 });
      },
    },
  };
  return { env, calls };
}

test("预览配置独立指定测试上游和构建，正式门禁不变", async () => {
  const config = Bun.JSONC.parse(
    await Bun.file(new URL("wrangler.preview.jsonc", root)).text(),
  );
  const production = Bun.JSONC.parse(
    await Bun.file(new URL("wrangler.jsonc", root)).text(),
  );
  const { scripts } = await Bun.file(new URL("package.json", root)).json();
  const common = {
    name: "lateron-website",
    main: "worker.ts",
    routes: [{ pattern: "whispera.ink", custom_domain: true }],
    assets: {
      directory: "./dist/client",
      binding: "ASSETS",
      run_worker_first: true,
      html_handling: "none",
      not_found_handling: "none",
    },
  };
  expect(config).toMatchObject({
    ...common,
    build: { command: "bun run build:preview" },
    vars: {
      WEBSITE_PREVIEW: "true",
      WEBSITE_API_ORIGIN: "https://api.whispera.ink",
    },
  });
  expect(scripts["build:preview"]).toBe(
    "WEBSITE_APP_ORIGIN=https://read.whispera.ink bun run build",
  );
  expect(production).not.toHaveProperty("vars.WEBSITE_PREVIEW");
  expect(production).toMatchObject({
    ...common,
    build: { command: "bun run build:release" },
  });
  expect(scripts["build:release"]).toBe(
    "bun run build && bun run check:release",
  );
});

test("本次公开部署显式关闭预览、保留草稿与默认内容门禁", async () => {
  const config = Bun.JSONC.parse(
    await Bun.file(new URL("wrangler.public-draft.jsonc", root)).text(),
  );
  const production = Bun.JSONC.parse(
    await Bun.file(new URL("wrangler.jsonc", root)).text(),
  );
  const { scripts } = await Bun.file(new URL("package.json", root)).json();
  expect(config).toMatchObject({
    name: "lateron-website",
    main: "worker.ts",
    compatibility_date: "2026-01-01",
    routes: [{ pattern: "whispera.ink", custom_domain: true }],
    build: { command: "bun run build" },
    vars: {
      WEBSITE_PREVIEW: "false",
      WEBSITE_API_ORIGIN: "https://api.whispera.ink",
    },
    assets: {
      directory: "./dist/client",
      binding: "ASSETS",
      run_worker_first: true,
      html_handling: "none",
      not_found_handling: "none",
    },
  });
  expect(production).toMatchObject({
    build: { command: "bun run build:release" },
  });
  expect(scripts["build:release"]).toBe(
    "bun run build && bun run check:release",
  );
});

test("预览页面、跳转、资源、错误和 HEAD 均禁止索引，状态与缓存不变", async () => {
  const { env } = preview();
  for (const [path, status] of [
    ["/en", 200],
    ["/en/", 307],
    ["/assets/index-Abc12345.js", 200],
    ["/assets/missing.js", 404],
    ["/api/auth/get-session", 404],
    ["/missing-page", 404],
  ] as const) {
    for (const method of ["GET", "HEAD"]) {
      const response = await worker.fetch(
        request(path, { method, headers: { Accept: "text/html" } }),
        env,
      );
      expect(response.status).toBe(status);
      expect(response.headers.get("X-Robots-Tag")).toBe(noIndex);
      if (method === "HEAD") expect(await response.text()).toBe("");
      if (path.endsWith("Abc12345.js"))
        expect(response.headers.get("Cache-Control")).toContain("immutable");
    }
  }
  const result = await worker.fetch(request("/en", { method: "POST" }), env);
  expect(result.status).toBe(405);
  expect(result.headers.get("X-Robots-Tag")).toBe(noIndex);
  expect(result.headers.get("Allow")).toBe("GET, HEAD");
});

test("预览 robots 禁止抓取且 sitemap 返回404，不读取正式爬虫资源", async () => {
  const { env, calls } = preview();
  for (const method of ["GET", "HEAD"]) {
    const robots = await worker.fetch(request("/robots.txt", { method }), env);
    expect(robots.status).toBe(200);
    expect(robots.headers.get("Content-Type")).toBe(
      "text/plain; charset=utf-8",
    );
    expect(robots.headers.get("Cache-Control")).toBe("no-store");
    expect(robots.headers.get("X-Robots-Tag")).toBe(noIndex);
    expect(await robots.text()).toBe(
      method === "HEAD" ? "" : "User-agent: *\nDisallow: /\n",
    );
    const sitemap = await worker.fetch(
      request("/sitemap.xml", { method }),
      env,
    );
    expect(sitemap.status).toBe(404);
    expect(sitemap.headers.get("X-Robots-Tag")).toBe(noIndex);
    expect(await sitemap.text()).toBe("");
  }
  expect(calls).toEqual([]);
  expect(
    (await worker.fetch(request("/robots.txt", { method: "POST" }), env))
      .status,
  ).toBe(405);
});

test("正式配置不受预览抓取限制，访客不能用请求头开启预览", async () => {
  const env: Env = {
    WEBSITE_PREVIEW: "false",
    ASSETS: {
      async fetch() {
        return new Response("original crawler asset");
      },
    },
  };
  for (const path of ["/robots.txt", "/sitemap.xml"]) {
    const response = await worker.fetch(
      request(path, { headers: { WEBSITE_PREVIEW: "true" } }),
      env,
    );
    expect(response.status).toBe(200);
    expect(response.headers.has("X-Robots-Tag")).toBe(false);
    expect(await response.text()).toBe("original crawler asset");
  }
});

test("预览 API 仍只转发匿名公开 GET 到固定上游", async () => {
  const { env } = preview();
  const calls: Request[] = [];
  globalThis.fetch = (async (url, init) => {
    calls.push(new Request(url, init));
    return Response.json({ data: null });
  }) as typeof fetch;
  const response = await worker.fetch(
    request("/api/v1/site-notice?upstream=evil", {
      headers: { Cookie: "secret=value", Authorization: "Bearer secret" },
    }),
    env,
  );
  expect(response.status).toBe(200);
  expect(response.headers.get("X-Robots-Tag")).toBe(noIndex);
  expect(await response.json()).toEqual({ data: null });
  expect(calls).toHaveLength(1);
  expect(calls[0].url).toBe("https://api.whispera.ink/api/v1/site-notice");
  expect([...calls[0].headers.keys()]).toEqual(["accept"]);
  expect(
    (
      await worker.fetch(
        request("/api/v1/site-notice", { method: "POST" }),
        env,
      )
    ).status,
  ).toBe(405);
  expect(
    (await worker.fetch(request("/api/v1/account/library/sync/access"), env))
      .status,
  ).toBe(404);
  expect(calls).toHaveLength(1);
});

test("预览上游错误和资源异常也禁止索引，不泄露错误内容", async () => {
  const { env } = preview();
  globalThis.fetch = Object.assign(
    async () => {
      throw new Error("private upstream error");
    },
    { preconnect: originalFetch.preconnect },
  );
  env.ASSETS.fetch = async () => {
    throw new Error("private asset error");
  };
  for (const [path, status] of [
    ["/api/v1/site-notice", 502],
    ["/en", 503],
  ] as const) {
    const response = await worker.fetch(request(path), env);
    expect(response.status).toBe(status);
    expect(response.headers.get("X-Robots-Tag")).toBe(noIndex);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(await response.text()).toBe("");
  }
});
