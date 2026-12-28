import { getHtmlLang, getLocale, localizeHref, type Locale } from "./i18n";
import {
  APP_ACTION_ORIGIN,
  DEFAULT_LOCALE,
  LOCALE_METADATA,
  SITE_LOCALES,
  SITE_ORIGIN,
  localizedPath,
  ogImagePath,
} from "./siteConfig";
export { PUBLIC_CANONICAL_ROUTES } from "./siteConfig";

/**
 * Centralized site-level metadata and contact configuration.
 *
 * Origin/locales/routes live in the runtime-free siteConfig module. Confirm the
 * support mailbox separately before production launch.
 */
export const SITE_CONFIG = {
  name: "Lateron",
  origin: SITE_ORIGIN,
  appOrigin: APP_ACTION_ORIGIN,
  supportEmail: "support@whispera.ink",
  ogImagePath,
  ogImageWidth: 1200,
  ogImageHeight: 630,
} as const;

export function getAppUrl(
  path: "/" | "/login" | "/register" | "/account" | "/checkout",
  locale = getLocale(),
) {
  return new URL(localizeHref(path, { locale }), SITE_CONFIG.appOrigin).href;
}

export function toAbsoluteSiteUrl(path: string): string {
  const normalized = path.startsWith("/") ? path : `/${path}`;
  if (normalized.startsWith("//") || normalized.includes("\\"))
    throw new Error("Expected an internal site path");
  return new URL(normalized, SITE_CONFIG.origin).href;
}

export function getOgLocale(locale: Locale = getLocale()): string {
  return LOCALE_METADATA[locale].ogLocale;
}

export function getCanonicalUrl(
  pathname: string,
  locale: Locale = getLocale(),
): string {
  const localized = localizedPath((pathname || "/").split(/[?#]/)[0], locale);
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
  const imageUrl = toAbsoluteSiteUrl(SITE_CONFIG.ogImagePath(locale));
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
  return [
    ...SITE_LOCALES.map((locale) => ({
      rel: "alternate" as const,
      hrefLang: getHtmlLang(locale),
      href: getCanonicalUrl(pathname, locale),
    })),
    {
      rel: "alternate" as const,
      hrefLang: "x-default",
      href: getCanonicalUrl(pathname, DEFAULT_LOCALE),
    },
  ];
}
