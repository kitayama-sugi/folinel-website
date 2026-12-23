import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type RefObject,
} from "react";
import {
  compareCarets,
  normalizeCaretRange,
  resolveCaretFromPoint,
  type BlockCaret,
  type CaretRange,
  type FloatingMenuPosition,
  type SelectionVisuals,
} from "../selection";
import type { ApplyCaretRange } from "./interactionTypes";

const AUTO_SCROLL_EDGE_PX = 52;
const AUTO_SCROLL_MAX_STEP_PX = 14;
type DragMode = "mouse" | "touch-longpress" | "handle";

export function useSelectionDrag({
  contentRef,
  scrollRef,
  disabledRef,
  caretRangeRef,
  isDraggingRef,
  suppressClickUntilRef,
  applyCaretRange,
  setFloatingMenu,
  visuals,
}: {
  contentRef: RefObject<HTMLElement | null>;
  scrollRef: RefObject<HTMLDivElement | null>;
  disabledRef: RefObject<boolean>;
  caretRangeRef: RefObject<CaretRange | null>;
  isDraggingRef: RefObject<boolean>;
  suppressClickUntilRef: RefObject<number>;
  applyCaretRange: ApplyCaretRange;
  setFloatingMenu: (value: FloatingMenuPosition | null) => void;
  visuals: SelectionVisuals | null;
}) {
  const [isDragging, setIsDragging] = useState(false);
  const [activeHandle, setActiveHandle] = useState<"start" | "end" | null>(
    null,
  );
  const autoScrollRafRef = useRef<number | null>(null);
  const releaseHandleRef = useRef<(() => void) | null>(null);
  const lastDragPointRef = useRef<{
    clientX: number;
    clientY: number;
    yOffset: number;
    mode: DragMode;
  } | null>(null);
  const dragAnchorRef = useRef<BlockCaret | null>(null);
  const longPressWordRef = useRef<CaretRange | null>(null);

  const stopAutoScroll = useCallback(() => {
    if (autoScrollRafRef.current !== null) {
      window.cancelAnimationFrame(autoScrollRafRef.current);
      autoScrollRafRef.current = null;
    }
    lastDragPointRef.current = null;
  }, []);

  const updateDragToPoint = useCallback(
    (clientX: number, clientY: number, yOffset: number, mode: DragMode) => {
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
    [applyCaretRange, contentRef, disabledRef],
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
  }, [scrollRef, updateDragToPoint, isDraggingRef]);

  const beginDrag = useCallback(
    (anchor: BlockCaret, word: CaretRange | null) => {
      dragAnchorRef.current = anchor;
      longPressWordRef.current = word;
      isDraggingRef.current = true;
      setIsDragging(true);
      setFloatingMenu(null);
    },
    [isDraggingRef, setFloatingMenu],
  );

  const moveDrag = useCallback(
    (clientX: number, clientY: number, yOffset: number, mode: DragMode) => {
      lastDragPointRef.current = { clientX, clientY, yOffset, mode };
      updateDragToPoint(clientX, clientY, yOffset, mode);
      scheduleAutoScroll();
    },
    [scheduleAutoScroll, updateDragToPoint],
  );

  const finishDrag = useCallback(
    (delay: number) => {
      stopAutoScroll();
      longPressWordRef.current = null;
      dragAnchorRef.current = null;
      isDraggingRef.current = false;
      setIsDragging(false);
      suppressClickUntilRef.current = Date.now() + delay;
    },
    [stopAutoScroll, isDraggingRef, suppressClickUntilRef],
  );

  const resetDrag = useCallback(() => {
    releaseHandleRef.current?.();
    stopAutoScroll();
    isDraggingRef.current = false;
    setIsDragging(false);
    setActiveHandle(null);
    dragAnchorRef.current = null;
    longPressWordRef.current = null;
  }, [stopAutoScroll, isDraggingRef]);

  useEffect(
    () => () => {
      releaseHandleRef.current?.();
      stopAutoScroll();
    },
    [stopAutoScroll],
  );

  // Unified drag handler for start & end teardrop handles (mouse + touch).
  const handlePointerDown = useCallback(
    (which: "start" | "end", event: ReactPointerEvent<HTMLButtonElement>) => {
      if (disabledRef.current) return;
      const current = caretRangeRef.current;
      const scroll = scrollRef.current;
      if (!current || !scroll) return;

      event.preventDefault();
      event.stopPropagation();

      releaseHandleRef.current?.();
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

      beginDrag(which === "start" ? current.end : current.start, null);
      setActiveHandle(which);

      const onMove = (moveEvent: PointerEvent) => {
        if (moveEvent.pointerId !== pointerId) return;
        moveEvent.preventDefault();
        moveDrag(moveEvent.clientX, moveEvent.clientY, yOffset, "handle");
      };

      const releaseHandle = () => {
        releaseHandleRef.current = null;
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onFinish);
        window.removeEventListener("pointercancel", onFinish);
        stopAutoScroll();
        try {
          if (target.hasPointerCapture(pointerId)) {
            target.releasePointerCapture(pointerId);
          }
        } catch {
          // Ignore release errors.
        }
      };

      const onFinish = (upEvent: PointerEvent) => {
        if (upEvent.pointerId !== pointerId) return;
        releaseHandle();
        dragAnchorRef.current = null;
        isDraggingRef.current = false;
        setIsDragging(false);
        setActiveHandle(null);
        suppressClickUntilRef.current = Date.now() + 350;
      };

      releaseHandleRef.current = releaseHandle;
      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onFinish);
      window.addEventListener("pointercancel", onFinish);
    },
    [
      beginDrag,
      moveDrag,
      scrollRef,
      stopAutoScroll,
      visuals,
      disabledRef,
      caretRangeRef,
      isDraggingRef,
      suppressClickUntilRef,
    ],
  );
  return {
    isDragging,
    activeHandle,
    beginDrag,
    moveDrag,
    finishDrag,
    resetDrag,
    stopAutoScroll,
    handlePointerDown,
  };
}
