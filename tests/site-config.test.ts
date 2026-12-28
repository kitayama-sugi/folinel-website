import { expect, test } from "bun:test";
import settings from "../project.inlang/settings.json";
import paraglide from "../project.inlang/paraglide.config";
import {
  baseLocale,
  locales as runtimeLocales,
  localStorageKey,
} from "../src/paraglide/runtime.js";
import { LOCALE_OPTIONS, LOCALE_REDIRECT_SCRIPT } from "../src/lib/i18n";
import {
  COPYRIGHT_YEAR,
  DEFAULT_LOCALE,
  DRAFT_LEGAL_ROUTES,
  INDEXABLE_ROUTES,
  LOCALE_COOKIE_NAME,
  LOCALE_METADATA,
  LOCALE_STORAGE_KEY,
  PARAGLIDE_URL_PATTERNS,
  PRERENDER_PAGES,
  PUBLIC_CANONICAL_ROUTES,
  SITE_LOCALES,
  localizedPath,
  renderSitemap,
  validateLocaleConfig,
  resolveAppOrigin,
  SITE_ORIGIN,
  APP_ORIGIN,
} from "../src/lib/siteConfig";
import { LEGAL_PUBLICATION } from "../src/lib/publication";
import { DEFAULT_PUBLIC_API_ORIGIN } from "../src/lib/publicApiConfig";
import { SITE_CONFIG } from "../src/lib/site";
import zh from "../messages/zh.json";
import en from "../messages/en.json";

const root = new URL("../", import.meta.url);
test("settings is the single source of locale IDs/default; metadata has exact coverage", () => {
  expect([...SITE_LOCALES] as string[]).toEqual(settings.locales);
  expect(String(DEFAULT_LOCALE)).toBe(settings.baseLocale);
  expect([...runtimeLocales]).toEqual([...SITE_LOCALES]);
  expect(String(baseLocale)).toBe(DEFAULT_LOCALE);
  expect(localStorageKey).toBe(LOCALE_STORAGE_KEY);
  expect(LOCALE_OPTIONS.map((entry) => entry.code)).toEqual([...SITE_LOCALES]);
  expect(Object.keys(LOCALE_METADATA).sort()).toEqual([...SITE_LOCALES].sort());
  expect(() =>
    validateLocaleConfig(
      { locales: ["zh", "en", "fr"], baseLocale: "zh" },
      LOCALE_METADATA,
    ),
  ).toThrow();
  expect(() =>
    validateLocaleConfig(
      { locales: ["zh"], baseLocale: "zh" },
      LOCALE_METADATA,
    ),
  ).toThrow();
  expect(() =>
    validateLocaleConfig(
      { locales: ["zh", "zh"], baseLocale: "zh" },
      LOCALE_METADATA,
    ),
  ).toThrow();
  expect(() =>
    validateLocaleConfig(
      { locales: ["zh", "en"], baseLocale: "fr" },
      LOCALE_METADATA,
    ),
  ).toThrow();
  expect(() =>
    validateLocaleConfig(settings, {
      ...LOCALE_METADATA,
      zh: { ...LOCALE_METADATA.zh, htmlLang: "" },
    }),
  ).toThrow();
  expect(Number.isInteger(COPYRIGHT_YEAR)).toBe(true);
});
test("Paraglide patterns/prerender/sitemap derive from shared config and publication state", () => {
  expect(paraglide.urlPatterns).toEqual(PARAGLIDE_URL_PATTERNS);
  expect(PARAGLIDE_URL_PATTERNS[0].localized).toEqual(
    SITE_LOCALES.map((locale) => [locale, `/${locale}/:path(.*)?`]),
  );
  expect(PRERENDER_PAGES).toHaveLength(
    PUBLIC_CANONICAL_ROUTES.length * (SITE_LOCALES.length + 1),
  );
  expect(new Set(PRERENDER_PAGES.map((entry) => entry.path)).size).toBe(
    PRERENDER_PAGES.length,
  );
  for (const locale of SITE_LOCALES)
    for (const route of PUBLIC_CANONICAL_ROUTES) {
      expect(PRERENDER_PAGES).toContainEqual({
        path: localizedPath(route, locale),
      });
    }
  expect(DRAFT_LEGAL_ROUTES).toEqual(
    Object.entries(LEGAL_PUBLICATION)
      .filter(([, value]) => value.status === "draft")
      .map(([key]) => `/${key}`),
  );
  expect(renderSitemap().match(/<loc>/g)).toHaveLength(
    INDEXABLE_ROUTES.length * SITE_LOCALES.length,
  );
  expect(localizedPath("/en/support/", "zh")).toBe("/zh/support");
  expect(() => localizedPath("//evil.example", "en")).toThrow();
});
test("build and Worker wiring cannot bypass shared routing/security", async () => {
  const vite = await Bun.file(new URL("vite.config.ts", root)).text();
  expect(vite).toContain("PRERENDER_PAGES");
  expect(vite).toContain("resolveAppOrigin");
  expect(vite).toContain("process.env.WEBSITE_APP_ORIGIN");
  expect(vite).toContain('"http://127.0.0.1:8787"');
  expect(vite).toContain("pages: PRERENDER_PAGES");
  const config = Bun.JSONC.parse(
    await Bun.file(new URL("wrangler.jsonc", root)).text(),
  );
  expect(config).toMatchObject({
    assets: {
      binding: "ASSETS",
      run_worker_first: true,
      html_handling: "none",
      not_found_handling: "none",
    },
    build: { command: "bun run build:release" },
    routes: [{ pattern: "whispera.ink", custom_domain: true }],
  });
  const source = await Bun.file(new URL("src/lib/siteConfig.ts", root)).text();
  expect(source).not.toMatch(/from\s+["'](?:react|.*paraglide\/runtime)/);
});

function bootstrap({
  path = "/download",
  saved = null,
  cookie = "",
  languages = ["zh-CN"],
  blocked = false,
}: {
  path?: string;
  saved?: string | null;
  cookie?: string;
  languages?: string[];
  blocked?: boolean;
} = {}): {
  redirected: string | null;
  stored: string | null;
  writtenCookie: string;
} {
  let redirected: string | null = null;
  let stored = saved;
  let writtenCookie = "";
  const window = {
    location: {
      pathname: path,
      search: "?ref=test",
      hash: "#section",
      protocol: "https:",
      replace(value: string) {
        redirected = value;
      },
    },
    localStorage: {
      getItem(key: string) {
        if (blocked) throw new Error("disabled");
        expect(key).toBe(LOCALE_STORAGE_KEY);
        return stored;
      },
      setItem(key: string, value: string) {
        if (blocked) throw new Error("disabled");
        expect(key).toBe(LOCALE_STORAGE_KEY);
        stored = value;
      },
    },
  };
  const document = {
    get cookie() {
      return cookie;
    },
    set cookie(value: string) {
      writtenCookie = value;
    },
  };
  new Function("window", "navigator", "document", LOCALE_REDIRECT_SCRIPT)(
    window,
    { languages },
    document,
  );
  return { redirected, stored, writtenCookie };
}
test("first request migration keeps legacy localStorage choice and query/hash, then sets cookie", () => {
  const result = bootstrap({ saved: "en", cookie: `${LOCALE_COOKIE_NAME}=zh` });
  expect(result.redirected).toBe("/en/download?ref=test#section");
  expect(result.stored).toBe("en");
  expect(result.writtenCookie).toContain(
    `${LOCALE_COOKIE_NAME}=en; Path=/; Max-Age=`,
  );
  expect(result.writtenCookie).toContain("SameSite=Lax; Secure");
  expect(result.writtenCookie).not.toContain("Domain=");
  const explicit = bootstrap({ path: "/zh/download", saved: "en" });
  expect(explicit.redirected).toBeNull();
  expect(explicit.stored).toBe("en");
  expect(explicit.writtenCookie).toContain(`${LOCALE_COOKIE_NAME}=en`);
});
test("bootstrap safely handles cookie-only, disabled storage, invalid preferences and unknown routes", () => {
  expect(bootstrap({ cookie: `${LOCALE_COOKIE_NAME}=en` }).redirected).toBe(
    "/en/download?ref=test#section",
  );
  expect(bootstrap({ blocked: true, languages: ["en-US"] }).redirected).toBe(
    "/en/download?ref=test#section",
  );
  expect(bootstrap({ saved: "EN" }).redirected).toBe(
    "/en/download?ref=test#section",
  );
  expect(
    bootstrap({
      saved: "//evil.example",
      cookie: `${LOCALE_COOKIE_NAME}=//evil.example`,
    }).redirected,
  ).toBe("/zh/download?ref=test#section");
  expect(
    bootstrap({ cookie: `${LOCALE_COOKIE_NAME}=en; ${LOCALE_COOKIE_NAME}=zh` })
      .redirected,
  ).toBe("/zh/download?ref=test#section");
  for (const path of [
    "/login",
    "/library",
    "/api/v1/pricing",
    "//evil.example",
  ])
    expect(bootstrap({ path }).redirected).toBeNull();
});

test("Web action overrides are validated without changing the website SEO origin", () => {
  expect(resolveAppOrigin()).toBe("https://read.whispera.ink");
  expect(resolveAppOrigin("https://preview.example.test/")).toBe(
    "https://preview.example.test",
  );
  expect(SITE_ORIGIN).toBe("https://whispera.ink");
  expect(APP_ORIGIN).toBe("https://read.whispera.ink");
  expect(renderSitemap()).not.toMatch(
    /preview\.example\.test|read\.whispera\.ink/,
  );
  expect(
    resolveAppOrigin("http://localhost:3001", { allowLocalHttp: true }),
  ).toBe("http://localhost:3001");
  for (const value of [
    "",
    "http://app.whispera.ink",
    "http://localhost:3001",
    "https://user:secret@app.whispera.ink",
    "https://app.whispera.ink/en",
    "https://app.whispera.ink?token=secret",
    "https://app.whispera.ink#fragment",
  ])
    expect(() => resolveAppOrigin(value)).toThrow("WEBSITE_APP_ORIGIN");
});

test("deployment, API, policy contacts and SEO use the whispera.ink domain", async () => {
  const config = Bun.JSONC.parse(
    await Bun.file(new URL("wrangler.jsonc", root)).text(),
  );
  expect(config).toMatchObject({
    routes: [{ pattern: new URL(SITE_ORIGIN).hostname, custom_domain: true }],
  });
  expect(DEFAULT_PUBLIC_API_ORIGIN).toBe("https://api.whispera.ink");
  expect(SITE_CONFIG.supportEmail).toBe("support@whispera.ink");
  expect(renderSitemap()).toContain("https://whispera.ink/zh");
  expect(renderSitemap()).not.toContain("lateron.app");
  for (const catalog of [zh, en]) {
    for (const key of [
      "terms_s7_p2_email",
      "privacy_s7_p1_email",
      "refund_s5_p1_email",
      "aup_s5_p1_email",
    ] as const)
      expect(catalog[key]).toBe(SITE_CONFIG.supportEmail);
    expect(catalog.pricing_faq_3_a).toContain(new URL(APP_ORIGIN).host);
    expect(catalog.support_web_a).toContain(new URL(APP_ORIGIN).host);
    expect(Object.values(catalog).join("\n")).not.toMatch(/lateron\.(app|cc)/);
  }
});
