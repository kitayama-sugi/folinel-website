import {
  baseLocale,
  deLocalizeUrl,
  extractLocaleFromUrl,
  getLocale,
  isLocale,
  localStorageKey,
  locales,
  localizeHref,
  localizeUrl,
  setLocale,
  toLocale,
  type Locale,
} from "../paraglide/runtime.js";

export type { Locale };
export { baseLocale, getLocale, isLocale, locales, localizeHref, toLocale };

export interface LocaleOption {
  code: Locale;
  shortLabel: string;
  nativeLabel: string;
  htmlLang: string;
  intlLocale: string;
}

const LOCALE_META: Record<Locale, Omit<LocaleOption, "code">> = {
  zh: {
    shortLabel: "中文",
    nativeLabel: "简体中文",
    htmlLang: "zh-CN",
    intlLocale: "zh-CN",
  },
  en: {
    shortLabel: "EN",
    nativeLabel: "English",
    htmlLang: "en",
    intlLocale: "en-US",
  },
};

export const LOCALE_OPTIONS: readonly LocaleOption[] = locales.map((code) => ({
  code,
  ...LOCALE_META[code],
}));

export function getLocaleOption(locale: Locale = getLocale()): LocaleOption {
  return (
    LOCALE_OPTIONS.find((item) => item.code === locale) ?? LOCALE_OPTIONS[0]
  );
}

export function getHtmlLang(locale: Locale = getLocale()): string {
  return getLocaleOption(locale).htmlLang;
}

export function getIntlLocale(locale: Locale = getLocale()): string {
  return getLocaleOption(locale).intlLocale;
}

export function rewriteInputUrl(url: URL): URL {
  return deLocalizeUrl(url);
}

export function rewriteOutputUrl(url: URL, locale: Locale = getLocale()): URL {
  return localizeUrl(url, { locale });
}

export function getAlternateLinks(pathname: string) {
  const canonicalPath = deLocalizeUrl(
    new URL(pathname || "/", "https://lateron.invalid"),
  ).pathname;

  return [
    ...locales.map((locale) => ({
      rel: "alternate" as const,
      hrefLang: getHtmlLang(locale),
      href: localizeHref(canonicalPath, { locale }),
    })),
    {
      rel: "alternate" as const,
      hrefLang: "x-default",
      href: localizeHref(canonicalPath, { locale: baseLocale }),
    },
  ];
}

export function resolvePreferredLocale(
  stored: unknown,
  navigatorLanguages?: readonly string[],
): Locale {
  const fromStorage = toLocale(stored);
  if (fromStorage) return fromStorage;

  if (navigatorLanguages) {
    for (const raw of navigatorLanguages) {
      const exact = toLocale(raw);
      if (exact) return exact;
      const base = raw.split("-")[0];
      const matched = toLocale(base);
      if (matched) return matched;
    }
  }

  return baseLocale;
}

export function hasLocalePrefix(pathname: string): boolean {
  return (
    extractLocaleFromUrl(
      new URL(pathname || "/", "https://lateron.invalid"),
    ) !== undefined
  );
}

export function buildLocalizedDestination(
  href: string,
  targetLocale: Locale,
): string {
  const current = new URL(href, "https://lateron.invalid");
  const localized = localizeUrl(current, { locale: targetLocale });
  return `${localized.pathname}${localized.search}${localized.hash}`;
}

export function switchLocale(targetLocale: Locale): void {
  if (targetLocale === getLocale()) return;
  void setLocale(targetLocale);
}

/**
 * Synchronous bootstrap snippet injected into <head>.
 * When a user lands on an unprefixed static path (e.g. `/` or `/status`),
 * redirects immediately to their saved or browser-preferred `/<locale>/...` URL.
 */
export const LOCALE_REDIRECT_SCRIPT = `(function(){try{var p=window.location.pathname||"/";var segs=p.split("/").filter(Boolean);var supported=${JSON.stringify(locales)};var first=segs[0]?segs[0].toLowerCase():"";if(supported.indexOf(first)!==-1)return;var pick=null;try{var saved=window.localStorage.getItem(${JSON.stringify(localStorageKey)});if(saved&&supported.indexOf(saved.toLowerCase())!==-1)pick=saved.toLowerCase();}catch(e){}if(!pick&&typeof navigator!=="undefined"){var langs=Array.isArray(navigator.languages)&&navigator.languages.length?navigator.languages:(navigator.language?[navigator.language]:[]);for(var i=0;i<langs.length;i++){var raw=String(langs[i]||"").toLowerCase();if(supported.indexOf(raw)!==-1){pick=raw;break;}var base=raw.split("-")[0];if(supported.indexOf(base)!==-1){pick=base;break;}}}if(!pick)pick=${JSON.stringify(baseLocale)};var clean=p.replace(/^\\/+|\\/+$/g,"");var next="/"+pick+(clean?"/"+clean:"")+window.location.search+window.location.hash;if(next!==p+window.location.search+window.location.hash){window.location.replace(next);}}catch(e){}})();`;
