import { defineConfig } from "@playwright/test";
import { join } from "node:path";

export default defineConfig({
  testDir: "./e2e",
  testMatch: "**/*.pw.ts", // Keep browser suites out of Bun's unit-test discovery.
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 30_000,
  expect: { timeout: 5_000 },
  outputDir: process.env.PI_SCRATCH_DIR
    ? join(process.env.PI_SCRATCH_DIR, "website-performance")
    : "test-results",
  reporter: "list",
  use: {
    baseURL: "http://127.0.0.1:4175",
    browserName: "chromium",
    viewport: { width: 1280, height: 820 },
    locale: "en-US",
    colorScheme: "light",
    reducedMotion: "reduce",
    trace: "retain-on-failure",
  },
  webServer: {
    command: "bun scripts/serve-performance.mjs",
    url: "http://127.0.0.1:4175/en",
    reuseExistingServer: false,
    timeout: 10_000,
  },
});
