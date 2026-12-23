// After `bun run build`: bun scripts/check-library.ts (CHROME_BIN overrides google-chrome).
// Serve only the production library and its assets on an ephemeral loopback port.
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve, sep } from "node:path";

const root = resolve(import.meta.dir, "../dist/client");
const scenario = await Bun.file(
  join(import.meta.dir, "library-scenario.js"),
).text();
for (const [language, width] of [
  ["en", 1280],
  ["zh", 390],
] as const) {
  const html = await Bun.file(
    join(root, language, "library/index.html"),
  ).text();
  const profile = await mkdtemp(join(tmpdir(), "lateron-browser-"));
  const result = Promise.withResolvers<string>();
  const server = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    async fetch(request) {
      const url = new URL(request.url);
      if (url.pathname === "/")
        return new Response(
          `<iframe width="${width}" height="820" src="/${language}/library"></iframe>`,
          { headers: { "Content-Type": "text/html" } },
        );
      if (url.pathname === `/${language}/library`)
        return new Response(
          html.replace("<head>", () => `<head><script>${scenario}</script>`),
          { headers: { "Content-Type": "text/html" } },
        );
      if (url.pathname === "/result" && request.method === "POST") {
        result.resolve(await request.text());
        return new Response(null, { status: 204 });
      }
      const filePath = resolve(root, "." + url.pathname);
      if (!filePath.startsWith(root + sep))
        return new Response(null, { status: 404 });
      const file = Bun.file(filePath);
      return (await file.exists())
        ? new Response(file)
        : new Response(null, { status: 404 });
    },
  });
  const timeout = setTimeout(
    () => result.reject(new Error(`Timed out: ${language}`)),
    30000,
  );
  try {
    const browser = Bun.spawn(
      [
        process.env.CHROME_BIN ?? "google-chrome",
        "--headless",
        "--disable-background-networking",
        "--no-first-run",
        `--user-data-dir=${profile}`,
        server.url.href,
      ],
      { stderr: "ignore" },
    );
    try {
      const report = await Promise.race([
        result.promise,
        browser.exited.then((code) => {
          throw new Error(`Chrome exited with code ${code}`);
        }),
      ]);
      console.log(language, width, report);
      if (!JSON.parse(report).ok) throw new Error("Library browser regression");
    } finally {
      browser.kill();
      await browser.exited;
    }
  } finally {
    clearTimeout(timeout);
    server.stop(true);
    await rm(profile, { recursive: true, force: true, maxRetries: 3 });
  }
}
