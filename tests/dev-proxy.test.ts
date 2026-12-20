import { expect, test } from "bun:test";
import { apiProxyOrigin } from "../scripts/dev-proxy";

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
