import {
  DEFAULT_PUBLIC_API_ORIGIN,
  PUBLIC_API_ENDPOINTS,
  publicApiOrigin,
} from "./src/lib/publicApiConfig.ts";
import {
  isSiteLocale,
  localizedPath,
  notFoundAssetPath,
  preferredLocale,
  PUBLIC_CANONICAL_ROUTES,
  readLocaleCookie,
  stripLocalePrefix,
} from "./src/lib/siteConfig.ts";

export interface Env {
  ASSETS: { fetch(request: Request): Promise<Response> };
  WEBSITE_API_ORIGIN?: string;
  WEBSITE_PREVIEW?: string;
}
const publicApiPaths: ReadonlySet<string> = new Set(
  Object.values(PUBLIC_API_ENDPOINTS),
);
const publicPages: ReadonlySet<string> = new Set(PUBLIC_CANONICAL_ROUTES);
const REVALIDATE = "public, max-age=0, must-revalidate";
const VARY_LOCALE = "Cookie, Accept-Language";

function empty(status: number, extra: Record<string, string> = {}) {
  return new Response(null, {
    status,
    headers: {
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      ...extra,
    },
  });
}
function redirect(location: string, vary = false) {
  // All callers supply paths constructed from allowlisted routes/locales, never user URLs.
  return empty(307, {
    Location: location,
    ...(vary ? { Vary: VARY_LOCALE } : {}),
  });
}
function discardBody(response: Response) {
  try {
    // Only for bodies we will not read or forward. A slow/failed cancellation
    // must not delay the response or replace its original outcome.
    void response.body?.cancel().catch(() => {});
  } catch {
    // Cleanup is best-effort, including synchronous stream failures.
  }
}
function withHeaders(response: Response, method: string, cache: string) {
  const headers = new Headers(response.headers);
  headers.set("Cache-Control", cache);
  headers.set("X-Content-Type-Options", "nosniff");
  headers.delete("Set-Cookie");
  if (method === "HEAD") discardBody(response);
  return new Response(method === "HEAD" ? null : response.body, {
    status: response.status,
    headers,
  });
}
async function publicApi(request: Request, pathname: string, env?: Env) {
  if (request.method !== "GET") return empty(405, { Allow: "GET" });
  let origin: string;
  try {
    origin = publicApiOrigin(
      env?.WEBSITE_API_ORIGIN ?? DEFAULT_PUBLIC_API_ORIGIN,
    );
  } catch {
    return empty(503);
  }
  try {
    // Anonymous allowlisted GET only. No visitor cookie/auth/query or upstream redirects.
    const response = await fetch(`${origin}${pathname}`, {
      method: "GET",
      credentials: "omit",
      headers: { Accept: "application/json" },
      redirect: "error",
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(8000)]),
    });
    if (response.ok) {
      const upstreamCache = response.headers.get("Cache-Control") ?? "";
      const privateResponse = /(?:^|,)\s*(?:no-store|no-cache|private)\b/i.test(
        upstreamCache,
      );
      return Response.json(await response.json(), {
        headers: {
          // Do not turn an upstream no-store/private response into a public cache entry.
          // This is HTTP freshness only, not an implementation of edge caching.
          "Cache-Control":
            pathname !== PUBLIC_API_ENDPOINTS.releases || privateResponse
              ? "no-store"
              : "public, max-age=60",
          "X-Content-Type-Options": "nosniff",
        },
      });
    }
    discardBody(response);
  } catch {
    // Fail closed; the caller presents unavailable data. Never cache upstream errors.
  }
  return empty(502);
}
async function brandedNotFound(request: Request, env: Env, url: URL) {
  const prefix = url.pathname.split("/")[1];
  const locale = isSiteLocale(prefix)
    ? prefix
    : preferredLocale(
        request.headers.get("Cookie"),
        request.headers.get("Accept-Language"),
      );
  // Fetch a fixed file, not the requested path. No cookies, queries or redirect following.
  const asset = await env.ASSETS.fetch(
    new Request(new URL(notFoundAssetPath(locale), url.origin), {
      redirect: "manual",
    }),
  );
  if (
    asset.status !== 200 ||
    !asset.headers.get("Content-Type")?.toLowerCase().startsWith("text/html")
  ) {
    discardBody(asset);
    return empty(404, { "X-Robots-Tag": "noindex", Vary: VARY_LOCALE });
  }
  if (request.method === "HEAD") discardBody(asset);
  return new Response(request.method === "HEAD" ? null : asset.body, {
    status: 404,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "Content-Language": locale,
      "X-Content-Type-Options": "nosniff",
      "X-Robots-Tag": "noindex",
      Vary: VARY_LOCALE,
    },
  });
}

const siteWorker = {
  async fetch(request: Request, env?: Env): Promise<Response> {
    const url = new URL(request.url);
    const { pathname } = url;
    if (/\/\/|%2f|%5c|%00/i.test(pathname)) return empty(404);
    if (publicApiPaths.has(pathname)) return publicApi(request, pathname, env);
    if (pathname === "/api" || pathname.startsWith("/api/")) return empty(404);
    if (request.method !== "GET" && request.method !== "HEAD")
      return empty(405, { Allow: "GET, HEAD" });
    const prefix = pathname.split("/")[1];
    const route = stripLocalePrefix(pathname);
    if (route === "/api" || route.startsWith("/api/")) return empty(404);
    const knownPage = publicPages.has(route);
    if (knownPage && !isSiteLocale(prefix)) {
      const saved = readLocaleCookie(request.headers.get("Cookie"));
      if (saved)
        return redirect(
          localizedPath(route, saved) + url.search + url.hash,
          true,
        );
      // The edge cannot see legacy localStorage. Keep the default prerendered bootstrap
      // shell on first visit, so an existing saved preference beats browser language.
      // After client migration has set a valid cookie, subsequent visits use the 307 above.
    } else if (knownPage && pathname.endsWith("/")) {
      return redirect(pathname.replace(/\/+$/, "") + url.search + url.hash);
    }
    if (!env?.ASSETS) return empty(503);
    try {
      if (knownPage) {
        // html_handling:none makes this exact lookup predictable and prevents fallback 200s.
        const file = (pathname.replace(/\/+$/, "") || "") + "/index.html";
        const asset = await env.ASSETS.fetch(
          new Request(new URL(file, url.origin), { redirect: "manual" }),
        );
        if (
          asset.status !== 200 ||
          !asset.headers
            .get("Content-Type")
            ?.toLowerCase()
            .startsWith("text/html")
        ) {
          discardBody(asset);
          return empty(503);
        }
        const migrationShell = !isSiteLocale(prefix);
        const result = withHeaders(
          asset,
          request.method,
          migrationShell ? "no-store" : REVALIDATE,
        );
        if (migrationShell) result.headers.set("Vary", VARY_LOCALE);
        return result;
      }
      const is404Page =
        isSiteLocale(prefix) && (route === "/404" || route === "/404.html");
      const assetLike =
        /\.[^/]+\/?$/.test(pathname) ||
        /^\/(?:assets|images|fonts)(?:\/|$)/.test(route);
      if (assetLike && !is404Page) {
        // Raw HTML aliases are not public routes. Missing assets must never get a branded 200.
        if (/\.html?$/i.test(pathname)) return empty(404);
        const asset = await env.ASSETS.fetch(
          new Request(request, { redirect: "manual" }),
        );
        if (
          asset.status !== 200 &&
          asset.status !== 206 &&
          asset.status !== 304
        ) {
          discardBody(asset);
          return empty(asset.status >= 500 ? 503 : 404);
        }
        if (
          asset.headers
            .get("Content-Type")
            ?.toLowerCase()
            .startsWith("text/html")
        ) {
          discardBody(asset);
          return empty(404);
        }
        const hashed = /^\/assets\/.+-[A-Za-z0-9_-]{8,}\.(?:js|css)$/.test(
          pathname,
        );
        return withHeaders(
          asset,
          request.method,
          hashed ? "public, max-age=31536000, immutable" : REVALIDATE,
        );
      }
      if (
        is404Page ||
        request.headers.get("Accept")?.toLowerCase().includes("text/html") ||
        request.headers.get("Sec-Fetch-Mode") === "navigate"
      ) {
        return await brandedNotFound(request, env, url);
      }
      return empty(404);
    } catch {
      return empty(503);
    }
  },
};

export default {
  async fetch(request: Request, env?: Env): Promise<Response> {
    if (env?.WEBSITE_PREVIEW !== "true") return siteWorker.fetch(request, env);

    // 只有部署配置可开启预览；不从访客的 Host、请求头或查询参数推断。
    const { pathname } = new URL(request.url);
    const readable = request.method === "GET" || request.method === "HEAD";
    let response: Response;
    if (readable && pathname === "/robots.txt") {
      response = new Response(
        request.method === "HEAD" ? null : "User-agent: *\nDisallow: /\n",
        {
          headers: {
            "Content-Type": "text/plain; charset=utf-8",
            "Cache-Control": "no-store",
            "X-Content-Type-Options": "nosniff",
          },
        },
      );
    } else if (readable && pathname === "/sitemap.xml") {
      response = empty(404);
    } else {
      response = await siteWorker.fetch(request, env);
    }
    // 包括错误、重定向与静态资源；沿用原状态、缓存和 API 权限边界。
    const headers = new Headers(response.headers);
    headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers,
    });
  },
};
