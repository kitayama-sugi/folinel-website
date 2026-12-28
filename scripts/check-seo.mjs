// Run after generate-site-assets --postbuild. Node >=22.18 (native TS) or Bun.
// All production HTML is parsed with JS disabled; no hydration, server or backend access.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { chromium } from "@playwright/test";
import {
  DEFAULT_LOCALE,
  DRAFT_LEGAL_ROUTES,
  LOCALE_METADATA,
  PRERENDER_PAGES,
  SITE_LOCALES,
  SITE_ORIGIN,
  buildStructuredData,
  isSiteLocale,
  localizedPath,
  notFoundAssetPath,
  ogImagePath,
  renderRobots,
  renderSitemap,
  resolveAppOrigin,
  stripLocalePrefix,
} from "../src/lib/siteConfig.ts";
import worker from "../worker.ts";

const appActionOrigin = resolveAppOrigin(process.env.WEBSITE_APP_ORIGIN);
const client = new URL("../dist/client/", import.meta.url);
const file = (path) => new URL(path.replace(/^\//, ""), client);
async function snapshot(page, html) {
  await page.setContent(html, { waitUntil: "domcontentloaded" });
  return page.evaluate(() => ({
    lang: document.documentElement.lang,
    title: document.title,
    h1: [...document.querySelectorAll("h1")].map((node) =>
      node.textContent.trim(),
    ),
    meta: [...document.head.querySelectorAll("meta")].map((node) => ({
      key: node.getAttribute("name") || node.getAttribute("property"),
      value: node.getAttribute("content"),
    })),
    links: [...document.head.querySelectorAll("link")].map((node) => ({
      rel: node.getAttribute("rel"),
      lang: node.getAttribute("hreflang"),
      href: node.getAttribute("href"),
    })),
    jsonLd: [
      ...document.querySelectorAll('script[type="application/ld+json"]'),
    ].map((node) => node.textContent),
    anchors: [...document.querySelectorAll("a[href]")].map((node) =>
      node.getAttribute("href"),
    ),
    images: [
      ...[...document.querySelectorAll("img[src]")].map((node) =>
        node.getAttribute("src"),
      ),
      ...[...document.querySelectorAll(".themed-image")].flatMap((node) =>
        ["--image-light", "--image-dark"]
          .map(
            (key) =>
              node.style
                .getPropertyValue(key)
                .match(/url\(["']?([^"')]+)["']?\)/)?.[1],
          )
          .filter(Boolean),
      ),
    ],
    hasTheme: !!document.querySelector('#error-theme option[value="dark"]'),
    localeLinks: [...document.querySelectorAll("[data-locale]")].map((node) =>
      node.getAttribute("data-locale"),
    ),
  }));
}
function meta(data, key) {
  const entries = data.meta.filter((entry) => entry.key === key);
  assert.equal(entries.length, 1, `${key}: expected exactly one meta tag`);
  assert.ok(entries[0].value?.trim(), `${key}: empty`);
  return entries[0].value;
}
function basics(data, locale, label) {
  assert.equal(data.lang, LOCALE_METADATA[locale].htmlLang, `${label}: lang`);
  assert.equal(data.h1.length, 1, `${label}: H1 count`);
  assert.ok(data.h1[0] && data.title.trim(), `${label}: empty heading/title`);
  assert.ok(
    !/undefined|\[object Object\]/.test(data.title),
    `${label}: broken title`,
  );
  meta(data, "description");
  meta(data, "viewport");
}
async function resources(data) {
  for (const href of data.links
    .filter((link) => link.rel === "stylesheet")
    .map((link) => link.href)) {
    assert.match(href, /^\/assets\/[\w-]+\.css$/);
    assert.ok((await readFile(file(href))).length, `Missing CSS: ${href}`);
  }
}

assert.equal(
  await readFile(file("sitemap.xml"), "utf8"),
  renderSitemap(),
  "Production sitemap drift",
);
assert.equal(
  await readFile(file("robots.txt"), "utf8"),
  renderRobots(),
  "Production robots drift",
);
const covers = [];
for (const locale of SITE_LOCALES) {
  const png = await readFile(file(ogImagePath(locale)));
  assert.equal(
    png.subarray(0, 8).toString("hex"),
    "89504e470d0a1a0a",
    `${locale}: OG must be PNG`,
  );
  assert.equal(png.readUInt32BE(16), 1200);
  assert.equal(png.readUInt32BE(20), 630);
  covers.push(png.toString("base64"));
}
assert.equal(
  new Set(covers).size,
  SITE_LOCALES.length,
  "Localized OG covers must not be identical",
);

const browser = await chromium.launch({ headless: true });
try {
  const page = await browser.newPage({ javaScriptEnabled: false });
  await page.route("**/*", (route) => route.abort());
  const localizedTitles = new Set();
  for (const { path } of PRERENDER_PAGES) {
    const prefix = path.split("/")[1];
    const locale = isSiteLocale(prefix) ? prefix : DEFAULT_LOCALE;
    const route = stripLocalePrefix(path);
    const html = await readFile(
      file(`${path === "/" ? "" : path}/index.html`),
      "utf8",
    );
    const data = await snapshot(page, html);
    basics(data, locale, path);
    await resources(data);
    const canonical = SITE_ORIGIN + localizedPath(route, locale);
    assert.deepEqual(
      data.links
        .filter((link) => link.rel === "canonical")
        .map((link) => link.href),
      [canonical],
      `${path}: canonical`,
    );
    const alternates = data.links.filter(
      (link) => link.rel === "alternate" && link.lang,
    );
    assert.equal(
      alternates.length,
      SITE_LOCALES.length + 1,
      `${path}: alternate count`,
    );
    for (const id of SITE_LOCALES) {
      assert.ok(
        alternates.some(
          (link) =>
            link.lang === LOCALE_METADATA[id].htmlLang &&
            link.href === SITE_ORIGIN + localizedPath(route, id),
        ),
        `${path}: alternate ${id}`,
      );
    }
    assert.ok(
      alternates.some(
        (link) =>
          link.lang === "x-default" &&
          link.href === SITE_ORIGIN + localizedPath(route, DEFAULT_LOCALE),
      ),
    );
    assert.equal(meta(data, "og:url"), canonical);
    assert.equal(meta(data, "og:locale"), LOCALE_METADATA[locale].ogLocale);
    assert.equal(meta(data, "og:title"), data.title);
    assert.equal(meta(data, "og:description"), meta(data, "description"));
    assert.equal(meta(data, "og:type"), "website");
    assert.equal(meta(data, "og:site_name"), "Lateron");
    assert.equal(meta(data, "og:image"), SITE_ORIGIN + ogImagePath(locale));
    assert.equal(meta(data, "og:image:width"), "1200");
    assert.equal(meta(data, "og:image:height"), "630");
    meta(data, "og:image:alt");
    assert.equal(meta(data, "twitter:card"), "summary_large_image");
    assert.equal(
      meta(data, "twitter:image"),
      SITE_ORIGIN + ogImagePath(locale),
    );
    assert.equal(meta(data, "twitter:title"), data.title);
    assert.equal(meta(data, "twitter:description"), meta(data, "description"));
    assert.equal(data.jsonLd.length, 1, `${path}: JSON-LD count`);
    assert.deepEqual(
      JSON.parse(data.jsonLd[0]),
      buildStructuredData(),
      `${path}: only verified brand/Web facts`,
    );
    const robots = data.meta
      .filter((entry) => entry.key === "robots")
      .map((entry) => entry.value)
      .join(",");
    if (DRAFT_LEGAL_ROUTES.includes(route))
      assert.match(
        robots,
        /noindex/,
        `${path}: draft legal must not be indexed`,
      );
    else assert.ok(!/noindex/i.test(robots), `${path}: unexpectedly noindex`);
    if (isSiteLocale(prefix)) {
      assert.ok(
        !localizedTitles.has(data.title),
        `${path}: duplicate page title`,
      );
      localizedTitles.add(data.title);
    }
  }
  // Exercise the actual generated 404 files via the Worker without any network binding.
  const env = {
    ASSETS: {
      async fetch(request) {
        const pathname = new URL(request.url).pathname;
        try {
          return new Response(await readFile(file(pathname)), {
            headers: {
              "Content-Type": pathname.endsWith(".html")
                ? "text/html; charset=utf-8"
                : "application/octet-stream",
            },
          });
        } catch (error) {
          if (error.code === "ENOENT")
            return new Response(null, { status: 404 });
          throw error;
        }
      },
    },
  };
  for (const locale of SITE_LOCALES) {
    const html = await readFile(file(notFoundAssetPath(locale)), "utf8");
    const data = await snapshot(page, html);
    basics(data, locale, `${locale}/404`);
    assert.match(meta(data, "robots"), /noindex/);
    assert.equal(data.jsonLd.length, 0);
    assert.equal(
      data.links.filter((link) => link.rel === "canonical").length,
      0,
      "404 must not canonicalize to home",
    );
    assert.ok(data.hasTheme);
    assert.deepEqual(data.localeLinks, [...SITE_LOCALES]);
    await resources(data);
    assert.ok(
      data.links.some(
        (link) =>
          link.rel === "stylesheet" && /^\/assets\/index-/.test(link.href),
      ),
    );
    for (const path of ["/", "/download", "/support"])
      assert.ok(data.anchors.includes(localizedPath(path, locale)));
    assert.ok(
      data.anchors.includes(appActionOrigin + localizedPath("/", locale)),
    );
    assert.ok(data.images.includes("/images/lateron-logo.webp"));
    for (const src of data.images) await readFile(file(src));
    for (const method of ["GET", "HEAD"]) {
      const response = await worker.fetch(
        new Request(
          `${SITE_ORIGIN}/${locale}/missing-page?next=https://invalid.example`,
          { method, headers: { Accept: "text/html" } },
        ),
        env,
      );
      assert.equal(response.status, 404);
      assert.match(response.headers.get("Content-Type"), /^text\/html/);
      assert.equal(response.headers.get("X-Content-Type-Options"), "nosniff");
      assert.match(response.headers.get("X-Robots-Tag"), /noindex/);
      assert.equal(response.headers.get("Cache-Control"), "no-store");
      assert.equal(await response.text(), method === "HEAD" ? "" : html);
    }
  }
  for (const path of [
    "/api/unknown",
    "/assets/missing.js",
    "/images/missing.png",
  ]) {
    const response = await worker.fetch(
      new Request(SITE_ORIGIN + path, { headers: { Accept: "text/html" } }),
      env,
    );
    assert.equal(response.status, 404);
    assert.equal(await response.text(), "");
  }
} finally {
  await browser.close();
}
console.log(
  `SEO passed: ${PRERENDER_PAGES.length} production HTML pages, ${SITE_LOCALES.length} localized 404s and OG PNGs, sitemap/robots, offline Worker 404s.`,
);
