import { sanitizeActionUrl } from "../../lib/actionUrls";
import { readOptionalString } from "../../lib/payload";
import type { SiteNotice, SiteNoticeTone } from "./model";

const SITE_NOTICE_TONES = new Set<SiteNoticeTone>(["info", "promo", "warning"]);

function readOptionalTimestamp(value: unknown): string | null {
  const raw = readOptionalString(value);
  if (!raw) return null;
  return Number.isNaN(Date.parse(raw)) ? null : raw;
}

export function normalizeSiteNotice(raw: unknown): SiteNotice | null {
  if (!raw || typeof raw !== "object") return null;
  const record = raw as Record<string, unknown>;
  // Unlike release/pricing, an explicit empty or malformed envelope means no notice.
  const payload =
    "data" in record
      ? record.data && typeof record.data === "object"
        ? (record.data as Record<string, unknown>)
        : null
      : record;
  if (!payload || payload.enabled === false) return null;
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
