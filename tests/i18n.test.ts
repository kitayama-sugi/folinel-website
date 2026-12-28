import { afterEach, describe, expect, test } from "bun:test";
import {
  getAlternateLinks,
  getHtmlLang,
  LOCALE_REDIRECT_SCRIPT,
  rewriteInputUrl,
  rewriteOutputUrl,
} from "../src/lib/i18n";
import { localStorageKey } from "../src/paraglide/runtime.js";
import * as m from "../src/paraglide/messages.js";

const root = new URL("../", import.meta.url);

const originalWindow = Object.getOwnPropertyDescriptor(globalThis, "window");
const originalNavigator = Object.getOwnPropertyDescriptor(
  globalThis,
  "navigator",
);

function restoreBrowserGlobals() {
  if (originalWindow) {
    Object.defineProperty(globalThis, "window", originalWindow);
  } else {
    Reflect.deleteProperty(globalThis, "window");
  }
  if (originalNavigator) {
    Object.defineProperty(globalThis, "navigator", originalNavigator);
  } else {
    Reflect.deleteProperty(globalThis, "navigator");
  }
}

afterEach(restoreBrowserGlobals);

function runRedirectScript({
  pathname,
  search = "",
  hash = "",
  stored = null,
  languages = ["zh-CN"],
}: {
  pathname: string;
  search?: string;
  hash?: string;
  stored?: string | null;
  languages?: string[];
}): string | null {
  let redirectedTo: string | null = null;
  Object.defineProperty(globalThis, "window", {
    configurable: true,
    value: {
      location: {
        pathname,
        search,
        hash,
        replace(next: string) {
          redirectedTo = next;
        },
      },
      localStorage: {
        getItem(key: string) {
          return key === localStorageKey ? stored : null;
        },
      },
    },
  });
  Object.defineProperty(globalThis, "navigator", {
    configurable: true,
    value: {
      languages,
      language: languages[0],
    },
  });

  try {
    new Function(LOCALE_REDIRECT_SCRIPT)();
    return redirectedTo;
  } finally {
    restoreBrowserGlobals();
  }
}

describe("Paraglide i18n routing and catalogs", () => {
  test("every message key exists and is non-empty in all configured locales", async () => {
    const settings = (await Bun.file(
      new URL("project.inlang/settings.json", root),
    ).json()) as { baseLocale: string; locales: string[] };

    const catalogs = new Map<string, Record<string, string>>();
    for (const locale of settings.locales) {
      const json = (await Bun.file(
        new URL(`messages/${locale}.json`, root),
      ).json()) as Record<string, string>;
      catalogs.set(locale, json);
    }

    const base = catalogs.get(settings.baseLocale)!;
    const baseKeys = Object.keys(base)
      .filter((key) => key !== "$schema")
      .sort();
    expect(baseKeys.length).toBeGreaterThan(200);

    for (const [locale, catalog] of catalogs) {
      const keys = Object.keys(catalog)
        .filter((key) => key !== "$schema")
        .sort();
      expect(keys).toEqual(baseKeys);
      for (const key of baseKeys) {
        expect(typeof catalog[key]).toBe("string");
        if (key !== "auth_legal_suffix") {
          expect(
            catalog[key].trim().length,
            `${locale}.${key}`,
          ).toBeGreaterThan(0);
        }
      }
    }
  });

  test("English catalog is translated except for the confirmed operator's legal name", async () => {
    const en = (await Bun.file(
      new URL("messages/en.json", root),
    ).json()) as Record<string, string>;
    const legalNameKeys = new Set([
      "terms_s1_p1_entity",
      "privacy_s1_p1_entity",
      "aup_s1_p1_entity",
    ]);
    for (const [key, value] of Object.entries(en)) {
      if (key === "$schema") continue;
      if (legalNameKeys.has(key)) {
        expect(value, `en.${key}`).toBe("丁示例 (Ding Shili)");
        continue;
      }
      expect(value, `en.${key}`).not.toMatch(/[\u4e00-\u9fff]/);
    }
  });

  test("router URL rewrites preserve prefixed /zh and /en paths cleanly", () => {
    expect(rewriteInputUrl(new URL("https://lateron.app/zh")).pathname).toBe(
      "/",
    );
    expect(
      rewriteInputUrl(new URL("https://lateron.app/en/pricing")).pathname,
    ).toBe("/pricing");
    expect(
      rewriteInputUrl(new URL("https://lateron.app/zh/download?os=mac#desktop"))
        .pathname,
    ).toBe("/download");

    expect(
      rewriteOutputUrl(new URL("https://lateron.app/"), "zh").pathname,
    ).toBe("/zh");
    expect(
      rewriteOutputUrl(new URL("https://lateron.app/"), "en").pathname,
    ).toBe("/en");
    expect(
      rewriteOutputUrl(new URL("https://lateron.app/pricing"), "zh").pathname,
    ).toBe("/zh/pricing");
    expect(
      rewriteOutputUrl(new URL("https://lateron.app/pricing"), "en").pathname,
    ).toBe("/en/pricing");

    expect(
      rewriteOutputUrl(
        new URL("https://lateron.app/zh/pricing?plan=pro#ai-packs"),
        "en",
      ).href,
    ).toBe("https://lateron.app/en/pricing?plan=pro#ai-packs");
    expect(
      rewriteOutputUrl(new URL("https://lateron.app/en"), "zh").pathname,
    ).toBe("/zh");
  });

  test("alternate links and html lang resolve for both root and nested routes", () => {
    expect(getHtmlLang("zh")).toBe("zh-CN");
    expect(getHtmlLang("en")).toBe("en");
    expect(runRedirectScript({ pathname: "/zh/pricing" })).toBeNull();
    expect(runRedirectScript({ pathname: "/en" })).toBeNull();
    expect(
      runRedirectScript({ pathname: "/pricing", languages: ["en-US"] }),
    ).toBe("/en/pricing");

    expect(getAlternateLinks("/pricing")).toEqual([
      { rel: "alternate", hrefLang: "zh-CN", href: "/zh/pricing" },
      { rel: "alternate", hrefLang: "en", href: "/en/pricing" },
      { rel: "alternate", hrefLang: "x-default", href: "/zh/pricing" },
    ]);
    expect(getAlternateLinks("/en/terms")).toEqual([
      { rel: "alternate", hrefLang: "zh-CN", href: "/zh/terms" },
      { rel: "alternate", hrefLang: "en", href: "/en/terms" },
      { rel: "alternate", hrefLang: "x-default", href: "/zh/terms" },
    ]);
  });

  test("preferred locale detection prioritizes saved choice, then browser language, then baseLocale", () => {
    expect(
      runRedirectScript({ pathname: "/", stored: "en", languages: ["zh-CN"] }),
    ).toBe("/en");
    expect(
      runRedirectScript({ pathname: "/", languages: ["en-US", "zh-CN"] }),
    ).toBe("/en");
    expect(
      runRedirectScript({ pathname: "/", languages: ["fr-FR", "zh-TW"] }),
    ).toBe("/zh");
    expect(runRedirectScript({ pathname: "/", languages: ["fr-FR"] })).toBe(
      "/zh",
    );
  });

  test("bootstrap redirect script redirects unprefixed paths and preserves already-prefixed paths", () => {
    expect(
      runRedirectScript({
        pathname: "/",
        languages: ["en-US"],
      }),
    ).toBe("/en");

    expect(
      runRedirectScript({
        pathname: "/pricing",
        search: "?ref=nav",
        hash: "#ai-packs",
        stored: "en",
        languages: ["zh-CN"],
      }),
    ).toBe("/en/pricing?ref=nav#ai-packs");

    expect(
      runRedirectScript({
        pathname: "/download",
        languages: ["zh-CN"],
      }),
    ).toBe("/zh/download");

    expect(
      runRedirectScript({
        pathname: "/en/pricing",
        stored: "zh",
        languages: ["zh-CN"],
      }),
    ).toBeNull();
  });

  test("compiled Paraglide message functions return localized Chinese and English strings", () => {
    expect(String(m.home_hero_title_line1({}, { locale: "zh" }))).toBe(
      "把散落各处的内容",
    );
    expect(String(m.home_hero_title_line1({}, { locale: "en" }))).toBe(
      "Gather scattered finds",
    );
  });
});
