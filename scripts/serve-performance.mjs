// Local production adapter: exercise the real Worker, never proxy live APIs.
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import worker from "../worker.ts";

const root = resolve(
  fileURLToPath(new URL("../dist/client/", import.meta.url)),
);
const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".txt": "text/plain; charset=utf-8",
  ".xml": "application/xml",
};
const env = {
  ASSETS: {
    async fetch(request) {
      try {
        const pathname = decodeURIComponent(new URL(request.url).pathname);
        const file = resolve(root, `.${pathname}`);
        if (!file.startsWith(root + sep) || !(await stat(file)).isFile())
          return new Response(null, { status: 404 });
        const body = await readFile(file);
        return new Response(request.method === "HEAD" ? null : body, {
          headers: {
            "Content-Type": types[extname(file)] ?? "application/octet-stream",
            "Content-Length": String(body.length),
          },
        });
      } catch {
        return new Response(null, { status: 404 });
      }
    },
  },
};
const server = createServer(async (incoming, outgoing) => {
  try {
    const url = new URL(incoming.url ?? "/", "http://127.0.0.1:4175");
    // Browser suites intercept these reads with fixtures. A missing fixture must never hit production.
    if (url.pathname === "/api" || url.pathname.startsWith("/api/")) {
      outgoing.writeHead(502, { "Cache-Control": "no-store" }).end();
      return;
    }
    const headers = new Headers();
    for (const [name, value] of Object.entries(incoming.headers)) {
      if (value !== undefined)
        headers.set(name, Array.isArray(value) ? value.join(",") : value);
    }
    const response = await worker.fetch(
      new Request(url, { method: incoming.method ?? "GET", headers }),
      env,
    );
    outgoing.writeHead(response.status, Object.fromEntries(response.headers));
    outgoing.end(
      incoming.method === "HEAD"
        ? undefined
        : Buffer.from(await response.arrayBuffer()),
    );
  } catch {
    outgoing.writeHead(500, { "Cache-Control": "no-store" }).end();
  }
});
server.listen(4175, "127.0.0.1", () =>
  console.log("Local production Worker adapter: http://127.0.0.1:4175"),
);
for (const signal of ["SIGTERM", "SIGINT"])
  process.on(signal, () => server.close(() => process.exit(0)));
