import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { gzipSync } from "node:zlib";

const client = new URL("../dist/client/", import.meta.url);
const assets = new URL("assets/", client);
const names = await readdir(assets);
async function asset(pattern) {
  const matches = names.filter((name) => pattern.test(name));
  assert.equal(matches.length, 1, `Expected one asset matching ${pattern}`);
  const data = await readFile(new URL(matches[0], assets));
  return { file: matches[0], raw: data.length, gzip: gzipSync(data).length };
}
const main = await asset(/^index-.*\.js$/);
const commonCss = await asset(/^index-.*\.css$/);
const homeCss = await asset(/^home-.*\.css$/);
assert.ok(main.raw < 410_000, `Main JS exceeds 410 KB: ${main.raw}`);
assert.ok(main.gzip < 135_000, `Main JS gzip exceeds 135 KB: ${main.gzip}`);
assert.ok(commonCss.raw + homeCss.raw < 47_000, "Home CSS exceeds 47 KB");
assert.ok(
  commonCss.gzip + homeCss.gzip < 11_000,
  "Home CSS gzip exceeds 11 KB",
);

const routes = [
  "",
  "download",
  "pricing",
  "support",
  "terms",
  "privacy",
  "refund",
];
for (const locale of ["zh", "en"]) {
  for (const route of routes) {
    const html = await readFile(
      new URL(`${locale}/${route ? route + "/" : ""}index.html`, client),
      "utf8",
    );
    assert.ok(
      html.includes(`lang="${locale === "zh" ? "zh-CN" : "en"}"`),
      `${locale}/${route}: HTML lang`,
    );
    const head = html.slice(0, html.indexOf("</head>"));
    const styles = [
      ...head.matchAll(/<link\b[^>]*rel="stylesheet"[^>]*>/g),
    ].map(([link]) => link.match(/href="([^"]+)"/)?.[1]);
    const page = !route
      ? "home"
      : ["terms", "privacy", "refund"].includes(route)
        ? "legal"
        : route;
    assert.equal(
      styles.length,
      2,
      `${locale}/${route}: common + page CSS only`,
    );
    assert.ok(
      styles.some((href) => href?.includes(`/${page}-`)),
      `${locale}/${route}: missing page CSS`,
    );
    for (const href of styles) {
      assert.ok(href?.startsWith("/assets/"));
      const css = await readFile(new URL(href.slice(1), client), "utf8");
      assert.ok(!css.includes("@import"), `Unprocessed CSS imports: ${href}`);
    }
  }
}
console.log(JSON.stringify({ main, commonCss, homeCss }, null, 2));
console.log("Production budgets and 14 localized HTML/CSS entries passed.");
