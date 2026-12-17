import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import tailwindcss from "@tailwindcss/vite";
import viteReact from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { apiProxyOrigin } from "./scripts/dev-proxy.ts";

const apiTarget = process.env.WEBSITE_API_PROXY ?? "http://127.0.0.1:8098";

export default defineConfig({
  plugins: [
    tanstackStart({
      prerender: {
        enabled: true,
        crawlLinks: true,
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
