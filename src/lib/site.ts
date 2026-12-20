import { getHtmlLang, getLocale, localizeHref, type Locale } from "./i18n";

/**
 * Centralized site-level metadata and contact configuration.
 *
 * Update `SITE_ORIGIN` and `SUPPORT_EMAIL` before production launch so
 * OpenGraph tags, canonical URLs, `robots.txt`, `sitemap.xml`, and mailto links
 * point to your live domain and mailbox.
 */
export const SITE_CONFIG = {
  name: "Lateron",
  origin: "https://lateron.app",
  supportEmail: "support@lateron.app",
  ogImagePath: "/images/og-cover.png",
  ogImageWidth: 1200,
  ogImageHeight: 630,
} as const;

export const PUBLIC_CANONICAL_ROUTES = [
  "/",
  "/download",
  "/pricing",
  "/support",
  "/terms",
  "/privacy",
  "/refund",
] as const;

export function toAbsoluteSiteUrl(path: string): string {
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return new URL(normalized, SITE_CONFIG.origin).href;
}

export function getOgLocale(locale: Locale = getLocale()): string {
  return locale === "zh" ? "zh_CN" : "en_US";
}

export function getCanonicalUrl(
  pathname: string,
  locale: Locale = getLocale(),
): string {
  const localized = localizeHref(pathname || "/", { locale });
  return toAbsoluteSiteUrl(localized);
}

export function buildSocialMeta({
  title,
  description,
  pathname,
  locale = getLocale(),
  noIndex = false,
}: {
  title: string;
  description: string;
  pathname: string;
  locale?: Locale;
  noIndex?: boolean;
}) {
  const url = getCanonicalUrl(pathname, locale);
  const imageUrl = toAbsoluteSiteUrl(SITE_CONFIG.ogImagePath);
  const meta: Array<Record<string, string>> = [
    { title },
    { name: "description", content: description },
    { property: "og:type", content: "website" },
    { property: "og:site_name", content: SITE_CONFIG.name },
    { property: "og:locale", content: getOgLocale(locale) },
    { property: "og:title", content: title },
    { property: "og:description", content: description },
    { property: "og:url", content: url },
    { property: "og:image", content: imageUrl },
    { property: "og:image:width", content: String(SITE_CONFIG.ogImageWidth) },
    { property: "og:image:height", content: String(SITE_CONFIG.ogImageHeight) },
    { property: "og:image:alt", content: title },
    { name: "twitter:card", content: "summary_large_image" },
    { name: "twitter:title", content: title },
    { name: "twitter:description", content: description },
    { name: "twitter:image", content: imageUrl },
    { name: "twitter:image:alt", content: title },
  ];
  if (noIndex) {
    meta.push({ name: "robots", content: "noindex, nofollow" });
  }
  return meta;
}

export function getAbsoluteAlternateLinks(pathname: string) {
  const locales = ["zh", "en"] as const;
  return [
    ...locales.map((locale) => ({
      rel: "alternate" as const,
      hrefLang: getHtmlLang(locale),
      href: getCanonicalUrl(pathname, locale),
    })),
    {
      rel: "alternate" as const,
      hrefLang: "x-default",
      href: getCanonicalUrl(pathname, "zh"),
    },
  ];
}
