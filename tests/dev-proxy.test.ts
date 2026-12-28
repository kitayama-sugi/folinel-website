import { expect, test } from "bun:test";
import { EventEmitter } from "node:events";
import type { IncomingMessage, ServerResponse } from "node:http";
import type { ProxyOptions } from "vite";
import {
  apiProxyOrigin,
  PUBLIC_API_PROXY_PATTERN,
  publicApiProxy,
} from "../scripts/dev-proxy";
import {
  PUBLIC_API_ENDPOINTS,
  publicApiOrigin,
} from "../src/lib/publicApiConfig";

test("only this Vite server's own HTTP origin is mapped to the upstream API", () => {
  const upstream = "http://127.0.0.1:8787";
  expect(
    apiProxyOrigin("http://localhost:3000", "localhost:3000", upstream),
  ).toBe(upstream);
  expect(
    apiProxyOrigin("http://127.0.0.1:13000", "127.0.0.1:13000", upstream),
  ).toBe(upstream);
  expect(
    apiProxyOrigin("https://attacker.example", "localhost:3000", upstream),
  ).toBe("https://attacker.example");
  expect(
    apiProxyOrigin(
      "http://localhost:3000.attacker.example",
      "localhost:3000",
      upstream,
    ),
  ).toBe("http://localhost:3000.attacker.example");
  expect(
    apiProxyOrigin("http://localhost:3001", "localhost:3000", upstream),
  ).toBe("http://localhost:3001");
  expect(apiProxyOrigin(undefined, "localhost:3000", upstream)).toBeUndefined();
});

test("static image references resolve to the committed public assets", async () => {
  const root = new URL("../", import.meta.url);
  for await (const file of new Bun.Glob("src/**/*.{ts,tsx}").scan({
    cwd: root.pathname,
  })) {
    const source = await Bun.file(new URL(file, root)).text();
    for (const match of source.matchAll(/["'](\/images\/[^"']+)["']/g)) {
      if (match[1].includes("preview-light.png")) continue;
      expect(await Bun.file(new URL(`public${match[1]}`, root)).exists()).toBe(
        true,
      );
    }
  }
});

test("API origins are validated without repairing unsafe deployment values", () => {
  expect(publicApiOrigin("https://API.example:443/")).toBe(
    "https://api.example",
  );
  for (const origin of [
    "http://localhost:8787",
    "http://127.0.0.1:8787",
    "http://[::1]:8787",
  ]) {
    expect(publicApiOrigin(origin, { allowLocalHttp: true })).toBe(origin);
    expect(() => publicApiOrigin(origin)).toThrow("HTTPS API origin");
  }
  for (const origin of [
    "",
    "https://api.example/v1",
    "https://api.example?token=secret",
    "https://api.example?",
    "https://api.example/#fragment",
    "https://api.example#",
    "https://user:secret@api.example",
    "https://api.example\\path",
    "https:////api.example",
    "https://api.example/../",
    " https://api.example",
    "https://api.example\n",
    "http://api.example",
    "http://localhost.attacker.example",
    "//api.example",
  ]) {
    expect(() => publicApiOrigin(origin)).toThrow("HTTPS API origin");
    expect(() => publicApiProxy(origin)).toThrow("HTTPS API origin");
  }
});

test("development proxy accepts only public GET paths and discards query strings", () => {
  const pattern = new RegExp(PUBLIC_API_PROXY_PATTERN);
  const options = publicApiProxy("http://127.0.0.1:8787/");
  expect(options.target).toBe("http://127.0.0.1:8787");
  expect(options.followRedirects).toBe(false);
  expect(options.proxyTimeout).toBe(8000);
  expect(PUBLIC_API_ENDPOINTS.notice).toBe("/api/v1/site-notice");
  for (const path of Object.values(PUBLIC_API_ENDPOINTS)) {
    expect(pattern.test(path)).toBe(true);
    expect(pattern.test(`${path}?secret=1`)).toBe(true);
    expect(options.rewrite?.(`${path}?secret=1`)).toBe(path);
  }
  for (const path of [
    "/api/v1/pricing/",
    "/api/v1/pricing/../admin/site-settings",
    "/api/v1/pricing-extra",
    "/api/v1/releases/latest/other",
    "/api/v1/site/notice",
    "/api/v1/site-notice/",
    "/api/v1/site-notice-extra",
    "/api/v1/admin/site-settings",
  ])
    expect(pattern.test(path)).toBe(false);
  for (const method of ["GET", "HEAD", "POST", "PUT", "DELETE", "OPTIONS"]) {
    expect(
      options.bypass?.(
        { method } as IncomingMessage,
        {} as ServerResponse,
        options,
      ),
    ).toBe(method === "GET" ? undefined : false);
  }
});

test("development proxy strips visitor credentials and upstream cookie/redirect headers", () => {
  const options = publicApiProxy("http://127.0.0.1:8787");
  const proxy = new EventEmitter();
  type ProxyServer = Parameters<NonNullable<ProxyOptions["configure"]>>[0];
  options.configure?.(proxy as ProxyServer, options);
  const headers = new Headers({
    Host: "127.0.0.1:8787",
    Cookie: "session=secret",
    Authorization: "Bearer secret",
    "X-Forwarded-Host": "attacker.example",
    "If-None-Match": "private-validator",
    Accept: "text/html",
  });
  proxy.emit(
    "proxyReq",
    {
      getHeaderNames: () => [...headers.keys()],
      removeHeader: (name: string) => headers.delete(name),
      setHeader: (name: string, value: string) => headers.set(name, value),
    },
    { headers: { origin: "http://localhost:3000", host: "localhost:3000" } },
  );
  expect(Object.fromEntries(headers)).toEqual({
    accept: "application/json",
    host: "127.0.0.1:8787",
    origin: "http://127.0.0.1:8787",
  });
  const response: { headers: IncomingMessage["headers"] } = {
    headers: {
      "set-cookie": ["session=upstream"],
      location: "https://untrusted.example",
      "cache-control": "public, max-age=3600",
      "content-type": "application/json",
    },
  };
  proxy.emit("proxyRes", response);
  expect(response.headers).toEqual({
    "cache-control": "no-store",
    "content-type": "application/json",
    "x-content-type-options": "nosniff",
  });
});
