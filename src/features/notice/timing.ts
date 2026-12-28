import type { SiteNotice } from "./model";

export function nextNoticeBoundaryDelay(
  notice: SiteNotice | null | undefined,
  now: number,
): number | null {
  if (!notice) return null;
  const future = [notice.startsAt, notice.endsAt].flatMap((value) => {
    const time = value ? Date.parse(value) : NaN;
    return Number.isFinite(time) && time > now ? [time] : [];
  });
  return future.length
    ? Math.min(Math.min(...future) - now, 2_147_483_647)
    : null;
}
