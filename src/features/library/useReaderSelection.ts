import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type RefObject,
} from "react";
import type { Anchor } from "./api";
import {
  caretRangeFromAnchors,
  computeFloatingMenuPosition,
  domRangeFromCaretRange,
  isCaretRangeCollapsed,
  measureSelectionVisuals,
  supportsCustomHighlights,
  type CaretRange,
  type FloatingMenuPosition,
  type SelectionVisuals,
} from "./selection";
import {
  clearNativeBrowserSelection,
  isEditableElement,
} from "./selection/browser";
import { useSelectionDrag } from "./selection/useSelectionDrag";
import { useSelectionGestures } from "./selection/useSelectionGestures";
import type {
  ApplyCaretRange,
  CustomSelectionPayload,
  SelectionSource,
} from "./selection/interactionTypes";

export type { CustomSelectionPayload, SelectionSource };

interface UseReaderSelectionOptions {
  contentRef: RefObject<HTMLElement | null>;
  scrollRef: RefObject<HTMLDivElement | null>;
  menuRef: RefObject<HTMLDivElement | null>;
  articleId: string;
  layoutKey: string;
  disabled: boolean;
  suppressSelectionPaint?: boolean;
  computeAnchors: (root: HTMLElement, range: Range) => Anchor[] | undefined;
  onSelectionChange: (payload: CustomSelectionPayload | undefined) => void;
  onContentTap?: (clientX: number, clientY: number) => boolean;
  onKeyboardCopy?: (quote: string) => void;
}
const SELECTION_HIGHLIGHT_NAME = "lateron-selection";

export function useReaderSelection({
  contentRef,
  scrollRef,
  menuRef,
  articleId,
  layoutKey,
  disabled,
  suppressSelectionPaint = false,
  computeAnchors,
  onSelectionChange,
  onContentTap,
  onKeyboardCopy,
}: UseReaderSelectionOptions) {
  const [caretRange, setCaretRange] = useState<CaretRange | null>(null);
  const [visuals, setVisuals] = useState<SelectionVisuals | null>(null);
  const [floatingMenu, setFloatingMenu] = useState<FloatingMenuPosition | null>(
    null,
  );
  const [useFallbackRects, setUseFallbackRects] = useState(false);

  const caretRangeRef = useRef<CaretRange | null>(null);
  const payloadRef = useRef<CustomSelectionPayload | undefined>(undefined);
  const disabledRef = useRef(disabled);
  const suppressSelectionPaintRef = useRef(suppressSelectionPaint);
  const isDraggingRef = useRef(false);
  const suppressClickUntilRef = useRef(0);
  const onSelectionChangeRef = useRef(onSelectionChange);
  const onContentTapRef = useRef(onContentTap);
  const computeAnchorsRef = useRef(computeAnchors);
  const onKeyboardCopyRef = useRef(onKeyboardCopy);

  disabledRef.current = disabled;
  suppressSelectionPaintRef.current = suppressSelectionPaint;
  onSelectionChangeRef.current = onSelectionChange;
  onContentTapRef.current = onContentTap;
  computeAnchorsRef.current = computeAnchors;
  onKeyboardCopyRef.current = onKeyboardCopy;
  useEffect(() => {
    setUseFallbackRects(!supportsCustomHighlights());
  }, []);

  const syncCustomHighlight = useCallback((range: Range | null) => {
    if (!supportsCustomHighlights()) return;
    if (
      !range ||
      (suppressSelectionPaintRef.current && !isDraggingRef.current)
    ) {
      CSS.highlights.delete(SELECTION_HIGHLIGHT_NAME);
      return;
    }
    const highlight = new Highlight(range);
    try {
      highlight.priority = 10;
    } catch {
      // Older implementations may treat priority as read-only.
    }
    CSS.highlights.set(SELECTION_HIGHLIGHT_NAME, highlight);
  }, []);

  const recomputeFloatingMenu = useCallback(
    (nextVisuals: SelectionVisuals | null) => {
      const scroll = scrollRef.current;
      if (
        !scroll ||
        !nextVisuals ||
        disabledRef.current ||
        isDraggingRef.current
      ) {
        setFloatingMenu(null);
        return;
      }
      const scrollRect = scroll.getBoundingClientRect();
      const menuEl = menuRef.current;
      const menuRect = menuEl?.getBoundingClientRect();
      const menuWidth =
        menuRect && menuRect.width > 0
          ? menuRect.width
          : Math.min(340, Math.max(220, window.innerWidth - 20));
      const menuHeight = menuRect && menuRect.height > 0 ? menuRect.height : 46;

      const position = computeFloatingMenuPosition({
        selectionRect: nextVisuals.selectionRect,
        firstLineRect: nextVisuals.firstLineRect,
        lastLineRect: nextVisuals.lastLineRect,
        visibleRect: nextVisuals.visibleRect,
        containerRect: {
          left: scrollRect.left,
          top: scrollRect.top,
          right: scrollRect.right,
          bottom: scrollRect.bottom,
          width: scrollRect.width,
          height: scrollRect.height,
        },
        menuWidth,
        menuHeight,
        viewportWidth: window.innerWidth,
        viewportHeight: window.innerHeight,
        safeTop: Math.max(scrollRect.top + 8, 8),
        safeBottom: 10,
        edgePadding: 10,
        gapAbove: 12,
        gapBelow: 28,
      });
      setFloatingMenu(position);
    },
    [menuRef, scrollRef],
  );

  const applyCaretRange = useCallback<ApplyCaretRange>(
    (nextRange, options) => {
      const root = contentRef.current;
      const scroll = scrollRef.current;
      const domRange =
        nextRange && root && scroll && !isCaretRangeCollapsed(nextRange)
          ? domRangeFromCaretRange(root, nextRange)
          : null;
      if (!nextRange || !root || !scroll || !domRange || domRange.collapsed) {
        if (options?.keepPreviousOnEmpty && caretRangeRef.current) {
          return false;
        }
        caretRangeRef.current = null;
        payloadRef.current = undefined;
        setCaretRange(null);
        setVisuals(null);
        setFloatingMenu(null);
        syncCustomHighlight(null);
        onSelectionChangeRef.current(undefined);
        return false;
      }

      const anchors = computeAnchorsRef.current(root, domRange);
      if (!anchors || !anchors.length) {
        return false;
      }

      const quote = anchors
        .map((anchor) => anchor.text.slice(anchor.start, anchor.end))
        .join("");
      if (!quote.trim()) {
        return false;
      }

      const nextVisuals = measureSelectionVisuals(scroll, domRange);
      if (!nextVisuals) return false;

      clearNativeBrowserSelection();
      caretRangeRef.current = nextRange;
      const payload: CustomSelectionPayload = {
        quote,
        anchors,
        source: options?.source ?? "gesture",
      };
      payloadRef.current = payload;

      syncCustomHighlight(domRange);
      setCaretRange(nextRange);
      setVisuals(nextVisuals);
      onSelectionChangeRef.current(payload);
      recomputeFloatingMenu(nextVisuals);
      return true;
    },
    [contentRef, recomputeFloatingMenu, scrollRef, syncCustomHighlight],
  );

  const selectAnchors = useCallback(
    (anchors: Anchor[], source: SelectionSource = "mark"): boolean => {
      const root = contentRef.current;
      if (!root || disabledRef.current) return false;
      const range = caretRangeFromAnchors(root, anchors);
      if (!range) return false;
      return applyCaretRange(range, { source });
    },
    [applyCaretRange, contentRef],
  );

  const drag = useSelectionDrag({
    contentRef,
    scrollRef,
    disabledRef,
    caretRangeRef,
    isDraggingRef,
    suppressClickUntilRef,
    applyCaretRange,
    setFloatingMenu,
    visuals,
  });
  const { resetDrag, isDragging, activeHandle, handlePointerDown } = drag;
  const clearSelection = useCallback(() => {
    resetDrag();
    applyCaretRange(null);
  }, [applyCaretRange, resetDrag]);

  const consumeSuppressedClick = useCallback(() => {
    if (Date.now() <= suppressClickUntilRef.current) {
      suppressClickUntilRef.current = 0;
      return true;
    }
    return false;
  }, []);

  const refreshGeometry = useCallback(() => {
    const current = caretRangeRef.current;
    const root = contentRef.current;
    const scroll = scrollRef.current;
    if (!current || !root || !scroll) return;
    const domRange = domRangeFromCaretRange(root, current);
    if (!domRange) return;
    const nextVisuals = measureSelectionVisuals(scroll, domRange);
    if (!nextVisuals) return;
    setVisuals(nextVisuals);
    recomputeFloatingMenu(nextVisuals);
  }, [contentRef, recomputeFloatingMenu, scrollRef]);

  // Reset selection when switching articles.
  useEffect(() => {
    clearSelection();
  }, [articleId, clearSelection]);

  // Clean up CSS highlight on unmount.
  useEffect(() => {
    return () => {
      if (supportsCustomHighlights()) {
        CSS.highlights.delete(SELECTION_HIGHLIGHT_NAME);
      }
    };
  }, []);

  // Keep custom selection highlight in sync when toggling paint suppression or drag state.
  useEffect(() => {
    const root = contentRef.current;
    if (!root || !caretRange) {
      syncCustomHighlight(null);
      return;
    }
    if (suppressSelectionPaint && !isDragging) {
      syncCustomHighlight(null);
      return;
    }
    const domRange = domRangeFromCaretRange(root, caretRange);
    syncCustomHighlight(domRange ?? null);
  }, [
    caretRange,
    contentRef,
    isDragging,
    suppressSelectionPaint,
    syncCustomHighlight,
  ]);

  // Re-measure floating menu once mounted or when layout/dragging/disabled changes.
  useLayoutEffect(() => {
    if (!caretRange || disabled || isDragging) {
      setFloatingMenu(null);
      return;
    }
    refreshGeometry();
  }, [caretRange, disabled, isDragging, layoutKey, refreshGeometry]);

  // Keep menu synced on scroll and viewport / article resize.
  useEffect(() => {
    if (!caretRange || disabled) return;
    const scroll = scrollRef.current;
    const content = contentRef.current;
    if (!scroll) return;

    let rafId: number | null = null;
    const scheduleRefresh = () => {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = null;
        refreshGeometry();
      });
    };

    scroll.addEventListener("scroll", scheduleRefresh, { passive: true });
    window.addEventListener("resize", scheduleRefresh, { passive: true });
    window.visualViewport?.addEventListener("resize", scheduleRefresh);
    window.visualViewport?.addEventListener("scroll", scheduleRefresh);

    const observer =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(scheduleRefresh)
        : null;
    if (observer && content) observer.observe(content);
    if (observer && menuRef.current) observer.observe(menuRef.current);

    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      scroll.removeEventListener("scroll", scheduleRefresh);
      window.removeEventListener("resize", scheduleRefresh);
      window.visualViewport?.removeEventListener("resize", scheduleRefresh);
      window.visualViewport?.removeEventListener("scroll", scheduleRefresh);
      observer?.disconnect();
    };
  }, [caretRange, contentRef, disabled, menuRef, refreshGeometry, scrollRef]);

  useSelectionGestures({
    contentRef,
    disabledRef,
    caretRangeRef,
    suppressClickUntilRef,
    onContentTapRef,
    applyCaretRange,
    refreshGeometry,
    clearSelection,
    drag,
  });

  // Dismiss selection when tapping outside or pressing Escape; support Cmd/Ctrl+C.
  useEffect(() => {
    if (!caretRange || disabled) return;

    const onDocumentPointerDown = (event: PointerEvent) => {
      const target = event.target as HTMLElement | null;
      if (!target) return;
      if (target.closest("[data-reader-selection-ui]")) return;
      if (event.pointerType === "touch") {
        // Let touch taps on content clear selection without waiting for mouse events.
        if (contentRef.current?.contains(target)) {
          // Wait until touchend if it's a quick tap; long-press will replace the selection.
          return;
        }
      }
      if (contentRef.current?.contains(target)) return;
      clearSelection();
      suppressClickUntilRef.current = Date.now() + 300;
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (isEditableElement(event.target)) return;
      if (event.key === "Escape") {
        event.preventDefault();
        clearSelection();
        return;
      }
      if (
        (event.metaKey || event.ctrlKey) &&
        !event.altKey &&
        event.key.toLowerCase() === "c" &&
        payloadRef.current?.quote
      ) {
        event.preventDefault();
        const quote = payloadRef.current.quote;
        if (onKeyboardCopyRef.current) {
          onKeyboardCopyRef.current(quote);
        } else {
          void navigator.clipboard?.writeText(quote);
        }
      }
    };

    document.addEventListener("pointerdown", onDocumentPointerDown);
    window.addEventListener("keydown", onKeyDown);

    return () => {
      document.removeEventListener("pointerdown", onDocumentPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [caretRange, clearSelection, contentRef, disabled]);

  return {
    caretRange,
    visuals,
    floatingMenu,
    isDragging,
    activeHandle,
    useFallbackRects,
    selectAnchors,
    refreshGeometry,
    clearSelection,
    consumeSuppressedClick,
    handlePointerDown,
  };
}
