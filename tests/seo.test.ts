import { describe, expect, test } from "bun:test";
import {
  buildSocialMeta,
  getAbsoluteAlternateLinks,
  getCanonicalUrl,
  PUBLIC_CANONICAL_ROUTES,
  SITE_CONFIG,
  toAbsoluteSiteUrl,
} from "../src/lib/site";

const root = new URL("../", import.meta.url);

describe("SEO, OpenGraph, and site metadata", () => {
  test("builds absolute canonical, alternate, and OpenGraph tags for zh and en", () => {
    expect(getCanonicalUrl("/", "zh")).toBe(`${SITE_CONFIG.origin}/zh`);
    expect(getCanonicalUrl("/support", "en")).toBe(
      `${SITE_CONFIG.origin}/en/support`,
    );

    expect(getAbsoluteAlternateLinks("/pricing")).toEqual([
      {
        rel: "alternate",
        hrefLang: "zh-CN",
        href: `${SITE_CONFIG.origin}/zh/pricing`,
      },
      {
        rel: "alternate",
        hrefLang: "en",
        href: `${SITE_CONFIG.origin}/en/pricing`,
      },
      {
        rel: "alternate",
        hrefLang: "x-default",
        href: `${SITE_CONFIG.origin}/zh/pricing`,
      },
    ]);

    const social = buildSocialMeta({
      title: "Support · Lateron",
      description: "Help and contact",
      pathname: "/support",
      locale: "en",
    });

    expect(social).toContainEqual({
      property: "og:url",
      content: `${SITE_CONFIG.origin}/en/support`,
    });
    expect(social).toContainEqual({
      property: "og:locale",
      content: "en_US",
    });
    expect(social).toContainEqual({
      property: "og:image",
      content: toAbsoluteSiteUrl(SITE_CONFIG.ogImagePath),
    });
    expect(social).toContainEqual({
      name: "twitter:card",
      content: "summary_large_image",
    });
    expect(social.some((entry) => entry.name === "robots")).toBe(false);

    const privateMeta = buildSocialMeta({
      title: "Sign in · Lateron",
      description: "Sign in",
      pathname: "/login",
      locale: "zh",
      noIndex: true,
    });
    expect(privateMeta).toContainEqual({
      name: "robots",
      content: "noindex, nofollow",
    });
  });

  test("commits og-cover.png, robots.txt, and sitemap.xml covering all public localized routes", async () => {
    expect(
      await Bun.file(
        new URL(`public${SITE_CONFIG.ogImagePath}`, root),
      ).exists(),
    ).toBe(true);

    const robots = await Bun.file(new URL("public/robots.txt", root)).text();
    expect(robots).toContain(`Sitemap: ${SITE_CONFIG.origin}/sitemap.xml`);
    expect(robots).toContain("Disallow: /account");

    const sitemap = await Bun.file(new URL("public/sitemap.xml", root)).text();
    for (const route of PUBLIC_CANONICAL_ROUTES) {
      for (const locale of ["zh", "en"] as const) {
        const expected = getCanonicalUrl(route, locale);
        expect(sitemap).toContain(`<loc>${expected}</loc>`);
      }
    }
    expect(sitemap).not.toContain("/login");
    expect(sitemap).not.toContain("/account");
  });
});
