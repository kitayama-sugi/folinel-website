export function readerLocale(): string {
  if (typeof document !== "undefined" && document.documentElement.lang) {
    return document.documentElement.lang;
  }
  if (typeof navigator !== "undefined" && navigator.language) {
    return navigator.language;
  }
  return "zh-CN";
}

export function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  const tag = target.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
}

export function isInteractiveSelectionIgnore(
  target: EventTarget | null,
): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return Boolean(
    target.closest(
      "[data-reader-selection-ui], [data-reader-popover-root], [data-reader-media], button, input, textarea, select, video, audio, iframe, img",
    ),
  );
}

export function clearNativeBrowserSelection() {
  if (typeof window === "undefined") return;
  const active = document.activeElement;
  if (isEditableElement(active)) return;
  const nativeSelection = window.getSelection();
  if (nativeSelection && !nativeSelection.isCollapsed) {
    nativeSelection.removeAllRanges();
  }
}
