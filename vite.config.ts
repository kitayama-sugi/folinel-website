import { paraglideVitePlugin } from "@inlang/paraglide-js";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import tailwindcss from "@tailwindcss/vite";
import viteReact from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { apiProxyOrigin } from "./scripts/dev-proxy.ts";

const apiTarget = process.env.WEBSITE_API_PROXY ?? "http://127.0.0.1:8098";

const LOCALES = ["zh", "en"] as const;
const CANONICAL_ROUTES = [
  "/",
  "/download",
  "/pricing",
  "/support",
  "/login",
  "/extension-authorize",
  "/register",
  "/forgot-password",
  "/account",
  "/library",
  "/terms",
  "/privacy",
  "/refund",
] as const;

const PRERENDER_PAGES = [
  ...CANONICAL_ROUTES.map((path) => ({ path })),
  ...LOCALES.flatMap((locale) =>
    CANONICAL_ROUTES.map((route) => ({
      path: route === "/" ? `/${locale}` : `/${locale}${route}`,
    })),
  ),
];

export default defineConfig({
  plugins: [
    paraglideVitePlugin({
      project: "./project.inlang",
      outdir: "./src/paraglide",
      outputStructure: "locale-modules",
      emitTsDeclarations: true,
    }),
    tanstackStart({
      pages: PRERENDER_PAGES,
      prerender: {
        enabled: true,
        autoStaticPathsDiscovery: false,
        crawlLinks: false,
        concurrency: 4,
        failOnError: true,
      },
    }),
    tailwindcss(),
    viteReact(),
  ],
  server: {
    port: 3000,
    proxy: {
      "/api": {
        target: apiTarget,
        changeOrigin: true,
        configure(proxy) {
          proxy.on("proxyReq", (proxyRequest, request) => {
            const origin = apiProxyOrigin(
              request.headers.origin,
              request.headers.host,
              apiTarget,
            );
            if (origin) proxyRequest.setHeader("Origin", origin);
          });
        },
      },
    },
  },
});
