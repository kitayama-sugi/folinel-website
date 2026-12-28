import assert from "node:assert/strict";
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { fileURLToPath, pathToFileURL } from "node:url";
import {
  APP_ORIGIN,
  LOCALE_COOKIE_MAX_AGE,
  LOCALE_COOKIE_NAME,
  LOCALE_METADATA,
  LOCALE_STORAGE_KEY,
  SITE_LOCALES,
  SITE_ORIGIN,
  localizedPath,
  notFoundAssetPath,
  ogImagePath,
  renderRobots,
  renderSitemap,
  resolveAppOrigin,
  type SiteLocale,
} from "../src/lib/siteConfig.ts";
import { THEME_INIT_SCRIPT, THEME_STORAGE_KEY } from "../src/lib/theme.ts";

const root = new URL("../", import.meta.url);
const client = new URL("dist/client/", root);
export type Catalog = Record<string, string>;
export function escapeHtml(value: string): string {
  const entities: Record<string, string> = {
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  };
  return value.replace(/[&<>"']/g, (character) => entities[character]);
}
function message(catalog: Catalog, key: string): string {
  const value = catalog[key];
  assert.equal(typeof value, "string", `Missing message: ${key}`);
  assert.ok(
    value.trim() && !/[{}]/.test(value),
    `Expected a plain message: ${key}`,
  );
  return escapeHtml(value);
}
async function catalog(locale: SiteLocale): Promise<Catalog> {
  return JSON.parse(
    await readFile(new URL(`messages/${locale}.json`, root), "utf8"),
  );
}

export function renderNotFoundHtml(
  locale: SiteLocale,
  messages: Catalog,
  commonCss: string,
  appOrigin = APP_ORIGIN,
): string {
  assert.match(commonCss, /^\/assets\/index-[A-Za-z0-9_-]+\.css$/);
  const appHome = escapeHtml(
    resolveAppOrigin(appOrigin) + localizedPath("/", locale),
  );
  const text = (key: string) => message(messages, key);
  const home = localizedPath("/", locale);
  const locales = SITE_LOCALES.map(
    (id) =>
      `<a href="${localizedPath("/404", id)}" data-locale="${id}" lang="${LOCALE_METADATA[id].htmlLang}"${id === locale ? ' aria-current="page"' : ""}>${escapeHtml(LOCALE_METADATA[id].nativeLabel)}</a>`,
  ).join(" ");
  return `<!doctype html>
<html lang="${LOCALE_METADATA[locale].htmlLang}"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${text("notfound_title")} · Lateron</title><meta name="description" content="${text("notfound_desc")}">
<meta name="robots" content="noindex, nofollow"><meta name="theme-color" content="#ffffff">
<meta name="referrer" content="strict-origin-when-cross-origin"><link rel="icon" href="/images/lateron-mark.svg" type="image/svg+xml">
<script>${THEME_INIT_SCRIPT}</script><link rel="stylesheet" href="${commonCss}">
<style>.error-controls{display:flex;flex-wrap:wrap;gap:12px;align-items:center}.error-controls a,.error-controls select{font:inherit;color:var(--ink);background:var(--paper)}.error-controls select{border:1px solid var(--line);border-radius:6px;padding:4px;min-height:44px}.error-controls [aria-current]{font-weight:700}.error-header{height:auto;min-height:64px;flex-wrap:wrap;padding-block:12px}</style>
</head><body><div class="notfound-shell"><a class="skip-link" href="#main-content">${text("site_skip_content")}</a>
<header class="nav-bar"><div class="nav-inner error-header">
<a class="brand-mark" href="${home}" aria-label="${text("brand_home_aria")}"><span class="themed-image brand-logo" role="img" aria-label="Lateron" style="aspect-ratio:260/96;--image-light:url('/images/lateron-logo.webp');--image-dark:url('/images/lateron-logo-white.webp');--image-light-small:url('/images/lateron-logo.webp');--image-dark-small:url('/images/lateron-logo-white.webp')"></span></a>
<div class="error-controls"><nav aria-label="${text("language_menu_aria")}">${locales}</nav>
<select id="error-theme" aria-label="${text("theme_mode_system")}">${["system", "light", "dark"].map((mode) => `<option value="${mode}">${text(`theme_mode_${mode}`)}</option>`).join("")}</select></div></div></header>
<main class="notfound-main" id="main-content" tabindex="-1"><div class="container notfound-inner"><span class="notfound-code" aria-hidden="true">404</span>
<h1>${text("notfound_title")}</h1><p>${text("notfound_desc")}</p><div class="notfound-actions">
<a class="cta-primary" href="${home}">${text("notfound_home")}</a>
<a class="cta-secondary" href="${appHome}">${text("nav_open_web")}</a>
<a class="cta-secondary" href="${localizedPath("/download", locale)}">${text("notfound_download")}</a>
<a class="cta-secondary" href="${localizedPath("/support", locale)}">${text("notfound_support")}</a>
</div></div></main></div>
<script>(function(){
var select=document.getElementById("error-theme"),root=document.documentElement,media=window.matchMedia("(prefers-color-scheme: dark)");
select.value=root.dataset.themePreference||"system";
function apply(){var p=select.value,d=p==="dark"||(p==="system"&&media.matches);root.dataset.theme=d?"dark":"light";root.dataset.themePreference=p;root.style.colorScheme=root.dataset.theme;document.querySelector('meta[name="theme-color"]').content=d?"#1c1c1b":"#ffffff";}
select.addEventListener("change",function(){try{window.localStorage.setItem(${JSON.stringify(THEME_STORAGE_KEY)},select.value);}catch(e){}apply();});media.addEventListener("change",apply);
document.querySelectorAll("[data-locale]").forEach(function(link){link.href=link.getAttribute("href")+window.location.search+window.location.hash;link.addEventListener("click",function(){var value=link.dataset.locale;try{window.localStorage.setItem(${JSON.stringify(LOCALE_STORAGE_KEY)},value);}catch(e){}try{document.cookie=${JSON.stringify(LOCALE_COOKIE_NAME)}+"="+value+"; Path=/; Max-Age=${LOCALE_COOKIE_MAX_AGE}; SameSite=Lax"+(window.location.protocol==="https:"?"; Secure":"");}catch(e){}});});
})();</script></body></html>\n`;
}

export function renderOgHtml(
  locale: SiteLocale,
  messages: Catalog,
  logoDataUrl: string,
): string {
  assert.match(logoDataUrl, /^data:image\/png;base64,[A-Za-z0-9+/=]+$/);
  return `<!doctype html><html lang="${LOCALE_METADATA[locale].htmlLang}"><head><meta charset="utf-8"><style>
*{box-sizing:border-box}body{margin:0;width:1200px;height:630px;background:#f6f4ef;color:#252523;font-family:system-ui,"Noto Sans CJK SC","Microsoft YaHei",sans-serif}main{height:100%;padding:60px 72px;border:18px solid #e8e5dc;display:flex;flex-direction:column;justify-content:space-between}img{width:260px;height:96px;object-fit:contain;object-position:left}h1{font-size:52px;line-height:1.35;letter-spacing:-1px;margin:12px 0;font-weight:650}p{margin:0;font-size:24px;color:#5d635c}
</style></head><body><main><img src="${logoDataUrl}" alt="Lateron"><h1>${message(messages, "home_hero_title_line1")}<br>${message(messages, "home_hero_title_line2")}</h1><p>Lateron · ${escapeHtml(new URL(SITE_ORIGIN).host)}</p></main></body></html>`;
}

export async function checkOgImages(directory: URL) {
  const covers: string[] = [];
  for (const locale of SITE_LOCALES) {
    const path = ogImagePath(locale).slice(1);
    const hint = `${path}: 请在本地运行 bun run og:generate，并提交生成的 PNG。`;
    const png = await readFile(new URL(path, directory)).catch(
      (error: NodeJS.ErrnoException) => {
        if (error.code === "ENOENT") throw new Error(`缺少 OG 封面。${hint}`);
        throw error;
      },
    );
    assert.ok(
      png.length >= 33 &&
        png.subarray(0, 8).toString("hex") === "89504e470d0a1a0a" &&
        png.readUInt32BE(8) === 13 &&
        png.subarray(12, 16).toString("ascii") === "IHDR",
      `OG 封面必须包含有效的 PNG 文件头。${hint}`,
    );
    assert.equal(png.readUInt32BE(16), 1200, `OG 宽度必须为 1200。${hint}`);
    assert.equal(png.readUInt32BE(20), 630, `OG 高度必须为 630。${hint}`);
    covers.push(png.toString("base64"));
  }
  assert.equal(
    new Set(covers).size,
    SITE_LOCALES.length,
    "不同语言的 OG 封面不能相同；请在本地运行 bun run og:generate 并提交 PNG。",
  );
}

export async function prepareSiteAssets(projectRoot = root) {
  const assets = new URL("public/", projectRoot);
  // Git 构建只读取已提交的封面，不自动重绘或启动 Chromium。
  await checkOgImages(assets);
  await writeFile(new URL("sitemap.xml", assets), renderSitemap());
  await writeFile(new URL("robots.txt", assets), renderRobots());
}

async function generateOgImages() {
  // Only fixed, workspace-relative approved outputs. No AI, remote fonts or downloads.
  const { chromium } = await import("@playwright/test");
  const logo = await readFile(new URL("public/images/lateron-logo.png", root));
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage({
      viewport: { width: 1200, height: 630 },
      deviceScaleFactor: 1,
    });
    await page.route("**/*", (route) => route.abort());
    for (const locale of SITE_LOCALES) {
      await page.setContent(
        renderOgHtml(
          locale,
          await catalog(locale),
          `data:image/png;base64,${logo.toString("base64")}`,
        ),
      );
      await page.evaluate(async () => {
        await document.fonts.ready;
        await Promise.all([...document.images].map((image) => image.decode()));
      });
      await page.screenshot({
        path: fileURLToPath(new URL(`public${ogImagePath(locale)}`, root)),
        type: "png",
      });
    }
  } finally {
    await browser.close();
  }
}
async function postbuild() {
  await checkOgImages(client);
  const names = (await readdir(new URL("assets/", client))).filter((name) =>
    /^index-[A-Za-z0-9_-]+\.css$/.test(name),
  );
  assert.equal(
    names.length,
    1,
    "Expected exactly one built common index CSS asset",
  );
  const css = `/assets/${names[0]}`;
  const cssText = await readFile(new URL(css.slice(1), client), "utf8");
  assert.ok(
    cssText.includes(".notfound-main") && cssText.includes(".brand-mark"),
    "Common CSS must contain the real 404/brand styles",
  );
  for (const locale of SITE_LOCALES) {
    const html = await readFile(
      new URL(`${locale}/index.html`, client),
      "utf8",
    );
    assert.ok(
      html.includes(css),
      "404 must use the same common CSS as production HTML",
    );
    await mkdir(new URL(`${locale}/`, client), { recursive: true });
    await writeFile(
      new URL(notFoundAssetPath(locale).slice(1), client),
      renderNotFoundHtml(
        locale,
        await catalog(locale),
        css,
        resolveAppOrigin(process.env.WEBSITE_APP_ORIGIN),
      ),
    );
  }
  // Refuse stale prebuild artifacts rather than silently shipping a mismatched sitemap.
  assert.equal(
    await readFile(new URL("sitemap.xml", client), "utf8"),
    renderSitemap(),
  );
  assert.equal(
    await readFile(new URL("robots.txt", client), "utf8"),
    renderRobots(),
  );
}

if (
  process.argv[1] &&
  pathToFileURL(process.argv[1]).href === import.meta.url
) {
  const mode = process.argv[2];
  assert.ok(
    mode === "--prebuild" || mode === "--postbuild" || mode === "--og",
    "Usage: bun scripts/generate-site-assets.ts --prebuild|--postbuild|--og",
  );
  if (mode === "--prebuild") await prepareSiteAssets();
  else if (mode === "--og") await generateOgImages();
  else await postbuild();
  console.log(`Site assets ${mode} complete.`);
}
