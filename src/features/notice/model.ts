export type SiteNoticeTone = "info" | "promo" | "warning";

export interface SiteNotice {
  id: string;
  message: string;
  badge?: string;
  actionLabel?: string;
  actionUrl?: string | null;
  tone: SiteNoticeTone;
  dismissible: boolean;
  /** 生效窗口两端均为 ISO 8601 时间字符串。 */
  startsAt?: string | null;
  endsAt?: string | null;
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
