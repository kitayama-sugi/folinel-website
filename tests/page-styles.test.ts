import { expect, test } from "bun:test";

const root = new URL("../", import.meta.url);

async function readStyleModules(file: URL): Promise<string> {
  const source = await Bun.file(file).text();
  const imports = [...source.matchAll(/@import "(\.[^"]+)"[^;]*;/g)];
  const modules = await Promise.all(
    imports.map(([, path]) => readStyleModules(new URL(path, file))),
  );
  return [source, ...modules].join("\n");
}

test("every stylesheet entry establishes the same layer order before any rules", async () => {
  const order = await Bun.file(new URL("src/styles/layers.css", root)).text();
  expect(order).toContain(
    "@layer theme, base, components, utilities, site-base, site-pages, site-responsive;",
  );
  const common = await Bun.file(new URL("src/styles.css", root)).text();
  expect(common).toStartWith('@import "./styles/layers.css";');
  for (const page of ["home", "download", "pricing", "support", "legal"]) {
    const source = await Bun.file(
      new URL(`src/styles/pages/${page}.css`, root),
    ).text();
    expect(source).toStartWith('@import "../layers.css";');
    expect(source).toContain("layer(site-pages)");
  }
});

test("cross-page policy bars and membership links stay in common styles", async () => {
  const shared = await Bun.file(new URL("src/styles/shared.css", root)).text();
  for (const selector of [
    ".pricing-policy-bar",
    ".policy-bar-copy",
    ".membership-link",
  ]) {
    expect(shared).toContain(selector);
  }
  const pricing = await readStyleModules(
    new URL("src/styles/pricing.css", root),
  );
  const home = await readStyleModules(
    new URL("src/styles/home/features.css", root),
  );
  expect(pricing).not.toContain(".pricing-policy-bar");
  expect(home).not.toContain(".membership-link");
});

test("responsibility-based CSS aggregators preserve import order and eager notice styles", async () => {
  const entries = {
    "src/styles/navigation.css": [
      "./shells.css",
      "./notice.css",
      "./nav-layout.css",
      "./branding.css",
      "./nav-controls.css",
    ],
    "src/styles/pricing.css": [
      "./pricing/plans.css",
      "./pricing/comparison.css",
    ],
    "src/styles/home/features.css": [
      "./feature-tabs.css",
      "./feature-scenes.css",
      "./feature-stage.css",
    ],
  };
  for (const [file, expected] of Object.entries(entries)) {
    const url = new URL(file, root);
    const source = await Bun.file(url).text();
    expect(
      [...source.matchAll(/@import "([^"]+)";/g)].map(([, path]) => path),
    ).toEqual(expected);
    expect(source).not.toContain("{");
    for (const path of expected)
      expect(await Bun.file(new URL(path, url)).exists()).toBe(true);
  }
  const common = await Bun.file(new URL("src/styles.css", root)).text();
  expect(common).toContain(
    '@import "./styles/navigation.css" layer(site-base);',
  );
  expect(
    await readStyleModules(new URL("src/styles/navigation.css", root)),
  ).toContain(".site-notice");
});

test("download/support icons are loaded only by the pages that use them", async () => {
  expect(
    await Bun.file(new URL("src/styles/shared.css", root)).text(),
  ).not.toContain(".capability-icon");
  for (const page of ["download", "support"]) {
    expect(
      await readStyleModules(new URL(`src/styles/pages/${page}.css`, root)),
    ).toContain(".capability-icon");
  }
});
