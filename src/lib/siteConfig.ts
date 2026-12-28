import settings from "../../project.inlang/settings.json" with { type: "json" };
import { LEGAL_PUBLICATION } from "./publication.ts";
import { publicApiOrigin } from "./publicApiConfig.ts";

declare const __SITE_BUILD_YEAR__: number;
export const COPYRIGHT_YEAR =
  typeof __SITE_BUILD_YEAR__ === "number"
    ? __SITE_BUILD_YEAR__
    : new Date().getUTCFullYear();

// Build tools, the Worker and the browser share this module. No React/Paraglide runtime.
export const SITE_ORIGIN = "https://whispera.ink";
export const APP_ORIGIN = "https://read.whispera.ink";

// Action links may target a test deployment; canonical/structured data stay official.
export function resolveAppOrigin(
  value = APP_ORIGIN,
  { allowLocalHttp = false }: { allowLocalHttp?: boolean } = {},
): string {
  try {
    return publicApiOrigin(value, { allowLocalHttp });
  } catch {
    throw new Error(
      "WEBSITE_APP_ORIGIN must be an HTTPS origin without credentials, path, query or fragment",
    );
  }
}
declare const __SITE_APP_ORIGIN__: string;
export const APP_ACTION_ORIGIN =
  typeof __SITE_APP_ORIGIN__ === "string" ? __SITE_APP_ORIGIN__ : APP_ORIGIN;
export const LOCALE_STORAGE_KEY = "lateron.website.locale.v1";
export const LOCALE_COOKIE_NAME = "lateron_locale";
export const LOCALE_COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

export const LOCALE_METADATA = {
  zh: {
    shortLabel: "中文",
    nativeLabel: "简体中文",
    htmlLang: "zh-CN",
    ogLocale: "zh_CN",
  },
  en: {
    shortLabel: "EN",
    nativeLabel: "English",
    htmlLang: "en",
    ogLocale: "en_US",
  },
} as const;
export type SiteLocale = keyof typeof LOCALE_METADATA;

export function validateLocaleConfig(
  config: { locales: readonly string[]; baseLocale: string },
  metadata: Record<
    string,
    {
      shortLabel: string;
      nativeLabel: string;
      htmlLang: string;
      ogLocale: string;
    }
  >,
): void {
  const ids = config.locales;
  if (
    !ids.length ||
    new Set(ids).size !== ids.length ||
    !ids.includes(config.baseLocale)
  ) {
    throw new Error("Invalid inlang locales/baseLocale");
  }
  if (
    Object.keys(metadata).length !== ids.length ||
    ids.some(
      (id) =>
        !/^[a-z]{2,3}(?:-[a-z0-9]+)*$/.test(id) ||
        !Object.hasOwn(metadata, id) ||
        (["shortLabel", "nativeLabel", "htmlLang", "ogLocale"] as const).some(
          (key) =>
            typeof metadata[id][key] !== "string" || !metadata[id][key].trim(),
        ),
    )
  ) {
    throw new Error(
      "Locale metadata must exactly cover project.inlang/settings.json",
    );
  }
}
validateLocaleConfig(settings, LOCALE_METADATA);
export const SITE_LOCALES = Object.freeze([
  ...settings.locales,
]) as readonly SiteLocale[];
export const DEFAULT_LOCALE = settings.baseLocale as SiteLocale;

export function isSiteLocale(value: unknown): value is SiteLocale {
  return (
    typeof value === "string" &&
    (SITE_LOCALES as readonly string[]).includes(value)
  );
}

export const PUBLIC_CANONICAL_ROUTES = [
  "/",
  "/download",
  "/pricing",
  "/support",
  "/terms",
  "/privacy",
  "/refund",
  "/aup",
] as const;
export const DRAFT_LEGAL_ROUTES: readonly string[] = Object.entries(
  LEGAL_PUBLICATION,
)
  .filter(([, publication]) => publication.status === "draft")
  .map(([path]) => `/${path}`);
export const INDEXABLE_ROUTES = PUBLIC_CANONICAL_ROUTES.filter(
  (path) => !DRAFT_LEGAL_ROUTES.includes(path),
);

export function stripLocalePrefix(pathname: string): string {
  const segments = pathname.split("/");
  if (isSiteLocale(segments[1])) segments.splice(1, 1);
  return segments.join("/").replace(/\/+$/, "") || "/";
}

export function localizedPath(pathname: string, locale: SiteLocale): string {
  const path = stripLocalePrefix(pathname);
  if (!path.startsWith("/") || path.startsWith("//") || /[\\?#]/.test(path)) {
    throw new Error("Expected an internal pathname, not a URL");
  }
  return `/${locale}${path === "/" ? "" : path}`;
}

export const PRERENDER_PAGES = [
  ...PUBLIC_CANONICAL_ROUTES.map((path) => ({ path })),
  ...SITE_LOCALES.flatMap((locale) =>
    PUBLIC_CANONICAL_ROUTES.map((path) => ({
      path: localizedPath(path, locale),
    })),
  ),
];
export const PARAGLIDE_URL_PATTERNS = [
  {
    pattern: "/:path(.*)?",
    localized: SITE_LOCALES.map((locale): [SiteLocale, string] => [
      locale,
      `/${locale}/:path(.*)?`,
    ]),
  },
];
export const ogImagePath = (locale: SiteLocale) =>
  `/images/og-cover-${locale}.png`;
export const notFoundAssetPath = (locale: SiteLocale) => `/${locale}/404.html`;

export function readLocaleCookie(
  cookie: string | null,
): SiteLocale | undefined {
  const values = (cookie ?? "")
    .split(";")
    .map((part) => part.trim())
    .filter((part) => part.startsWith(`${LOCALE_COOKIE_NAME}=`));
  // Duplicate, encoded and malformed cookies are deliberately not trusted.
  if (values.length !== 1) return undefined;
  const value = values[0].slice(LOCALE_COOKIE_NAME.length + 1);
  return isSiteLocale(value) ? value : undefined;
}

export function preferredLocale(
  cookie: string | null,
  acceptLanguage: string | null,
): SiteLocale {
  const saved = readLocaleCookie(cookie);
  if (saved) return saved;
  const choices = (acceptLanguage ?? "")
    .split(",")
    .map((entry, order) => {
      const [rawTag, ...params] = entry.trim().toLowerCase().split(";");
      const tag = rawTag.trim();
      const qParam = params.find((param) => param.trim().startsWith("q="));
      const rawQ = qParam?.trim().slice(2);
      const q =
        rawQ === undefined
          ? 1
          : /^(?:0(?:\.\d{0,3})?|1(?:\.0{0,3})?)$/.test(rawQ)
            ? Number(rawQ)
            : 0;
      const locale =
        SITE_LOCALES.find((id) => id === tag) ??
        SITE_LOCALES.find((id) => id === tag.split("-")[0]);
      return { locale, q, order };
    })
    .filter((entry) => entry.locale && entry.q > 0)
    .sort((a, b) => b.q - a.q || a.order - b.order);
  return choices[0]?.locale ?? DEFAULT_LOCALE;
}

export function renderSitemap(): string {
  const entries = INDEXABLE_ROUTES.flatMap((path) => {
    const links = [
      ...SITE_LOCALES.map((locale) => ({
        lang: LOCALE_METADATA[locale].htmlLang,
        href: SITE_ORIGIN + localizedPath(path, locale),
      })),
      {
        lang: "x-default",
        href: SITE_ORIGIN + localizedPath(path, DEFAULT_LOCALE),
      },
    ]
      .map(
        ({ lang, href }) =>
          `    <xhtml:link rel="alternate" hreflang="${lang}" href="${href}" />`,
      )
      .join("\n");
    return SITE_LOCALES.map(
      (locale) =>
        `  <url>\n    <loc>${SITE_ORIGIN}${localizedPath(path, locale)}</loc>\n${links}\n  </url>`,
    );
  });
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${entries.join("\n")}\n</urlset>\n`;
}
export const renderRobots = () =>
  `User-agent: *\nAllow: /\n\nSitemap: ${SITE_ORIGIN}/sitemap.xml\n`;

export function serializeJsonLd(value: unknown): string {
  return JSON.stringify(value)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

export function buildStructuredData() {
  // Brand identity only: no unverified legal entity, address, prices or entitlements.
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": `${SITE_ORIGIN}/#organization`,
        name: "Lateron",
        url: SITE_ORIGIN,
        logo: `${SITE_ORIGIN}/images/lateron-logo.png`,
      },
      {
        "@type": "SoftwareApplication",
        "@id": `${SITE_ORIGIN}/#application`,
        name: "Lateron",
        url: APP_ORIGIN,
        operatingSystem: "Web",
        publisher: { "@id": `${SITE_ORIGIN}/#organization` },
      },
    ],
  };
}
