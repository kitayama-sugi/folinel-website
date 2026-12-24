import type { CSSProperties } from "react";
import type { LibrarySort, LibraryViewMode } from "./model";
import { readLocalValue, writeLocalValue } from "./storage";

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
export const CARD_DISPLAY_STORAGE_KEY = "lateron.library.card-display.v1";

export interface LibraryCardDisplay {
  showTags: boolean;
  showFolder: boolean;
  showProgress: boolean;
  showHighlights: boolean;
  showFloatingActions: boolean;
}

export const DEFAULT_CARD_DISPLAY: LibraryCardDisplay = {
  showTags: true,
  showFolder: true,
  showProgress: true,
  showHighlights: true,
  showFloatingActions: true,
};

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
    const raw = readLocalValue(APPEARANCE_STORAGE_KEY).value;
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
    writeLocalValue(APPEARANCE_STORAGE_KEY, JSON.stringify(next));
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
  return readLocalValue(VIEW_MODE_STORAGE_KEY).value === "list"
    ? "list"
    : "grid";
}

export function writeStoredViewMode(next: LibraryViewMode): void {
  writeLocalValue(VIEW_MODE_STORAGE_KEY, next);
}

export function readStoredSort(): LibrarySort {
  const stored = readLocalValue(SORT_MODE_STORAGE_KEY).value;
  return stored === "oldest" || stored === "title" ? stored : "newest";
}

export function writeStoredSort(next: LibrarySort): void {
  writeLocalValue(SORT_MODE_STORAGE_KEY, next);
}

export function normalizeCardDisplay(raw: unknown): LibraryCardDisplay {
  if (!raw || typeof raw !== "object") return { ...DEFAULT_CARD_DISPLAY };
  const record = raw as Partial<Record<keyof LibraryCardDisplay, unknown>>;
  return {
    showTags:
      typeof record.showTags === "boolean"
        ? record.showTags
        : DEFAULT_CARD_DISPLAY.showTags,
    showFolder:
      typeof record.showFolder === "boolean"
        ? record.showFolder
        : DEFAULT_CARD_DISPLAY.showFolder,
    showProgress:
      typeof record.showProgress === "boolean"
        ? record.showProgress
        : DEFAULT_CARD_DISPLAY.showProgress,
    showHighlights:
      typeof record.showHighlights === "boolean"
        ? record.showHighlights
        : DEFAULT_CARD_DISPLAY.showHighlights,
    showFloatingActions:
      typeof record.showFloatingActions === "boolean"
        ? record.showFloatingActions
        : DEFAULT_CARD_DISPLAY.showFloatingActions,
  };
}

export function readStoredCardDisplay(): LibraryCardDisplay {
  const raw = readLocalValue(CARD_DISPLAY_STORAGE_KEY).value;
  if (!raw) return { ...DEFAULT_CARD_DISPLAY };
  try {
    return normalizeCardDisplay(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_CARD_DISPLAY };
  }
}

export function writeStoredCardDisplay(
  next: LibraryCardDisplay,
): LibraryCardDisplay {
  const normalized = normalizeCardDisplay(next);
  writeLocalValue(CARD_DISPLAY_STORAGE_KEY, JSON.stringify(normalized));
  return normalized;
}

export type TranslationTargetLanguage =
  "auto" | "zh-CN" | "zh-TW" | "en" | "ja" | "ko" | "fr" | "de" | "es";

export type ResolvedTranslationLanguage = Exclude<
  TranslationTargetLanguage,
  "auto"
>;

export interface TranslationLanguageOption {
  code: ResolvedTranslationLanguage;
  nativeLabel: string;
  promptName: string;
}

export const TRANSLATION_LANGUAGE_STORAGE_KEY =
  "lateron.reader.translation-language.v1";
export const TRANSLATION_LANGUAGE_CHANGE_EVENT =
  "lateron-translation-language-change";
export const DEFAULT_TRANSLATION_LANGUAGE: TranslationTargetLanguage = "auto";

export const TRANSLATION_LANGUAGE_OPTIONS: readonly TranslationLanguageOption[] =
  [
    {
      code: "zh-CN",
      nativeLabel: "简体中文",
      promptName: "Simplified Chinese",
    },
    {
      code: "zh-TW",
      nativeLabel: "繁體中文",
      promptName: "Traditional Chinese",
    },
    { code: "en", nativeLabel: "English", promptName: "English" },
    { code: "ja", nativeLabel: "日本語", promptName: "Japanese" },
    { code: "ko", nativeLabel: "한국어", promptName: "Korean" },
    { code: "fr", nativeLabel: "Français", promptName: "French" },
    { code: "de", nativeLabel: "Deutsch", promptName: "German" },
    { code: "es", nativeLabel: "Español", promptName: "Spanish" },
  ] as const;

const VALID_TRANSLATION_LANGUAGES = new Set<string>([
  "auto",
  ...TRANSLATION_LANGUAGE_OPTIONS.map((item) => item.code),
]);

export function normalizeTranslationLanguage(
  raw: unknown,
): TranslationTargetLanguage {
  return typeof raw === "string" && VALID_TRANSLATION_LANGUAGES.has(raw)
    ? (raw as TranslationTargetLanguage)
    : DEFAULT_TRANSLATION_LANGUAGE;
}

export function readStoredTranslationLanguage(): TranslationTargetLanguage {
  return normalizeTranslationLanguage(
    readLocalValue(TRANSLATION_LANGUAGE_STORAGE_KEY).value,
  );
}

export function writeStoredTranslationLanguage(
  next: TranslationTargetLanguage,
): TranslationTargetLanguage {
  const normalized = normalizeTranslationLanguage(next);
  if (writeLocalValue(TRANSLATION_LANGUAGE_STORAGE_KEY, normalized)) {
    window.dispatchEvent(new Event(TRANSLATION_LANGUAGE_CHANGE_EVENT));
  }
  return normalized;
}

export function resolveTranslationLanguage(
  preference: TranslationTargetLanguage,
  appLocale: string,
): TranslationLanguageOption {
  const targetCode: ResolvedTranslationLanguage =
    preference === "auto"
      ? appLocale.toLowerCase().startsWith("en")
        ? "en"
        : "zh-CN"
      : preference;
  return (
    TRANSLATION_LANGUAGE_OPTIONS.find((item) => item.code === targetCode) ??
    TRANSLATION_LANGUAGE_OPTIONS[0]!
  );
}
