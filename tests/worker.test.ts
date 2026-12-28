import { afterEach, expect, spyOn, test } from "bun:test";
import worker, { type Env } from "../worker";
import { getAppUrl } from "../src/lib/site";
import {
  LOCALE_COOKIE_NAME,
  preferredLocale,
  readLocaleCookie,
} from "../src/lib/siteConfig";

const originalFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = originalFetch;
});
const request = (path: string, init?: RequestInit) =>
  new Request(`https://whispera.ink${path}`, init);
function assets(reply: (request: Request) => Response | Promise<Response>) {
  const calls: Request[] = [];
  const env: Env = {
    ASSETS: {
      async fetch(input) {
        calls.push(input);
        return reply(input);
      },
    },
  };
  return { env, calls };
}
const html = (body = "<h1>Lateron 404</h1>") =>
  new Response(body, {
    headers: { "Content-Type": "text/html; charset=utf-8" },
  });

test("官网跨站链接保留语言", () => {
  expect(getAppUrl("/login", "zh")).toBe("https://read.whispera.ink/zh/login");
  expect(getAppUrl("/checkout", "en")).toBe(
    "https://read.whispera.ink/en/checkout",
  );
});
test("Worker 匿名 GET 白名单，禁止 cookie/auth/query 及上游响应头泄漏", async () => {
  const calls: Request[] = [];
  const options: RequestInit[] = [];
  globalThis.fetch = (async (url, opts) => {
    calls.push(new Request(url, opts));
    options.push(opts ?? {});
    return Response.json(
      { data: {} },
      {
        headers: {
          "Set-Cookie": "test=value",
          Location: "https://evil.example",
          "Cache-Control": "immutable",
        },
      },
    );
  }) as typeof fetch;
  for (const path of [
    "/api/v1/pricing",
    "/api/v1/releases/latest",
    "/api/v1/site-notice",
  ]) {
    const response = await worker.fetch(
      request(`${path}?secret=1`, {
        headers: {
          Cookie: "secret=value",
          Authorization: "Bearer secret",
          Origin: "https://evil.example",
        },
      }),
    );
    expect(response.status).toBe(200);
    expect(response.headers.has("set-cookie")).toBe(false);
    expect(response.headers.has("location")).toBe(false);
    expect(response.headers.get("Cache-Control")).toBe(
      path.endsWith("releases/latest") ? "public, max-age=60" : "no-store",
    );
    expect(response.headers.get("X-Content-Type-Options")).toBe("nosniff");
    const upstream = calls.at(-1)!;
    expect(upstream.url).toBe(`https://api.whispera.ink${path}`);
    expect([...upstream.headers.keys()]).toEqual(["accept"]);
    expect(upstream.method).toBe("GET");
    // Bun 1.4.x 的 Request.credentials 反射总是 include；检查真实 fetch 参数。
    expect(options.at(-1)).toMatchObject({
      credentials: "omit",
      redirect: "error",
    });
    expect(options.at(-1)?.signal).toBeDefined();
  }
  for (const path of [
    "/api",
    "/api/auth/get-session",
    "/api/v1/pricing/",
    "/api/v1/notices",
    "/api/v1/site/notice",
    "/api/v1/site-notice/",
  ]) {
    const response = await worker.fetch(
      request(path, { headers: { Accept: "text/html" } }),
    );
    expect(response.status).toBe(404);
    expect(await response.text()).toBe("");
  }
  for (const method of ["POST", "HEAD", "OPTIONS", "PUT", "DELETE"]) {
    for (const path of ["/api/v1/pricing", "/api/v1/site-notice"]) {
      const response = await worker.fetch(request(path, { method }));
      expect(response.status).toBe(405);
      expect(response.headers.get("Allow")).toBe("GET");
    }
  }
  expect(calls).toHaveLength(3);
});
test("API 非成功/重定向/无效JSON/超时均不缓存，不透传错误", async () => {
  for (const result of [
    () => new Response("upstream secret", { status: 500 }),
    () => Response.redirect("https://evil.example", 302),
    () => new Response("not json"),
    () => {
      throw new Error("timeout");
    },
  ]) {
    globalThis.fetch = Object.assign(async () => result(), {
      preconnect: originalFetch.preconnect,
    });
    const response = await worker.fetch(request("/api/v1/pricing"));
    expect(response.status).toBe(502);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(response.headers.has("Location")).toBe(false);
    expect(await response.text()).toBe("");
  }
});
test("404 独立语言文件，真实404/noindex/nosniff，GET与HEAD一致", async () => {
  for (const method of ["GET", "HEAD"]) {
    const { env, calls } = assets(() => html());
    const response = await worker.fetch(
      request("/en/not-real?next=https://evil.example", {
        method,
        headers: {
          Accept: "text/html",
          Cookie: `${LOCALE_COOKIE_NAME}=zh`,
          Authorization: "secret",
        },
      }),
      env,
    );
    expect(response.status).toBe(404);
    expect(response.headers.get("Content-Type")).toBe(
      "text/html; charset=utf-8",
    );
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(response.headers.get("X-Robots-Tag")).toBe("noindex");
    expect(response.headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(response.headers.get("Content-Language")).toBe("en");
    expect(await response.text()).toBe(
      method === "HEAD" ? "" : "<h1>Lateron 404</h1>",
    );
    expect(calls[0].url).toBe("https://whispera.ink/en/404.html");
    expect([...calls[0].headers]).toEqual([]);
    expect(calls[0].redirect).toBe("manual");
  }
});
test("404不存在/错MIME/意外重定向时保守空404；binding错误503", async () => {
  for (const reply of [
    () => new Response(null, { status: 404 }),
    () => new Response("not HTML"),
    () => Response.redirect("https://evil.example"),
  ]) {
    const { env } = assets(reply);
    const response = await worker.fetch(
      request("/bad", { headers: { Accept: "text/html" } }),
      env,
    );
    expect(response.status).toBe(404);
    expect(response.headers.has("Location")).toBe(false);
    expect(await response.text()).toBe("");
  }
  const { env } = assets(() => {
    throw new Error("binding error");
  });
  const response = await worker.fetch(
    request("/bad", { headers: { Accept: "text/html" } }),
    env,
  );
  expect(response.status).toBe(503);
  expect(response.headers.get("Cache-Control")).toBe("no-store");
  expect((await worker.fetch(request("/en"))).status).toBe(503);
});
test("API及缺失assets没有品牌软200，旧login/library无未经确认跳转", async () => {
  const { env, calls } = assets(() => new Response(null, { status: 404 }));
  for (const path of [
    "/api/private",
    "/assets/missing.js",
    "/assets/no-extension",
    "/images/missing.png",
    "/missing.json",
    "/en/index.html",
  ]) {
    const response = await worker.fetch(
      request(path, { headers: { Accept: "text/html" } }),
      env,
    );
    expect(response.status).toBe(404);
    expect(await response.text()).toBe("");
    expect(response.headers.has("Location")).toBe(false);
  }
  expect(calls.every((call) => !call.url.endsWith("/404.html"))).toBe(true);
  const brand = assets(() => html());
  for (const path of ["/login", "/library", "/en/404", "/zh/404.html"]) {
    const response = await worker.fetch(
      request(path, { headers: { Accept: "text/html" } }),
      brand.env,
    );
    expect(response.status).toBe(404);
    expect(response.headers.has("Location")).toBe(false);
  }
  const noNav = await worker.fetch(request("/unknown"), env);
  expect(noNav.status).toBe(404);
  expect(
    (await worker.fetch(request("/en", { method: "POST" }), env)).headers.get(
      "Allow",
    ),
  ).toBe("GET, HEAD");
});
test("HTML重验证，仅hash JS/CSS immutable，static HEAD无body", async () => {
  const page = assets(() => html("<h1>Home</h1>"));
  const response = await worker.fetch(request("/en"), page.env);
  expect(response.headers.get("Cache-Control")).toBe(
    "public, max-age=0, must-revalidate",
  );
  expect(page.calls[0].url).toBe("https://whispera.ink/en/index.html");
  for (const path of [
    "/assets/index-Abc12345.js",
    "/assets/home-Abc_1234.css",
    "/images/logo.png",
    "/assets/runtime.js",
  ]) {
    const { env } = assets(
      () =>
        new Response("asset", {
          headers: {
            "Content-Type": "application/octet-stream",
            "Set-Cookie": "secret=x",
          },
        }),
    );
    const result = await worker.fetch(request(path, { method: "HEAD" }), env);
    expect(result.status).toBe(200);
    expect(result.headers.get("Cache-Control")).toBe(
      path.includes("-Abc")
        ? "public, max-age=31536000, immutable"
        : "public, max-age=0, must-revalidate",
    );
    expect(result.headers.has("Set-Cookie")).toBe(false);
    expect(await result.text()).toBe("");
  }
  const soft404 = assets(() => html());
  expect(
    (await worker.fetch(request("/assets/missing.js"), soft404.env)).status,
  ).toBe(404);
});
test("合法cookie优先，307保留query，未迁移用户保留bootstrap shell", async () => {
  const { env, calls } = assets(() => html());
  for (const method of ["GET", "HEAD"]) {
    const result = await worker.fetch(
      request("/download?next=https://evil.example", {
        method,
        headers: {
          Cookie: `${LOCALE_COOKIE_NAME}=en`,
          "Accept-Language": "zh-CN",
        },
      }),
      env,
    );
    expect(result.status).toBe(307);
    expect(result.headers.get("Location")).toBe(
      "/en/download?next=https://evil.example",
    );
    expect(result.headers.get("Vary")).toBe("Cookie, Accept-Language");
    expect(result.headers.get("Cache-Control")).toBe("no-store");
  }
  expect(calls).toHaveLength(0);
  for (const cookie of [
    "",
    `${LOCALE_COOKIE_NAME}=evil`,
    `${LOCALE_COOKIE_NAME}=en; ${LOCALE_COOKIE_NAME}=zh`,
  ]) {
    const result = await worker.fetch(
      request("/download", {
        headers: { Cookie: cookie, "Accept-Language": "en" },
      }),
      env,
    );
    expect(result.status).toBe(200);
    expect(result.headers.get("Cache-Control")).toBe("no-store");
    expect(result.headers.get("Vary")).toContain("Cookie");
  }
  const explicit = await worker.fetch(
    request("/zh/download", {
      headers: { Cookie: `${LOCALE_COOKIE_NAME}=en` },
    }),
    env,
  );
  expect(explicit.status).toBe(200);
  expect(explicit.headers.has("Location")).toBe(false);
  for (const path of [
    "//evil.example/download",
    "/%2f%2fevil.example",
    "/%5cevil.example",
  ]) {
    const result = await worker.fetch(
      request(path, { headers: { Cookie: `${LOCALE_COOKIE_NAME}=en` } }),
      env,
    );
    expect(result.status).toBe(404);
    expect(result.headers.has("Location")).toBe(false);
  }
});
test("语言选择按合法cookie和Accept-Language q值排序", async () => {
  expect(readLocaleCookie(`${LOCALE_COOKIE_NAME}=%65n`)).toBeUndefined();
  expect(preferredLocale(`${LOCALE_COOKIE_NAME}=en`, "zh;q=1,en;q=0.1")).toBe(
    "en",
  );
  expect(preferredLocale(null, "zh-CN;q=0.2, en-US;q=0.9")).toBe("en");
  expect(preferredLocale(null, "en;q=0, zh;q=0.5")).toBe("zh");
  expect(preferredLocale(null, "en;q=bogus,zh;q=0.8")).toBe("zh");
  expect(preferredLocale(null, "en;q=1.5,zh;q=1")).toBe("zh");
  expect(preferredLocale(null, "fr, en;q=0.8,zh;q=0.8")).toBe("en");
  const { env, calls } = assets(() => html());
  await worker.fetch(
    request("/unknown", {
      headers: { Accept: "text/html", "Accept-Language": "zh;q=0.1,en;q=0.8" },
    }),
    env,
  );
  expect(calls[0].url).toBe("https://whispera.ink/en/404.html");
});

test("Worker upstream is environment-configured, never visitor-selected", async () => {
  const calls: Request[] = [];
  globalThis.fetch = (async (url, opts) => {
    calls.push(new Request(url, opts));
    return Response.json({ data: { version: null, artifacts: {} } });
  }) as typeof fetch;
  const { env, calls: assetCalls } = assets(() => html());
  const response = await worker.fetch(
    request("/api/v1/releases/latest?origin=https://attacker.example", {
      headers: { "X-Forwarded-Host": "attacker.example" },
    }),
    { ...env, WEBSITE_API_ORIGIN: "https://staging-api.example/" },
  );
  expect(response.status).toBe(200);
  expect(calls).toHaveLength(1);
  expect(calls[0].url).toBe(
    "https://staging-api.example/api/v1/releases/latest",
  );
  expect([...calls[0].headers.keys()]).toEqual(["accept"]);
  expect(assetCalls).toHaveLength(0);
});

test("Worker invalid API origin fails closed without fallback or upstream requests", async () => {
  let fetches = 0;
  globalThis.fetch = Object.assign(
    async () => {
      fetches++;
      return Response.json({ data: {} });
    },
    { preconnect: originalFetch.preconnect },
  );
  const { env } = assets(() => html());
  for (const origin of [
    "",
    "http://127.0.0.1:8098",
    "http://api.example",
    "https://api.example/path",
    "https://api.example?token=secret",
    "https://user:secret@api.example",
    "https://api.example\n",
  ]) {
    const response = await worker.fetch(request("/api/v1/pricing"), {
      ...env,
      WEBSITE_API_ORIGIN: origin,
    });
    expect(response.status).toBe(503);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(await response.text()).toBe("");
  }
  expect(fetches).toBe(0);
});

test("Worker never makes private or non-cacheable release responses public", async () => {
  for (const cache of [
    "no-store",
    "public, max-age=60, NO-STORE",
    "private, max-age=60",
    'private="Set-Cookie"',
    "no-cache",
  ]) {
    globalThis.fetch = Object.assign(
      async () =>
        Response.json(
          { data: { version: null, artifacts: {} } },
          { headers: { "Cache-Control": cache } },
        ),
      { preconnect: originalFetch.preconnect },
    );
    const response = await worker.fetch(request("/api/v1/releases/latest"));
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(await response.json()).toEqual({
      data: { version: null, artifacts: {} },
    });
  }
});

test("Worker preserves null or active notice envelopes without caching either", async () => {
  for (const data of [
    null,
    { id: "n-1", message: "Maintenance", tone: "info", dismissible: true },
  ]) {
    globalThis.fetch = Object.assign(
      async () =>
        Response.json(
          { data },
          { headers: { "Cache-Control": "public, max-age=3600" } },
        ),
      { preconnect: originalFetch.preconnect },
    );
    const response = await worker.fetch(request("/api/v1/site-notice"));
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(await response.json()).toEqual({ data });
  }
});

function observableBody(init: ResponseInit = {}, onCancel = () => {}) {
  let cancellations = 0;
  let controller!: ReadableStreamDefaultController<Uint8Array>;
  const body = new ReadableStream<Uint8Array>({
    start(value) {
      controller = value;
    },
    cancel() {
      cancellations++;
      return onCancel();
    },
  });
  return {
    response: new Response(body, init),
    controller,
    cancellations: () => cancellations,
  };
}

async function promptly<T>(promise: Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error("response blocked")), 250);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

test.each([
  ["/en", "HEAD", 200, "text/html", 200],
  ["/download", "HEAD", 200, "text/html", 200],
  ["/assets/index-Abc12345.js", "HEAD", 200, "text/javascript", 200],
  ["/images/logo.png", "HEAD", 206, "image/png", 206],
  ["/en/missing", "HEAD", 200, "text/html", 404],
  ["/en", "GET", 500, "text/html", 503],
  ["/en", "GET", 302, "text/html", 503],
  ["/en", "GET", 200, "application/json", 503],
  ["/en", "GET", 200, "", 503],
  ["/en/missing", "GET", 404, "text/html", 404],
  ["/en/missing", "GET", 302, "text/html", 404],
  ["/en/missing", "GET", 200, "application/json", 404],
  ["/en/missing", "GET", 200, "", 404],
  ["/images/logo.png", "GET", 404, "image/png", 404],
  ["/images/logo.png", "GET", 500, "image/png", 503],
  ["/images/logo.png", "GET", 302, "image/png", 404],
  ["/images/logo.png", "GET", 200, "text/html", 404],
  ["/images/logo.png", "GET", 206, "text/html", 404],
  ["/api/v1/pricing", "GET", 500, "application/json", 502],
  ["/api/v1/site-notice", "GET", 401, "application/json", 502],
  ["/api/v1/releases/latest", "GET", 302, "application/json", 502],
] as const)(
  "Worker cancels discarded %s %s upstream %i %s without changing %i",
  async (path, method, status, contentType, expectedStatus) => {
    let expectedHeaders: [string, string][] | undefined;
    for (const mode of ["resolve", "reject", "pending", "throw"] as const) {
      const upstream = observableBody(
        {
          status,
          headers: {
            ...(contentType ? { "Content-Type": contentType } : {}),
            "Set-Cookie": "upstream=secret",
            "Cache-Control": "private",
          },
        },
        () => {
          if (mode === "reject")
            return Promise.reject(new Error("cleanup rejected"));
          if (mode === "pending") return new Promise<void>(() => {});
          if (mode === "throw") throw new Error("cleanup threw");
        },
      );
      const { env } = assets(() => upstream.response);
      globalThis.fetch = Object.assign(async () => upstream.response, {
        preconnect: originalFetch.preconnect,
      });
      const response = await promptly(
        worker.fetch(
          request(path, { method, headers: { Accept: "text/html" } }),
          env,
        ),
      );
      expect(upstream.cancellations()).toBe(1);
      expect(upstream.response.bodyUsed).toBe(true);
      expect(response.status).toBe(expectedStatus);
      expect(await response.text()).toBe("");
      expect(response.headers.has("Set-Cookie")).toBe(false);
      expect(response.headers.get("X-Content-Type-Options")).toBe("nosniff");
      expect(response.headers.get("Cache-Control")).toBe(
        method === "HEAD" && path === "/assets/index-Abc12345.js"
          ? "public, max-age=31536000, immutable"
          : method === "HEAD" && (path === "/en" || expectedStatus === 206)
            ? "public, max-age=0, must-revalidate"
            : "no-store",
      );
      if (path === "/en/missing") {
        expect(response.headers.get("X-Robots-Tag")).toBe("noindex");
        expect(response.headers.get("Vary")).toBe("Cookie, Accept-Language");
      }
      const headers = [...response.headers];
      expectedHeaders ??= headers;
      expect(headers).toEqual(expectedHeaders);
    }
  },
);

test("Worker preserves its outcome even if body.cancel itself throws synchronously", async () => {
  const upstream = observableBody({ status: 500 });
  const cancel = spyOn(upstream.response.body!, "cancel").mockImplementation(
    () => {
      throw new Error("synchronous cleanup failure");
    },
  );
  try {
    const { env } = assets(() => upstream.response);
    const response = await promptly(worker.fetch(request("/image.png"), env));
    expect(cancel).toHaveBeenCalledTimes(1);
    expect(response.status).toBe(503);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(await response.text()).toBe("");
  } finally {
    cancel.mockRestore();
  }
});

test.each([
  ["/en", "text/html", 200, 200, "public, max-age=0, must-revalidate"],
  ["/download", "text/html", 200, 200, "no-store"],
  ["/en/missing", "text/html", 200, 404, "no-store"],
  [
    "/assets/index-Abc12345.js",
    "text/javascript",
    200,
    200,
    "public, max-age=31536000, immutable",
  ],
  ["/image.png", "image/png", 206, 206, "public, max-age=0, must-revalidate"],
] as const)(
  "Worker forwards the complete live GET stream for %s",
  async (path, contentType, status, expectedStatus, cache) => {
    const upstream = observableBody({
      status,
      headers: { "Content-Type": contentType, "Set-Cookie": "secret=x" },
    });
    const { env } = assets(() => upstream.response);
    const response = await promptly(
      worker.fetch(request(path, { headers: { Accept: "text/html" } }), env),
    );
    expect(response.status).toBe(expectedStatus);
    expect(response.headers.get("Cache-Control")).toBe(cache);
    expect(response.headers.has("Set-Cookie")).toBe(false);
    expect(upstream.cancellations()).toBe(0);
    const reader = response.body!.getReader();
    try {
      // Feed later chunks only after forwarding, detecting eager draining/truncation.
      const bytes = new TextEncoder().encode("first—正文🙂last");
      for (const chunk of [
        bytes.slice(0, 7),
        bytes.slice(7, 13),
        bytes.slice(13),
      ]) {
        upstream.controller.enqueue(chunk);
        expect(await promptly(reader.read())).toEqual({
          value: chunk,
          done: false,
        });
        expect(upstream.cancellations()).toBe(0);
      }
      upstream.controller.close();
      expect((await promptly(reader.read())).done).toBe(true);
      expect(upstream.cancellations()).toBe(0);
    } finally {
      reader.releaseLock();
    }
  },
);

test("Worker consumes successful API JSON completely without cancelling it", async () => {
  const upstream = observableBody({
    headers: { "Content-Type": "application/json", "Cache-Control": "private" },
  });
  globalThis.fetch = Object.assign(async () => upstream.response, {
    preconnect: originalFetch.preconnect,
  });
  const pending = worker.fetch(request("/api/v1/releases/latest"));
  for (const chunk of ['{"data":', '{"version":"正文🙂"}}']) {
    upstream.controller.enqueue(new TextEncoder().encode(chunk));
    await Promise.resolve();
    expect(upstream.cancellations()).toBe(0);
  }
  upstream.controller.close();
  const response = await promptly(pending);
  expect(response.status).toBe(200);
  expect(response.headers.get("Cache-Control")).toBe("no-store");
  expect(await response.json()).toEqual({ data: { version: "正文🙂" } });
  expect(upstream.cancellations()).toBe(0);
});

test.each(["before fetch", "during fetch", "during JSON"] as const)(
  "Worker forwards caller abort %s to the public API without exposing the reason",
  async (phase) => {
    const caller = new AbortController();
    const reason = new Error("private caller abort reason");
    let upstreamSignal: AbortSignal | null | undefined;
    let started!: () => void;
    const ready = new Promise<void>((resolve) => {
      started = resolve;
    });
    globalThis.fetch = Object.assign(
      async (_input: string | URL | Request, init?: RequestInit) => {
        upstreamSignal = init?.signal;
        started();
        expect(upstreamSignal).toBeDefined();
        return new Promise<Response>((resolve, reject) => {
          const upstream = observableBody();
          const abort = () => {
            if (phase === "during JSON")
              upstream.controller.error(upstreamSignal!.reason);
            else reject(upstreamSignal!.reason);
          };
          if (upstreamSignal!.aborted) abort();
          else upstreamSignal!.addEventListener("abort", abort, { once: true });
          if (phase === "during JSON") resolve(upstream.response);
        });
      },
      { preconnect: originalFetch.preconnect },
    );
    if (phase === "before fetch") caller.abort(reason);
    const pending = worker.fetch(
      request("/api/v1/pricing", { signal: caller.signal }),
    );
    await ready;
    if (phase === "during JSON") await Promise.resolve();
    if (phase !== "before fetch") caller.abort(reason);
    expect(upstreamSignal!.aborted).toBe(true);
    expect(upstreamSignal!.reason).toBe(reason);
    const response = await promptly(pending);
    expect(response.status).toBe(502);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(await response.text()).toBe("");
  },
);

test("Worker retains the eight-second API timeout alongside caller cancellation", async () => {
  const timeout = new AbortController();
  const timeoutSignal = spyOn(AbortSignal, "timeout").mockReturnValue(
    timeout.signal,
  );
  const caller = new AbortController();
  let upstreamSignal: AbortSignal | null | undefined;
  globalThis.fetch = Object.assign(
    async (_input: string | URL | Request, init?: RequestInit) => {
      upstreamSignal = init?.signal;
      return new Promise<Response>((_, reject) => {
        upstreamSignal!.addEventListener(
          "abort",
          () => reject(upstreamSignal!.reason),
          { once: true },
        );
      });
    },
    { preconnect: originalFetch.preconnect },
  );
  try {
    const pending = worker.fetch(
      request("/api/v1/pricing", { signal: caller.signal }),
    );
    expect(timeoutSignal).toHaveBeenCalledTimes(1);
    expect(timeoutSignal).toHaveBeenCalledWith(8000);
    const reason = new DOMException("timed out", "TimeoutError");
    timeout.abort(reason);
    expect(upstreamSignal!.aborted).toBe(true);
    expect(upstreamSignal!.reason).toBe(reason);
    expect(caller.signal.aborted).toBe(false);
    const response = await promptly(pending);
    expect(response.status).toBe(502);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(await response.text()).toBe("");
  } finally {
    timeoutSignal.mockRestore();
  }
});
