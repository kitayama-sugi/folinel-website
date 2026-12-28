import type { ProxyOptions } from "vite";
import {
  PUBLIC_API_ENDPOINTS,
  publicApiOrigin,
} from "../src/lib/publicApiConfig.ts";

export const PUBLIC_API_PROXY_PATTERN = `^(?:${Object.values(
  PUBLIC_API_ENDPOINTS,
)
  .map((path) => path.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
  .join("|")})(?:\\?.*)?$`;

// Map only requests originating at this Vite server, never arbitrary origins.
export function apiProxyOrigin(
  origin: string | undefined,
  host: string | undefined,
  target: string,
) {
  return origin && host && origin === `http://${host}`
    ? new URL(target).origin
    : origin;
}

export function publicApiProxy(target: string): ProxyOptions {
  const upstream = publicApiOrigin(target, { allowLocalHttp: true });
  return {
    target: upstream,
    changeOrigin: true,
    followRedirects: false,
    proxyTimeout: 8000,
    rewrite: (path) => path.split("?")[0],
    // Vite returns 404 for false: non-GET requests never reach the public upstream.
    bypass: (request) => (request.method === "GET" ? undefined : false),
    configure(proxy) {
      proxy.on("proxyReq", (proxyRequest, request) => {
        // Keep only the generated Host, not visitor cookies/auth/forwarding headers.
        for (const name of proxyRequest.getHeaderNames()) {
          if (name.toLowerCase() !== "host") proxyRequest.removeHeader(name);
        }
        proxyRequest.setHeader("Accept", "application/json");
        const origin = apiProxyOrigin(
          request.headers.origin,
          request.headers.host,
          upstream,
        );
        if (origin) proxyRequest.setHeader("Origin", origin);
      });
      proxy.on("proxyRes", (response) => {
        delete response.headers["set-cookie"];
        delete response.headers.location;
        response.headers["cache-control"] = "no-store";
        response.headers["x-content-type-options"] = "nosniff";
      });
    },
  };
}
