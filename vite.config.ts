import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import tailwindcss from "@tailwindcss/vite";
import viteReact from "@vitejs/plugin-react";
import { defineConfig } from "vite";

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
  server: { port: 3000, proxy: { "/api": "http://127.0.0.1:8098" } },
});
