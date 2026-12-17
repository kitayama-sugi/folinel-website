import { expect, test } from "bun:test";

const root = new URL("../", import.meta.url);

test("website titles and interface copy consistently use Lateron", async () => {
  for await (const file of new Bun.Glob("src/**/*.tsx").scan({
    cwd: root.pathname,
  })) {
    const source = await Bun.file(new URL(file, root)).text();
    expect(source).not.toMatch(/folinel/i);
  }
  for (const route of [
    "__root",
    "index",
    "login",
    "register",
    "forgot-password",
    "account",
    "pricing",
    "status",
    "terms",
    "privacy",
    "refund",
  ]) {
    expect(
      await Bun.file(new URL(`src/routes/${route}.tsx`, root)).text(),
    ).toContain("Lateron");
  }
  const metadata = await Bun.file(new URL("package.json", root)).json();
  expect(metadata.name).toBe("lateron-website");
  expect(await Bun.file(new URL("README.md", root)).text()).toStartWith(
    "# Lateron 官网",
  );
});
