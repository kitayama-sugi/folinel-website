import type { ReleaseManifest } from "./model";

export type ReleaseState =
  | "unconfigured"
  | "loading"
  | "error"
  | "stale"
  | "refreshing"
  | "empty"
  | "ready";
export function getReleaseState(query: {
  configured: boolean;
  data?: ReleaseManifest;
  isPending: boolean;
  isError: boolean;
  isFetching: boolean;
}): ReleaseState {
  if (!query.configured) return "unconfigured";
  if (query.isError) return query.data ? "stale" : "error";
  if (query.isPending) return "loading";
  if (query.isFetching) return "refreshing";
  return Object.keys(query.data?.artifacts ?? {}).length ? "ready" : "empty";
}

export function formatReleaseVersion(version: string) {
  return version.trim().replace(/^v+(?=\d)/i, "");
}
export function formatReleaseDate(
  value: string | null | undefined,
  locale: string,
) {
  if (!value || Number.isNaN(Date.parse(value))) return null;
  return new Intl.DateTimeFormat(locale, {
    year: "numeric",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(new Date(value));
}
export function validChecksum(value?: string) {
  return value && /^[a-f0-9]{64}$/i.test(value) ? value.toLowerCase() : null;
}

export function detectPlatform(
  userAgent: string,
  touchPoints = 0,
): string | null {
  if (
    /iPad|iPhone|iPod/i.test(userAgent) ||
    (/Macintosh/i.test(userAgent) && touchPoints > 1)
  )
    return "ios";
  if (/Android/i.test(userAgent)) return "android";
  if (/Windows/i.test(userAgent)) return "windows";
  if (/Macintosh|Mac OS/i.test(userAgent)) return "macos";
  if (/Linux/i.test(userAgent)) return "linux";
  return null;
}
