import { useCallback, useEffect, type RefObject } from "react";
import {
  getBlockRawText,
  getReaderBlocks,
  resolveCaretFromPoint,
  wordBoundariesAtOffset,
  type BlockCaret,
  type CaretRange,
} from "../selection";
import {
  readerLocale,
  clearNativeBrowserSelection,
  isInteractiveSelectionIgnore,
  isEditableElement,
} from "./browser";
import type { ApplyCaretRange } from "./interactionTypes";
import type { useSelectionDrag } from "./useSelectionDrag";

const LONG_PRESS_MS = 280;
const TOUCH_MOVE_CANCEL_PX = 8;
const MOUSE_DRAG_START_PX = 4;

export function useSelectionGestures({
  contentRef,
  disabledRef,
  caretRangeRef,
  suppressClickUntilRef,
  onContentTapRef,
  applyCaretRange,
  refreshGeometry,
  clearSelection,
  drag,
}: {
  contentRef: RefObject<HTMLElement | null>;
  disabledRef: RefObject<boolean>;
  caretRangeRef: RefObject<CaretRange | null>;
  suppressClickUntilRef: RefObject<number>;
  onContentTapRef: RefObject<((x: number, y: number) => boolean) | undefined>;
  applyCaretRange: ApplyCaretRange;
  refreshGeometry: () => void;
  clearSelection: () => void;
  drag: ReturnType<typeof useSelectionDrag>;
}) {
  const { beginDrag, moveDrag, finishDrag, stopAutoScroll } = drag;
  const selectAtPoint = useCallback(
    (
      clientX: number,
      clientY: number,
      unit: "word" | "block",
    ): CaretRange | null => {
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
      if (unit === "block" && !rawText.trim()) return null;
      const bounds =
        unit === "block"
          ? { start: 0, end: rawText.length }
          : wordBoundariesAtOffset(rawText, caret.offset, readerLocale());
      if (!bounds || bounds.end <= bounds.start) return null;
      const range: CaretRange = {
        start: { block: caret.block, offset: bounds.start },
        end: { block: caret.block, offset: bounds.end },
      };
      return applyCaretRange(range) ? range : null;
    },
    [applyCaretRange, contentRef, disabledRef],
  );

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
        selectAtPoint(event.clientX, event.clientY, "word");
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
        const word = selectAtPoint(touchStartX, touchStartY, "word");
        if (!word) return;
        touchLongPressTriggered = true;
        beginDrag(word.start, word);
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
      moveDrag(touch.clientX, touch.clientY, 18, "touch-longpress");
    };

    const finishTouch = (event: TouchEvent) => {
      cancelLongPressTimer();
      if (touchLongPressTriggered) {
        touchLongPressTriggered = false;
        finishDrag(450);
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
        if (selectAtPoint(event.clientX, event.clientY, "block")) {
          suppressClickUntilRef.current = Date.now() + 300;
        }
        return;
      }

      if (event.detail === 2) {
        event.preventDefault();
        if (selectAtPoint(event.clientX, event.clientY, "word")) {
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
        beginDrag(mouseSession.anchor, null);
      }

      event.preventDefault();
      moveDrag(event.clientX, event.clientY, 0, "mouse");
    };

    const finishMouseSession = (event: PointerEvent) => {
      if (!mouseSession || event.pointerId !== mouseSession.pointerId) return;
      const session = mouseSession;
      mouseSession = null;

      if (session.dragging) {
        finishDrag(350);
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
    beginDrag,
    moveDrag,
    finishDrag,
    selectAtPoint,
    stopAutoScroll,
    disabledRef,
    caretRangeRef,
    suppressClickUntilRef,
    onContentTapRef,
  ]);
}
