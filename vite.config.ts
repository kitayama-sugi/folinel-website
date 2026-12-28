import { paraglideVitePlugin } from "@inlang/paraglide-js";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import tailwindcss from "@tailwindcss/vite";
import viteReact from "@vitejs/plugin-react";
import { defineConfig, type UserConfig } from "vite";
import {
  PUBLIC_API_PROXY_PATTERN,
  publicApiProxy,
} from "./scripts/dev-proxy.ts";
import { PRERENDER_PAGES, resolveAppOrigin } from "./src/lib/siteConfig.ts";

const apiTarget = process.env.WEBSITE_API_PROXY ?? "http://127.0.0.1:8787";
const prerenderConcurrency = Number(process.env.PRERENDER_CONCURRENCY ?? 1);
if (!Number.isInteger(prerenderConcurrency) || prerenderConcurrency < 1) {
  throw new Error("PRERENDER_CONCURRENCY must be a positive integer");
}

export default defineConfig(({ command }): UserConfig => ({
  define: {
    __SITE_BUILD_YEAR__: JSON.stringify(new Date().getUTCFullYear()),
    __SITE_APP_ORIGIN__: JSON.stringify(
      resolveAppOrigin(
        process.env.WEBSITE_APP_ORIGIN ??
          (command === "serve" ? "http://localhost:3001" : undefined),
        { allowLocalHttp: command === "serve" },
      ),
    ),
  },
  plugins: [
    paraglideVitePlugin({
      project: "./project.inlang",
      outdir: "./src/paraglide",
      outputStructure:
        command === "build" ? "message-modules" : "locale-modules",
      emitTsDeclarations: true,
    }),
    tanstackStart({
      pages: PRERENDER_PAGES,
      prerender: {
        enabled: true,
        autoStaticPathsDiscovery: false,
        crawlLinks: false,
        concurrency: prerenderConcurrency,
        failOnError: true,
      },
    }),
    tailwindcss(),
    viteReact(),
  ],
  server: {
    port: 3000,
    strictPort: true,
    proxy: {
      [PUBLIC_API_PROXY_PATTERN]: publicApiProxy(apiTarget),
    },
  },
}));
