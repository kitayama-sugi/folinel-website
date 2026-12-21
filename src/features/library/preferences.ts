import type { CSSProperties } from "react";
import type { LibrarySort, LibraryViewMode } from "./model";

export type ReaderFontFamily = "sans" | "serif" | "mono";
export type ReaderLineHeight = "compact" | "standard" | "relaxed";
export type ReaderWidth = "narrow" | "standard" | "wide";

export interface ReaderAppearance {
  font: ReaderFontFamily;
  size: number;
  lineHeight: ReaderLineHeight;
  width: ReaderWidth;
}

export const APPEARANCE_STORAGE_KEY = "lateron.reader.appearance.v1";
export const VIEW_MODE_STORAGE_KEY = "lateron.library.view-mode.v1";
export const SORT_MODE_STORAGE_KEY = "lateron.library.sort.v1";

export const DEFAULT_APPEARANCE: ReaderAppearance = {
  font: "sans",
  size: 17,
  lineHeight: "standard",
  width: "standard",
};

export const MIN_FONT_SIZE = 14;
export const MAX_FONT_SIZE = 24;

export function readStoredAppearance(): ReaderAppearance {
  if (typeof window === "undefined") return DEFAULT_APPEARANCE;
  try {
    const raw = window.localStorage.getItem(APPEARANCE_STORAGE_KEY);
    if (!raw) return DEFAULT_APPEARANCE;
    const parsed = JSON.parse(raw) as Partial<ReaderAppearance>;
    const font: ReaderFontFamily =
      parsed.font === "serif" || parsed.font === "mono" ? parsed.font : "sans";
    const size =
      typeof parsed.size === "number" && Number.isFinite(parsed.size)
        ? Math.max(
            MIN_FONT_SIZE,
            Math.min(MAX_FONT_SIZE, Math.round(parsed.size)),
          )
        : DEFAULT_APPEARANCE.size;
    const lineHeight: ReaderLineHeight =
      parsed.lineHeight === "compact" || parsed.lineHeight === "relaxed"
        ? parsed.lineHeight
        : "standard";
    const width: ReaderWidth =
      parsed.width === "narrow" || parsed.width === "wide"
        ? parsed.width
        : "standard";
    return { font, size, lineHeight, width };
  } catch {
    return DEFAULT_APPEARANCE;
  }
}

export function writeStoredAppearance(next: ReaderAppearance): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(APPEARANCE_STORAGE_KEY, JSON.stringify(next));
  } catch {
    /* Ignore storage errors */
  }
}

export function isDefaultReaderAppearance(
  appearance: ReaderAppearance,
): boolean {
  return (
    appearance.font === DEFAULT_APPEARANCE.font &&
    appearance.size === DEFAULT_APPEARANCE.size &&
    appearance.lineHeight === DEFAULT_APPEARANCE.lineHeight &&
    appearance.width === DEFAULT_APPEARANCE.width
  );
}

export function appearanceCssVars(appearance: ReaderAppearance): CSSProperties {
  const fontMap: Record<ReaderFontFamily, string> = {
    sans: "var(--font-sans)",
    serif:
      '"Noto Serif SC", "Songti SC", "Source Han Serif SC", Georgia, "Times New Roman", serif',
    mono: 'ui-monospace, "SFMono-Regular", Menlo, Monaco, Consolas, monospace',
  };
  const lineMap: Record<ReaderLineHeight, string> = {
    compact: "1.6",
    standard: "1.82",
    relaxed: "2.05",
  };
  const widthMap: Record<ReaderWidth, string> = {
    narrow: "600px",
    standard: "700px",
    wide: "840px",
  };
  return {
    "--reader-font": fontMap[appearance.font],
    "--reader-size": `${appearance.size}px`,
    "--reader-lh": lineMap[appearance.lineHeight],
    "--reader-width": widthMap[appearance.width],
  } as CSSProperties;
}

export function readStoredViewMode(): LibraryViewMode {
  if (typeof window === "undefined") return "grid";
  try {
    return window.localStorage.getItem(VIEW_MODE_STORAGE_KEY) === "list"
      ? "list"
      : "grid";
  } catch {
    return "grid";
  }
}

export function writeStoredViewMode(next: LibraryViewMode): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(VIEW_MODE_STORAGE_KEY, next);
  } catch {
    /* Ignore storage errors */
  }
}

export function readStoredSort(): LibrarySort {
  if (typeof window === "undefined") return "newest";
  try {
    const stored = window.localStorage.getItem(SORT_MODE_STORAGE_KEY);
    return stored === "oldest" || stored === "title" ? stored : "newest";
  } catch {
    return "newest";
  }
}

export function writeStoredSort(next: LibrarySort): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(SORT_MODE_STORAGE_KEY, next);
  } catch {
    /* Ignore storage errors */
  }
}
