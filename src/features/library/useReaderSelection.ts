import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type RefObject,
} from "react";
import type { Anchor } from "./api";
import {
  caretRangeFromAnchors,
  compareCarets,
  computeFloatingMenuPosition,
  domRangeFromCaretRange,
  getBlockRawText,
  getReaderBlocks,
  isCaretRangeCollapsed,
  measureSelectionVisuals,
  normalizeCaretRange,
  resolveCaretFromPoint,
  supportsCustomHighlights,
  wordBoundariesAtOffset,
  type BlockCaret,
  type CaretRange,
  type FloatingMenuPosition,
  type SelectionVisuals,
} from "./selection";

export type SelectionSource = "gesture" | "mark";

export interface CustomSelectionPayload {
  quote: string;
  anchors: Anchor[];
  source: SelectionSource;
}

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
const LONG_PRESS_MS = 280;
const TOUCH_MOVE_CANCEL_PX = 8;
const MOUSE_DRAG_START_PX = 4;
const AUTO_SCROLL_EDGE_PX = 52;
const AUTO_SCROLL_MAX_STEP_PX = 14;

function readerLocale(): string {
  if (typeof document !== "undefined" && document.documentElement.lang) {
    return document.documentElement.lang;
  }
  if (typeof navigator !== "undefined" && navigator.language) {
    return navigator.language;
  }
  return "zh-CN";
}

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  const tag = target.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
}

function isInteractiveSelectionIgnore(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return Boolean(
    target.closest(
      "[data-reader-selection-ui], [data-reader-popover-root], button, input, textarea, select",
    ),
  );
}

function clearNativeBrowserSelection() {
  if (typeof window === "undefined") return;
  const active = document.activeElement;
  if (isEditableElement(active)) return;
  const nativeSelection = window.getSelection();
  if (nativeSelection && !nativeSelection.isCollapsed) {
    nativeSelection.removeAllRanges();
  }
}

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
  const [isDragging, setIsDragging] = useState(false);
  const [activeHandle, setActiveHandle] = useState<"start" | "end" | null>(
    null,
  );
  const [useFallbackRects, setUseFallbackRects] = useState(false);

  const caretRangeRef = useRef<CaretRange | null>(null);
  const payloadRef = useRef<CustomSelectionPayload | undefined>(undefined);
  const disabledRef = useRef(disabled);
  const suppressSelectionPaintRef = useRef(suppressSelectionPaint);
  const isDraggingRef = useRef(false);
  const suppressClickUntilRef = useRef(0);
  const autoScrollRafRef = useRef<number | null>(null);
  const lastDragPointRef = useRef<{
    clientX: number;
    clientY: number;
    yOffset: number;
    mode: "mouse" | "touch-longpress" | "handle";
  } | null>(null);
  const dragAnchorRef = useRef<BlockCaret | null>(null);
  const longPressWordRef = useRef<CaretRange | null>(null);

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

  const stopAutoScroll = useCallback(() => {
    if (autoScrollRafRef.current !== null) {
      window.cancelAnimationFrame(autoScrollRafRef.current);
      autoScrollRafRef.current = null;
    }
    lastDragPointRef.current = null;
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

  const applyCaretRange = useCallback(
    (
      nextRange: CaretRange | null,
      options?: { keepPreviousOnEmpty?: boolean; source?: SelectionSource },
    ) => {
      const root = contentRef.current;
      const scroll = scrollRef.current;
      if (!nextRange || !root || !scroll || isCaretRangeCollapsed(nextRange)) {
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

      const domRange = domRangeFromCaretRange(root, nextRange);
      if (!domRange || domRange.collapsed) {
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
        if (options?.keepPreviousOnEmpty && caretRangeRef.current) {
          return false;
        }
        return false;
      }

      const quote = anchors
        .map((anchor) => anchor.text.slice(anchor.start, anchor.end))
        .join("");
      if (!quote.trim()) {
        if (options?.keepPreviousOnEmpty && caretRangeRef.current) {
          return false;
        }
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
  const clearSelection = useCallback(() => {
    stopAutoScroll();
    isDraggingRef.current = false;
    setIsDragging(false);
    setActiveHandle(null);
    dragAnchorRef.current = null;
    longPressWordRef.current = null;
    applyCaretRange(null);
  }, [applyCaretRange, stopAutoScroll]);

  const consumeSuppressedClick = useCallback(() => {
    if (Date.now() <= suppressClickUntilRef.current) {
      suppressClickUntilRef.current = 0;
      return true;
    }
    return false;
  }, []);

  const selectWordAtPoint = useCallback(
    (clientX: number, clientY: number): CaretRange | null => {
      const root = contentRef.current;
      if (!root || disabledRef.current) return null;
      const caret = resolveCaretFromPoint(root, clientX, clientY, {
        strict: true,
      });
      if (!caret) return null;
      const blocks = getReaderBlocks(root);
      const block = blocks[caret.block];
      if (!block) return null;
      const rawText = getBlockRawText(block);
      const bounds = wordBoundariesAtOffset(
        rawText,
        caret.offset,
        readerLocale(),
      );
      if (!bounds || bounds.end <= bounds.start) return null;
      const range: CaretRange = {
        start: { block: caret.block, offset: bounds.start },
        end: { block: caret.block, offset: bounds.end },
      };
      return applyCaretRange(range) ? range : null;
    },
    [applyCaretRange, contentRef],
  );

  const selectBlockAtPoint = useCallback(
    (clientX: number, clientY: number): CaretRange | null => {
      const root = contentRef.current;
      if (!root || disabledRef.current) return null;
      const caret = resolveCaretFromPoint(root, clientX, clientY, {
        strict: true,
      });
      if (!caret) return null;
      const blocks = getReaderBlocks(root);
      const block = blocks[caret.block];
      if (!block) return null;
      const rawText = getBlockRawText(block);
      if (!rawText.trim()) return null;
      const range: CaretRange = {
        start: { block: caret.block, offset: 0 },
        end: { block: caret.block, offset: rawText.length },
      };
      return applyCaretRange(range) ? range : null;
    },
    [applyCaretRange, contentRef],
  );

  const updateDragToPoint = useCallback(
    (
      clientX: number,
      clientY: number,
      yOffset: number,
      mode: "mouse" | "touch-longpress" | "handle",
    ) => {
      const root = contentRef.current;
      if (!root || disabledRef.current) return;
      const focus = resolveCaretFromPoint(root, clientX, clientY - yOffset, {
        strict: false,
      });
      if (!focus) return;

      if (mode === "touch-longpress" && longPressWordRef.current) {
        const word = longPressWordRef.current;
        if (compareCarets(focus, word.start) < 0) {
          applyCaretRange(normalizeCaretRange(word.end, focus), {
            keepPreviousOnEmpty: true,
          });
        } else if (compareCarets(focus, word.end) > 0) {
          applyCaretRange(normalizeCaretRange(word.start, focus), {
            keepPreviousOnEmpty: true,
          });
        } else {
          applyCaretRange(word, { keepPreviousOnEmpty: true });
        }
        return;
      }

      const anchor = dragAnchorRef.current;
      if (!anchor) return;
      applyCaretRange(normalizeCaretRange(anchor, focus), {
        keepPreviousOnEmpty: true,
      });
    },
    [applyCaretRange, contentRef],
  );

  const scheduleAutoScroll = useCallback(() => {
    if (autoScrollRafRef.current !== null) return;
    const step = () => {
      const point = lastDragPointRef.current;
      const scroll = scrollRef.current;
      if (!point || !scroll || !isDraggingRef.current) {
        autoScrollRafRef.current = null;
        return;
      }
      const rect = scroll.getBoundingClientRect();
      let delta = 0;
      if (point.clientY < rect.top + AUTO_SCROLL_EDGE_PX) {
        const ratio = Math.min(
          1,
          (rect.top + AUTO_SCROLL_EDGE_PX - point.clientY) /
            AUTO_SCROLL_EDGE_PX,
        );
        delta = -Math.max(2, Math.round(ratio * AUTO_SCROLL_MAX_STEP_PX));
      } else if (point.clientY > rect.bottom - AUTO_SCROLL_EDGE_PX) {
        const ratio = Math.min(
          1,
          (point.clientY - (rect.bottom - AUTO_SCROLL_EDGE_PX)) /
            AUTO_SCROLL_EDGE_PX,
        );
        delta = Math.max(2, Math.round(ratio * AUTO_SCROLL_MAX_STEP_PX));
      }

      if (delta !== 0) {
        const prevTop = scroll.scrollTop;
        scroll.scrollTop = prevTop + delta;
        if (scroll.scrollTop !== prevTop) {
          updateDragToPoint(
            point.clientX,
            point.clientY,
            point.yOffset,
            point.mode,
          );
        }
        autoScrollRafRef.current = window.requestAnimationFrame(step);
      } else {
        autoScrollRafRef.current = null;
      }
    };
    autoScrollRafRef.current = window.requestAnimationFrame(step);
  }, [scrollRef, updateDragToPoint]);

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
      stopAutoScroll();
      if (supportsCustomHighlights()) {
        CSS.highlights.delete(SELECTION_HIGHLIGHT_NAME);
      }
    };
  }, [stopAutoScroll]);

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

  // Desktop mouse interactions + touch long-press interactions + native menu/selection blocking.
  useEffect(() => {
    const content = contentRef.current;
    if (!content) return;

    let longPressTimer: number | null = null;
    let touchActive = false;
    let touchLongPressTriggered = false;
    let touchStartX = 0;
    let touchStartY = 0;
    let touchMovedBeforeTrigger = false;
    let touchMovedAfterTrigger = false;
    let hadSelectionOnTouchStart = false;

    let mouseSession: {
      pointerId: number;
      startX: number;
      startY: number;
      anchor: BlockCaret | undefined;
      dragging: boolean;
      hadSelectionOnDown: boolean;
    } | null = null;

    const cancelLongPressTimer = () => {
      if (longPressTimer !== null) {
        window.clearTimeout(longPressTimer);
        longPressTimer = null;
      }
    };

    const onContextMenu = (event: MouseEvent) => {
      event.preventDefault();
      if (disabledRef.current) return;
      if (isInteractiveSelectionIgnore(event.target)) return;
      // On desktop right-click, if there isn't an active selection yet, select the word
      // right under the pointer so our custom floating menu opens immediately.
      if (!caretRangeRef.current) {
        selectWordAtPoint(event.clientX, event.clientY);
      } else {
        refreshGeometry();
      }
    };

    const onSelectStart = (event: Event) => {
      if (isEditableElement(event.target)) return;
      event.preventDefault();
    };

    const onDragStart = (event: DragEvent) => {
      if (isEditableElement(event.target)) return;
      event.preventDefault();
    };

    const onCaptureClick = (event: MouseEvent) => {
      if (Date.now() <= suppressClickUntilRef.current) {
        event.preventDefault();
        event.stopPropagation();
      }
    };

    const onTouchStart = (event: TouchEvent) => {
      if (disabledRef.current) return;
      if (event.touches.length !== 1) {
        cancelLongPressTimer();
        touchActive = false;
        return;
      }
      if (isInteractiveSelectionIgnore(event.target)) return;

      const touch = event.touches[0]!;
      touchActive = true;
      touchLongPressTriggered = false;
      touchMovedBeforeTrigger = false;
      touchMovedAfterTrigger = false;
      hadSelectionOnTouchStart = caretRangeRef.current !== null;
      touchStartX = touch.clientX;
      touchStartY = touch.clientY;

      cancelLongPressTimer();
      longPressTimer = window.setTimeout(() => {
        longPressTimer = null;
        if (!touchActive || disabledRef.current) return;
        const word = selectWordAtPoint(touchStartX, touchStartY);
        if (!word) return;
        touchLongPressTriggered = true;
        longPressWordRef.current = word;
        dragAnchorRef.current = word.start;
        isDraggingRef.current = true;
        setIsDragging(true);
        setFloatingMenu(null);
        suppressClickUntilRef.current = Date.now() + 500;
        if (typeof navigator !== "undefined" && "vibrate" in navigator) {
          try {
            navigator.vibrate(10);
          } catch {
            // Ignore vibration failures on unsupported devices.
          }
        }
      }, LONG_PRESS_MS);
    };

    const onTouchMove = (event: TouchEvent) => {
      if (!touchActive || event.touches.length !== 1) {
        cancelLongPressTimer();
        return;
      }
      const touch = event.touches[0]!;
      if (!touchLongPressTriggered) {
        if (
          Math.hypot(touch.clientX - touchStartX, touch.clientY - touchStartY) >
          TOUCH_MOVE_CANCEL_PX
        ) {
          cancelLongPressTimer();
          touchMovedBeforeTrigger = true;
          touchActive = false;
        }
        return;
      }

      // Lock page scrolling while expanding selection after long-press.
      if (event.cancelable) event.preventDefault();
      if (
        !touchMovedAfterTrigger &&
        Math.hypot(touch.clientX - touchStartX, touch.clientY - touchStartY) <
          10
      ) {
        return;
      }
      touchMovedAfterTrigger = true;
      lastDragPointRef.current = {
        clientX: touch.clientX,
        clientY: touch.clientY,
        yOffset: 18,
        mode: "touch-longpress",
      };
      updateDragToPoint(touch.clientX, touch.clientY, 18, "touch-longpress");
      scheduleAutoScroll();
    };

    const finishTouch = (event: TouchEvent) => {
      cancelLongPressTimer();
      if (touchLongPressTriggered) {
        stopAutoScroll();
        touchLongPressTriggered = false;
        longPressWordRef.current = null;
        dragAnchorRef.current = null;
        isDraggingRef.current = false;
        setIsDragging(false);
        suppressClickUntilRef.current = Date.now() + 450;
      } else if (
        event.type === "touchend" &&
        touchActive &&
        !touchMovedBeforeTrigger &&
        Date.now() > suppressClickUntilRef.current
      ) {
        const touch = event.changedTouches[0];
        if (touch) {
          const handled =
            onContentTapRef.current?.(touch.clientX, touch.clientY) ?? false;
          if (handled) {
            suppressClickUntilRef.current = Date.now() + 450;
          } else if (hadSelectionOnTouchStart) {
            clearSelection();
            suppressClickUntilRef.current = Date.now() + 350;
          }
        }
      }
      touchActive = false;
      touchMovedBeforeTrigger = false;
      hadSelectionOnTouchStart = false;
    };
    const onMousePointerDown = (event: PointerEvent) => {
      if (disabledRef.current) return;
      if (event.pointerType === "touch") return;
      if (event.button !== 0) return;
      if (isInteractiveSelectionIgnore(event.target)) return;

      clearNativeBrowserSelection();

      if (event.detail >= 3) {
        event.preventDefault();
        if (selectBlockAtPoint(event.clientX, event.clientY)) {
          suppressClickUntilRef.current = Date.now() + 300;
        }
        return;
      }

      if (event.detail === 2) {
        event.preventDefault();
        if (selectWordAtPoint(event.clientX, event.clientY)) {
          suppressClickUntilRef.current = Date.now() + 300;
        }
        return;
      }

      const anchor = resolveCaretFromPoint(
        content,
        event.clientX,
        event.clientY,
        { strict: true },
      );

      mouseSession = {
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        anchor,
        dragging: false,
        hadSelectionOnDown: caretRangeRef.current !== null,
      };
    };

    const onWindowPointerMove = (event: PointerEvent) => {
      if (!mouseSession || event.pointerId !== mouseSession.pointerId) return;
      if (!mouseSession.anchor) return;
      if (
        !mouseSession.dragging &&
        Math.hypot(
          event.clientX - mouseSession.startX,
          event.clientY - mouseSession.startY,
        ) < MOUSE_DRAG_START_PX
      ) {
        return;
      }

      if (!mouseSession.dragging) {
        mouseSession.dragging = true;
        dragAnchorRef.current = mouseSession.anchor;
        longPressWordRef.current = null;
        isDraggingRef.current = true;
        setIsDragging(true);
        setFloatingMenu(null);
      }

      event.preventDefault();
      lastDragPointRef.current = {
        clientX: event.clientX,
        clientY: event.clientY,
        yOffset: 0,
        mode: "mouse",
      };
      updateDragToPoint(event.clientX, event.clientY, 0, "mouse");
      scheduleAutoScroll();
    };

    const finishMouseSession = (event: PointerEvent) => {
      if (!mouseSession || event.pointerId !== mouseSession.pointerId) return;
      const session = mouseSession;
      mouseSession = null;

      if (session.dragging) {
        stopAutoScroll();
        dragAnchorRef.current = null;
        isDraggingRef.current = false;
        setIsDragging(false);
        suppressClickUntilRef.current = Date.now() + 350;
        return;
      }

      if (event.type === "pointerup") {
        const handled =
          onContentTapRef.current?.(event.clientX, event.clientY) ?? false;
        if (handled) {
          suppressClickUntilRef.current = Date.now() + 350;
          return;
        }
      }

      if (session.hadSelectionOnDown) {
        clearSelection();
        suppressClickUntilRef.current = Date.now() + 350;
      }
    };

    content.addEventListener("contextmenu", onContextMenu);
    content.addEventListener("selectstart", onSelectStart);
    content.addEventListener("dragstart", onDragStart);
    content.addEventListener("click", onCaptureClick, true);
    content.addEventListener("touchstart", onTouchStart, { passive: true });
    content.addEventListener("touchmove", onTouchMove, { passive: false });
    content.addEventListener("touchend", finishTouch, { passive: true });
    content.addEventListener("touchcancel", finishTouch, { passive: true });
    content.addEventListener("pointerdown", onMousePointerDown);
    window.addEventListener("pointermove", onWindowPointerMove);
    window.addEventListener("pointerup", finishMouseSession);
    window.addEventListener("pointercancel", finishMouseSession);

    return () => {
      cancelLongPressTimer();
      stopAutoScroll();
      content.removeEventListener("contextmenu", onContextMenu);
      content.removeEventListener("selectstart", onSelectStart);
      content.removeEventListener("dragstart", onDragStart);
      content.removeEventListener("click", onCaptureClick, true);
      content.removeEventListener("touchstart", onTouchStart);
      content.removeEventListener("touchmove", onTouchMove);
      content.removeEventListener("touchend", finishTouch);
      content.removeEventListener("touchcancel", finishTouch);
      content.removeEventListener("pointerdown", onMousePointerDown);
      window.removeEventListener("pointermove", onWindowPointerMove);
      window.removeEventListener("pointerup", finishMouseSession);
      window.removeEventListener("pointercancel", finishMouseSession);
    };
  }, [
    clearSelection,
    contentRef,
    refreshGeometry,
    scheduleAutoScroll,
    selectBlockAtPoint,
    selectWordAtPoint,
    stopAutoScroll,
    updateDragToPoint,
  ]);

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

  // Unified drag handler for start & end teardrop handles (mouse + touch).
  const handlePointerDown = useCallback(
    (which: "start" | "end", event: ReactPointerEvent<HTMLButtonElement>) => {
      if (disabledRef.current) return;
      const current = caretRangeRef.current;
      const scroll = scrollRef.current;
      if (!current || !scroll) return;

      event.preventDefault();
      event.stopPropagation();

      const target = event.currentTarget;
      const pointerId = event.pointerId;
      try {
        target.setPointerCapture(pointerId);
      } catch {
        // Ignore if synthetic pointer cannot be captured.
      }

      // Compute initial vertical offset from the pointer down point to the vertical center
      // of the handle's text line so gripping the knob below the line never jumps a line down.
      const handleMetrics =
        which === "start" ? visuals?.startHandle : visuals?.endHandle;
      const scrollRect = scroll.getBoundingClientRect();
      const lineCenterY = handleMetrics
        ? scrollRect.top +
          (handleMetrics.top - scroll.scrollTop) +
          handleMetrics.height / 2
        : event.clientY - 18;
      const yOffset = Math.max(0, Math.min(36, event.clientY - lineCenterY));

      dragAnchorRef.current = which === "start" ? current.end : current.start;
      longPressWordRef.current = null;
      isDraggingRef.current = true;
      setIsDragging(true);
      setActiveHandle(which);
      setFloatingMenu(null);

      const onMove = (moveEvent: PointerEvent) => {
        if (moveEvent.pointerId !== pointerId) return;
        moveEvent.preventDefault();
        lastDragPointRef.current = {
          clientX: moveEvent.clientX,
          clientY: moveEvent.clientY,
          yOffset,
          mode: "handle",
        };
        updateDragToPoint(
          moveEvent.clientX,
          moveEvent.clientY,
          yOffset,
          "handle",
        );
        scheduleAutoScroll();
      };

      const onFinish = (upEvent: PointerEvent) => {
        if (upEvent.pointerId !== pointerId) return;
        try {
          if (target.hasPointerCapture(pointerId)) {
            target.releasePointerCapture(pointerId);
          }
        } catch {
          // Ignore release errors.
        }
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onFinish);
        window.removeEventListener("pointercancel", onFinish);
        stopAutoScroll();
        dragAnchorRef.current = null;
        isDraggingRef.current = false;
        setIsDragging(false);
        setActiveHandle(null);
        suppressClickUntilRef.current = Date.now() + 350;
      };

      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onFinish);
      window.addEventListener("pointercancel", onFinish);
    },
    [scheduleAutoScroll, scrollRef, stopAutoScroll, updateDragToPoint, visuals],
  );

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
