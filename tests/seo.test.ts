import { describe, expect, test } from "bun:test";
import {
  buildSocialMeta,
  getAbsoluteAlternateLinks,
  getCanonicalUrl,
  SITE_CONFIG,
  toAbsoluteSiteUrl,
} from "../src/lib/site";
import {
  APP_ORIGIN,
  DRAFT_LEGAL_ROUTES,
  INDEXABLE_ROUTES,
  LOCALE_METADATA,
  SITE_LOCALES,
  buildStructuredData,
  localizedPath,
  ogImagePath,
  renderRobots,
  renderSitemap,
  serializeJsonLd,
} from "../src/lib/siteConfig";
import {
  escapeHtml,
  renderNotFoundHtml,
  renderOgHtml,
} from "../scripts/generate-site-assets";

const root = new URL("../", import.meta.url);
describe("SEO, OpenGraph, and production asset templates", () => {
  test("canonical/alternate/social metadata uses the shared locale config", () => {
    expect(getCanonicalUrl("/", "zh")).toBe(`${SITE_CONFIG.origin}/zh`);
    expect(getCanonicalUrl("/zh/support?ignored=1#heading", "en")).toBe(
      `${SITE_CONFIG.origin}/en/support`,
    );
    const alternates = getAbsoluteAlternateLinks("/pricing");
    expect(alternates).toHaveLength(SITE_LOCALES.length + 1);
    for (const locale of SITE_LOCALES) {
      expect(alternates).toContainEqual({
        rel: "alternate",
        hrefLang: LOCALE_METADATA[locale].htmlLang,
        href: getCanonicalUrl("/pricing", locale),
      });
      const social = buildSocialMeta({
        title: "Support · Lateron",
        description: "Help and contact",
        pathname: "/support",
        locale,
      });
      expect(social).toContainEqual({
        property: "og:url",
        content: getCanonicalUrl("/support", locale),
      });
      expect(social).toContainEqual({
        property: "og:locale",
        content: LOCALE_METADATA[locale].ogLocale,
      });
      expect(social).toContainEqual({
        property: "og:image",
        content: toAbsoluteSiteUrl(ogImagePath(locale)),
      });
      expect(social).toContainEqual({
        name: "twitter:image",
        content: toAbsoluteSiteUrl(ogImagePath(locale)),
      });
      expect(social).toContainEqual({
        name: "twitter:card",
        content: "summary_large_image",
      });
      expect(social.some((entry) => entry.name === "robots")).toBe(false);
    }
    expect(
      buildSocialMeta({
        title: "Draft",
        description: "Draft",
        pathname: "/terms",
        locale: "zh",
        noIndex: true,
      }),
    ).toContainEqual({ name: "robots", content: "noindex, nofollow" });
    expect(() => toAbsoluteSiteUrl("//evil.example")).toThrow();
    expect(() => getCanonicalUrl("//evil.example", "en")).toThrow();
  });
  test("committed crawler assets match generators and exclude draft legal pages", async () => {
    expect(await Bun.file(new URL("public/robots.txt", root)).text()).toBe(
      renderRobots(),
    );
    const sitemap = await Bun.file(new URL("public/sitemap.xml", root)).text();
    expect(sitemap).toBe(renderSitemap());
    for (const route of INDEXABLE_ROUTES)
      for (const locale of SITE_LOCALES) {
        expect(sitemap).toContain(
          `<loc>${getCanonicalUrl(route, locale)}</loc>`,
        );
      }
    for (const route of [...DRAFT_LEGAL_ROUTES, "/login", "/account", "/404"])
      expect(sitemap).not.toContain(`${route}</loc>`);
  });
  test("JSON-LD contains only confirmed brand/Web facts and safely serializes scripts", () => {
    const data = buildStructuredData();
    expect(data["@graph"].map((entry) => entry["@type"])).toEqual([
      "Organization",
      "SoftwareApplication",
    ]);
    expect(data["@graph"][1].operatingSystem).toBe("Web");
    expect(data["@graph"][1].url).toBe(APP_ORIGIN);
    const json = serializeJsonLd(data);
    expect(json).not.toMatch(
      /"(?:offers|price|priceCurrency|address|legalName|aggregateRating|review)"/,
    );
    expect(JSON.parse(json)).toEqual(data);
    const hostile = {
      text: '</script><script>alert("x")</script>&\u2028\u2029',
    };
    const encoded = serializeJsonLd(hostile);
    expect(encoded).not.toContain("<");
    expect(encoded).not.toContain("&");
    expect(encoded).not.toContain("\u2028");
    expect(JSON.parse(encoded)).toEqual(hostile);
  });
  test("404 template has localized brand/navigation/theme, real common CSS, noindex and no runtime bundle", async () => {
    for (const locale of SITE_LOCALES) {
      const messages = await Bun.file(
        new URL(`messages/${locale}.json`, root),
      ).json();
      const html = renderNotFoundHtml(
        locale,
        messages,
        "/assets/index-Abc12345.css",
      );
      expect(html).toContain(
        `<html lang="${LOCALE_METADATA[locale].htmlLang}">`,
      );
      expect(html.match(/<h1>/g)).toHaveLength(1);
      expect(html).toContain(`<h1>${escapeHtml(messages.notfound_title)}</h1>`);
      expect(html).toContain('name="robots" content="noindex, nofollow"');
      expect(html).toContain('href="/assets/index-Abc12345.css"');
      for (const path of ["/", "/support", "/download"])
        expect(html).toContain(`href="${localizedPath(path, locale)}"`);
      expect(html).toContain(
        `href="${APP_ORIGIN}${localizedPath("/", locale)}"`,
      );
      const testHtml = renderNotFoundHtml(
        locale,
        messages,
        "/assets/index-Abc12345.css",
        "https://app.whispera.ink/",
      );
      expect(testHtml).toContain(`href="https://app.whispera.ink/${locale}"`);
      expect(testHtml).not.toContain('href="https://app.lateron.app');
      expect(getCanonicalUrl("/", locale)).toBe(
        `https://whispera.ink/${locale}`,
      );
      expect(() =>
        renderNotFoundHtml(
          locale,
          messages,
          "/assets/index-Abc12345.css",
          "https://user:secret@app.whispera.ink",
        ),
      ).toThrow("WEBSITE_APP_ORIGIN");
      expect(html).toContain("--image-light:url('/images/lateron-logo.webp')");
      expect(html).toContain(
        "--image-dark:url('/images/lateron-logo-white.webp')",
      );
      expect(html).not.toContain("<img");
      expect(html).toContain('role="img" aria-label="Lateron"');
      expect(html).toContain('class="skip-link"');
      expect(html).toContain('id="error-theme"');
      for (const id of SITE_LOCALES)
        expect(html).toContain(`data-locale="${id}"`);
      expect(html).not.toMatch(
        /<script[^>]+src=|rel="canonical"|application\/ld\+json/,
      );
      expect(() =>
        renderNotFoundHtml(locale, messages, "https://evil.example/style.css"),
      ).toThrow();
      const hostile = renderNotFoundHtml(
        locale,
        { ...messages, notfound_title: '</h1><script>alert("x")</script>' },
        "/assets/index-Abc12345.css",
      );
      expect(hostile).not.toContain('<script>alert("x")');
      expect(hostile).toContain("&lt;script&gt;");
    }
  });
  test("OG templates are localized and use the real embedded logo, without pricing claims", async () => {
    const results = [];
    for (const locale of SITE_LOCALES) {
      const messages = await Bun.file(
        new URL(`messages/${locale}.json`, root),
      ).json();
      const html = renderOgHtml(locale, messages, "data:image/png;base64,AAAA");
      expect(html).toContain(escapeHtml(messages.home_hero_title_line1));
      expect(html).toContain('src="data:image/png;base64,AAAA"');
      expect(html).toContain("width:1200px;height:630px");
      expect(html).toContain("Lateron · whispera.ink");
      expect(html).not.toContain("lateron.app");
      expect(html).not.toContain("https://");
      results.push(html);
    }
    expect(new Set(results).size).toBe(SITE_LOCALES.length);
  });
});
