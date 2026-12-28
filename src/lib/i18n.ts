import {
  deLocalizeUrl,
  getLocale,
  localizeHref,
  localizeUrl,
  setLocale,
  type Locale,
} from "../paraglide/runtime.js";
import {
  DEFAULT_LOCALE,
  LOCALE_COOKIE_MAX_AGE,
  LOCALE_COOKIE_NAME,
  LOCALE_METADATA,
  LOCALE_STORAGE_KEY,
  PUBLIC_CANONICAL_ROUTES,
  SITE_LOCALES,
  isSiteLocale,
} from "./siteConfig";

export type { Locale };
export { getLocale, localizeHref };
export const locales = SITE_LOCALES;

export interface LocaleOption {
  code: Locale;
  shortLabel: string;
  nativeLabel: string;
  htmlLang: string;
}
export const LOCALE_OPTIONS: readonly LocaleOption[] = locales.map((code) => ({
  code,
  ...LOCALE_METADATA[code],
}));
export function getLocaleOption(locale: Locale = getLocale()): LocaleOption {
  return (
    LOCALE_OPTIONS.find((item) => item.code === locale) ??
    LOCALE_OPTIONS.find((item) => item.code === DEFAULT_LOCALE)!
  );
}
export function getHtmlLang(locale: Locale = getLocale()): string {
  return getLocaleOption(locale).htmlLang;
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
      href: localizeHref(canonicalPath, { locale: DEFAULT_LOCALE }),
    },
  ];
}

export function saveLocalePreference(locale: Locale): void {
  if (!isSiteLocale(locale) || typeof window === "undefined") return;
  try {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, locale);
  } catch {
    /* Storage may be disabled. */
  }
  try {
    document.cookie = `${LOCALE_COOKIE_NAME}=${locale}; Path=/; Max-Age=${LOCALE_COOKIE_MAX_AGE}; SameSite=Lax${window.location.protocol === "https:" ? "; Secure" : ""}`;
  } catch {
    /* Cookies may be disabled; the migration shell still uses localStorage. */
  }
}
export function switchLocale(targetLocale: Locale): void {
  saveLocalePreference(targetLocale);
  if (targetLocale === getLocale()) return;
  void setLocale(targetLocale);
}

/**
 * No-cookie requests deliberately retain the static migration shell: the edge cannot
 * read legacy localStorage. Explicit locale URLs never redirect or overwrite that
 * legacy value. Successful migration synchronizes a host-only preference cookie.
 */
export const LOCALE_REDIRECT_SCRIPT = `(function(){try{
var p=window.location.pathname||"/",supported=${JSON.stringify(SITE_LOCALES)},key=${JSON.stringify(LOCALE_STORAGE_KEY)},cookieName=${JSON.stringify(LOCALE_COOKIE_NAME)};
function valid(v){return typeof v==="string"&&supported.indexOf(v)!==-1;}
function cookie(v){try{document.cookie=cookieName+"="+v+"; Path=/; Max-Age=${LOCALE_COOKIE_MAX_AGE}; SameSite=Lax"+(window.location.protocol==="https:"?"; Secure":"");}catch(e){}}
var saved=null;try{var s=window.localStorage.getItem(key);if(s&&valid(s.toLowerCase()))saved=s.toLowerCase();}catch(e){}
var first=p.split("/")[1];if(valid(first)){if(saved)cookie(saved);return;}
var clean=p.replace(/\\/+$/,"")||"/";if(${JSON.stringify(PUBLIC_CANONICAL_ROUTES)}.indexOf(clean)===-1)return;
var pick=saved;try{var cookies=document.cookie.split(";").map(function(v){return v.trim();}).filter(function(v){return v.indexOf(cookieName+"=")===0;});var c=cookies.length===1?cookies[0].slice(cookieName.length+1):null;if(!pick&&valid(c))pick=c;}catch(e){}
if(!pick&&typeof navigator!=="undefined"){var langs=Array.isArray(navigator.languages)&&navigator.languages.length?navigator.languages:(navigator.language?[navigator.language]:[]);for(var i=0;i<langs.length;i++){var raw=String(langs[i]||"").toLowerCase();var base=raw.split("-")[0];if(valid(raw)||valid(base)){pick=valid(raw)?raw:base;break;}}}
if(!pick)pick=${JSON.stringify(DEFAULT_LOCALE)};try{window.localStorage.setItem(key,pick);}catch(e){}cookie(pick);
var next="/"+pick+(clean==="/"?"":clean)+window.location.search+window.location.hash;if(next!==p+window.location.search+window.location.hash)window.location.replace(next);
}catch(e){}})();`;
