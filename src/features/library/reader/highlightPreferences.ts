import type { MarkColor, MarkStyle } from "../api";
import { readLocalValue, writeLocalValue } from "../storage";

export const MARK_COLORS: readonly MarkColor[] = [
  "pink",
  "purple",
  "blue",
  "green",
  "yellow",
];
export const MARK_STYLES: readonly MarkStyle[] = [
  "background",
  "underline",
  "wavy",
];
export const MARK_COLOR_SWATCH: Record<MarkColor, string> = {
  pink: "#e85d7c",
  purple: "#8f62e8",
  blue: "#3d8bfd",
  green: "#2ea85d",
  yellow: "#d9921a",
};
const HIGHLIGHT_COLOR_STORAGE_KEY = "lateron.reader.highlightColor";
const HIGHLIGHT_STYLE_STORAGE_KEY = "lateron.reader.highlightStyle";

export function readStoredHighlightColor(): MarkColor {
  const raw = readLocalValue(HIGHLIGHT_COLOR_STORAGE_KEY).value;
  return MARK_COLORS.find((color) => color === raw) ?? "purple";
}

export function readStoredHighlightStyle(): MarkStyle {
  const raw = readLocalValue(HIGHLIGHT_STYLE_STORAGE_KEY).value;
  return MARK_STYLES.find((style) => style === raw) ?? "background";
}

export function writeStoredHighlightPref(color: MarkColor, style: MarkStyle) {
  if (writeLocalValue(HIGHLIGHT_COLOR_STORAGE_KEY, color))
    writeLocalValue(HIGHLIGHT_STYLE_STORAGE_KEY, style);
}
