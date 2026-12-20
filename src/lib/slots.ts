import { useQuery } from "@tanstack/react-query";
import { apiRequest } from "./api";

export type DownloadTargetKey =
  | "macos-arm64"
  | "macos-x64"
  | "windows-x64"
  | "windows-arm64"
  | "linux-appimage"
  | "linux-deb"
  | "ios-app-store"
  | "android-apk"
  | "android-google-play";

export interface ReleaseArtifact {
  url: string;
  fileName?: string;
  size?: string;
  sha256?: string;
}

export interface ReleaseManifest {
  version: string | null;
  publishedAt?: string | null;
  releaseNotesUrl?: string | null;
  artifacts: Partial<Record<DownloadTargetKey, ReleaseArtifact>>;
}

export type AiPackKey = "small" | "medium" | "large";

export interface PricingPlanOverride {
  price?: string;
  originalPrice?: string | null;
  earlyBirdActive?: boolean;
  checkoutUrl?: string | null;
}

export interface AiPackOverride {
  price?: string;
  points?: string;
  unitPrice?: string;
  checkoutUrl?: string | null;
  featured?: boolean;
}

export interface PricingCatalogOverride {
  free?: {
    price?: string;
  };
  pro?: PricingPlanOverride;
  packs?: Partial<Record<AiPackKey, AiPackOverride>>;
}

export type SiteNoticeTone = "info" | "promo" | "warning";

export interface SiteNotice {
  id: string;
  message: string;
  badge?: string;
  actionLabel?: string;
  actionUrl?: string | null;
  tone: SiteNoticeTone;
  dismissible: boolean;
  startsAt?: string | null;
  endsAt?: string | null;
}

export type FeatureShowcaseKey = "parse" | "read" | "organize" | "sync";

export interface ImagePairSlot {
  lightImage: string | null;
  darkImage: string | null;
}

/**
 * Centralized content & API slot configuration.
 *
 * The preview images are optional; public API paths use the site's origin.
 * - `productPreview`: set public image paths (e.g. "/images/preview-light.png")
 *   to replace the built-in pure-CSS homepage preview (desktop + mobile).
 * - `featurePreviews`: per-feature screenshot slots for the interactive homepage
 *   feature showcase (`parse`, `read`, `organize`, `sync`).
 * - `endpoints.releases`: same-origin API path (e.g. "/api/v1/releases/latest")
 *   returning a ReleaseManifest (or `{ data: ReleaseManifest }`).
 * - `endpoints.pricing`: same-origin API path (e.g. "/api/v1/pricing")
 *   returning a PricingCatalogOverride (or `{ data: PricingCatalogOverride }`).
 * - `endpoints.notice`: optional same-origin API path (e.g. "/api/v1/site/notice")
 *   returning a SiteNotice (or `{ data: SiteNotice | null }`). When unset, empty,
 *   outside its active time window, or dismissed by the visitor, nothing renders.
 */
export const SITE_SLOTS = {
  productPreview: {
    lightImage: "/images/preview-desktop-light.webp" as string | null,
    darkImage: "/images/preview-desktop-dark.webp" as string | null,
    mobileLightImage: null as string | null,
    mobileDarkImage: null as string | null,
  },
  featurePreviews: {
    parse: { lightImage: null, darkImage: null },
    read: { lightImage: null, darkImage: null },
    organize: { lightImage: null, darkImage: null },
    sync: { lightImage: null, darkImage: null },
  } as Record<FeatureShowcaseKey, ImagePairSlot>,
  endpoints: {
    releases: "/api/v1/releases/latest",
    pricing: "/api/v1/pricing",
    notice: null as string | null,
  },
};

export const DEFAULT_RELEASE_MANIFEST: ReleaseManifest = {
  version: null,
  publishedAt: null,
  releaseNotesUrl: null,
  artifacts: {},
};

const DOWNLOAD_TARGET_KEYS = new Set<DownloadTargetKey>([
  "macos-arm64",
  "macos-x64",
  "windows-x64",
  "windows-arm64",
  "linux-appimage",
  "linux-deb",
  "ios-app-store",
  "android-apk",
  "android-google-play",
]);

const AI_PACK_KEYS: readonly AiPackKey[] = ["small", "medium", "large"];
const SITE_NOTICE_TONES = new Set<SiteNoticeTone>(["info", "promo", "warning"]);

export function sanitizeActionUrl(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed || /[\\\p{Cc}]/u.test(trimmed)) return null;
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.href;
    }
  } catch {
    return null;
  }
  return null;
}

export function isExternalActionUrl(url: string): boolean {
  return url.startsWith("https://") || url.startsWith("http://");
}

function unwrapPayload(raw: unknown): Record<string, unknown> {
  if (!raw || typeof raw !== "object") return {};
  const record = raw as Record<string, unknown>;
  if (record.data && typeof record.data === "object") {
    return record.data as Record<string, unknown>;
  }
  return record;
}

function readOptionalString(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

export function normalizeReleaseManifest(raw: unknown): ReleaseManifest {
  const payload = unwrapPayload(raw);
  const rawArtifacts =
    payload.artifacts && typeof payload.artifacts === "object"
      ? (payload.artifacts as Record<string, unknown>)
      : {};

  const artifacts: Partial<Record<DownloadTargetKey, ReleaseArtifact>> = {};
  for (const [key, entry] of Object.entries(rawArtifacts)) {
    if (!DOWNLOAD_TARGET_KEYS.has(key as DownloadTargetKey)) continue;
    if (!entry || typeof entry !== "object") continue;
    const record = entry as Record<string, unknown>;
    const url = sanitizeActionUrl(record.url);
    if (!url) continue;
    artifacts[key as DownloadTargetKey] = {
      url,
      fileName: readOptionalString(record.fileName),
      size: readOptionalString(record.size),
      sha256: readOptionalString(record.sha256),
    };
  }

  return {
    version: readOptionalString(payload.version) ?? null,
    publishedAt: readOptionalString(payload.publishedAt) ?? null,
    releaseNotesUrl: sanitizeActionUrl(payload.releaseNotesUrl),
    artifacts,
  };
}

export function normalizePricingCatalog(raw: unknown): PricingCatalogOverride {
  const payload = unwrapPayload(raw);
  const result: PricingCatalogOverride = {};

  if (payload.free && typeof payload.free === "object") {
    const freeRecord = payload.free as Record<string, unknown>;
    const price = readOptionalString(freeRecord.price);
    if (price) {
      result.free = { price };
    }
  }

  if (payload.pro && typeof payload.pro === "object") {
    const proRecord = payload.pro as Record<string, unknown>;
    const pro: PricingPlanOverride = {};
    const price = readOptionalString(proRecord.price);
    if (price) pro.price = price;
    if (proRecord.originalPrice === null) {
      pro.originalPrice = null;
    } else {
      const originalPrice = readOptionalString(proRecord.originalPrice);
      if (originalPrice) pro.originalPrice = originalPrice;
    }
    if (typeof proRecord.earlyBirdActive === "boolean") {
      pro.earlyBirdActive = proRecord.earlyBirdActive;
    }
    const checkoutUrl = sanitizeActionUrl(proRecord.checkoutUrl);
    if (checkoutUrl) pro.checkoutUrl = checkoutUrl;
    if (Object.keys(pro).length > 0) {
      result.pro = pro;
    }
  }

  if (payload.packs && typeof payload.packs === "object") {
    const rawPacks = payload.packs as Record<string, unknown>;
    const packs: Partial<Record<AiPackKey, AiPackOverride>> = {};
    for (const key of AI_PACK_KEYS) {
      const entry = rawPacks[key];
      if (!entry || typeof entry !== "object") continue;
      const record = entry as Record<string, unknown>;
      const pack: AiPackOverride = {};
      const price = readOptionalString(record.price);
      const points = readOptionalString(record.points);
      const unitPrice = readOptionalString(record.unitPrice);
      const checkoutUrl = sanitizeActionUrl(record.checkoutUrl);
      if (price) pack.price = price;
      if (points) pack.points = points;
      if (unitPrice) pack.unitPrice = unitPrice;
      if (checkoutUrl) pack.checkoutUrl = checkoutUrl;
      if (typeof record.featured === "boolean") pack.featured = record.featured;
      if (Object.keys(pack).length > 0) {
        packs[key] = pack;
      }
    }
    if (Object.keys(packs).length > 0) {
      result.packs = packs;
    }
  }

  return result;
}

function readOptionalTimestamp(value: unknown): string | null {
  const raw = readOptionalString(value);
  if (!raw) return null;
  return Number.isNaN(Date.parse(raw)) ? null : raw;
}

export function normalizeSiteNotice(raw: unknown): SiteNotice | null {
  if (!raw || typeof raw !== "object") return null;
  const record = raw as Record<string, unknown>;
  const payload =
    "data" in record
      ? record.data && typeof record.data === "object"
        ? (record.data as Record<string, unknown>)
        : null
      : record;
  if (!payload) return null;
  if (payload.enabled === false) return null;

  const message = readOptionalString(payload.message);
  if (!message) return null;

  const toneCandidate = readOptionalString(payload.tone);
  const tone: SiteNoticeTone =
    toneCandidate && SITE_NOTICE_TONES.has(toneCandidate as SiteNoticeTone)
      ? (toneCandidate as SiteNoticeTone)
      : "info";

  const actionUrl = sanitizeActionUrl(payload.actionUrl);
  const actionLabel = actionUrl
    ? readOptionalString(payload.actionLabel)
    : undefined;

  return {
    id: readOptionalString(payload.id) ?? message,
    message,
    badge: readOptionalString(payload.badge),
    actionLabel,
    actionUrl: actionLabel ? actionUrl : null,
    tone,
    dismissible:
      typeof payload.dismissible === "boolean" ? payload.dismissible : true,
    startsAt: readOptionalTimestamp(payload.startsAt),
    endsAt: readOptionalTimestamp(payload.endsAt),
  };
}

export function isSiteNoticeActive(
  notice: SiteNotice | null | undefined,
  nowMs: number = Date.now(),
): notice is SiteNotice {
  if (!notice) return false;
  if (notice.startsAt) {
    const startMs = Date.parse(notice.startsAt);
    if (!Number.isNaN(startMs) && nowMs < startMs) return false;
  }
  if (notice.endsAt) {
    const endMs = Date.parse(notice.endsAt);
    if (!Number.isNaN(endMs) && nowMs >= endMs) return false;
  }
  return true;
}

export async function fetchReleaseManifest(
  endpoint: string,
  signal?: AbortSignal,
): Promise<ReleaseManifest> {
  const { body } = await apiRequest<unknown>(endpoint, { signal });
  return normalizeReleaseManifest(body);
}

export async function fetchPricingCatalog(
  endpoint: string,
  signal?: AbortSignal,
): Promise<PricingCatalogOverride> {
  const { body } = await apiRequest<unknown>(endpoint, { signal });
  return normalizePricingCatalog(body);
}

export async function fetchSiteNotice(
  endpoint: string,
  signal?: AbortSignal,
): Promise<SiteNotice | null> {
  const { body } = await apiRequest<unknown>(endpoint, { signal });
  return normalizeSiteNotice(body);
}

export function useReleaseManifest(
  endpoint: string | null = SITE_SLOTS.endpoints.releases,
): ReleaseManifest {
  const query = useQuery({
    queryKey: ["slots", "releases", endpoint],
    queryFn: ({ signal }) => fetchReleaseManifest(endpoint!, signal),
    enabled: typeof window !== "undefined" && Boolean(endpoint),
    retry: false,
    staleTime: 5 * 60_000,
  });
  return query.data ?? DEFAULT_RELEASE_MANIFEST;
}

export function usePricingCatalog(
  endpoint: string | null = SITE_SLOTS.endpoints.pricing,
): PricingCatalogOverride | undefined {
  const query = useQuery({
    queryKey: ["slots", "pricing", endpoint],
    queryFn: ({ signal }) => fetchPricingCatalog(endpoint!, signal),
    enabled: typeof window !== "undefined" && Boolean(endpoint),
    retry: false,
    staleTime: 5 * 60_000,
  });
  return query.data;
}

export function useSiteNotice(
  endpoint: string | null = SITE_SLOTS.endpoints.notice,
): SiteNotice | null {
  const query = useQuery({
    queryKey: ["slots", "notice", endpoint],
    queryFn: ({ signal }) => fetchSiteNotice(endpoint!, signal),
    enabled: typeof window !== "undefined" && Boolean(endpoint),
    retry: false,
    staleTime: 5 * 60_000,
  });
  return isSiteNoticeActive(query.data) ? query.data : null;
}
