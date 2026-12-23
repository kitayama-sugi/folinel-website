export interface SelectionHandleMetrics {
  x: number;
  top: number;
  height: number;
}

export interface SelectionRectMetrics {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface ViewportRect {
  left: number;
  top: number;
  right: number;
  bottom: number;
  width: number;
  height: number;
}

export interface SelectionVisuals {
  startHandle: SelectionHandleMetrics;
  endHandle: SelectionHandleMetrics;
  rects: SelectionRectMetrics[];
  selectionRect: ViewportRect;
  firstLineRect: ViewportRect;
  lastLineRect: ViewportRect;
  visibleRect: ViewportRect | null;
}

export interface FloatingMenuLayoutInput {
  selectionRect: ViewportRect;
  firstLineRect: ViewportRect;
  lastLineRect: ViewportRect;
  visibleRect: ViewportRect | null;
  containerRect: ViewportRect;
  menuWidth: number;
  menuHeight: number;
  viewportWidth: number;
  viewportHeight: number;
  safeTop?: number;
  safeBottom?: number;
  edgePadding?: number;
  gapAbove?: number;
  gapBelow?: number;
}

export interface FloatingMenuPosition {
  left: number;
  top: number;
  placement: "top" | "bottom";
  arrowLeft: number;
  visible: boolean;
}

/**
 * 计算贴着选区悬浮的浮动菜单位置（默认正上方，空间不足翻转到正下方，水平防溢出且箭头始终对准选区）。
 */
export function computeFloatingMenuPosition(
  input: FloatingMenuLayoutInput,
): FloatingMenuPosition {
  const edgePadding = input.edgePadding ?? 10;
  const gapAbove = input.gapAbove ?? 12;
  const gapBelow = input.gapBelow ?? 26;
  const safeTop = Math.max(input.safeTop ?? 8, input.containerRect.top + 8);
  const safeBottom = Math.min(
    input.viewportHeight - (input.safeBottom ?? 10),
    input.containerRect.bottom - 8,
  );

  if (!input.visibleRect) {
    return {
      left: edgePadding,
      top: safeTop,
      placement: "top",
      arrowLeft: input.menuWidth / 2,
      visible: false,
    };
  }

  const anchorRect = input.visibleRect;
  const topCandidate =
    input.firstLineRect.top >= safeTop
      ? input.firstLineRect.top - input.menuHeight - gapAbove
      : anchorRect.top - input.menuHeight - gapAbove;
  const bottomCandidate =
    input.lastLineRect.bottom <= safeBottom
      ? input.lastLineRect.bottom + gapBelow
      : anchorRect.bottom + gapBelow;

  const fitsAbove = topCandidate >= safeTop;
  const fitsBelow = bottomCandidate + input.menuHeight <= safeBottom;

  let placement: "top" | "bottom";
  let top: number;

  if (fitsAbove) {
    placement = "top";
    top = topCandidate;
  } else if (fitsBelow) {
    placement = "bottom";
    top = bottomCandidate;
  } else {
    // Selection spans most/all of the viewport; keep menu reachable inside safe bounds.
    const spaceAbove = anchorRect.top - safeTop;
    const spaceBelow = safeBottom - anchorRect.bottom;
    if (spaceAbove >= spaceBelow) {
      placement = "top";
      top = Math.max(
        safeTop,
        Math.min(safeBottom - input.menuHeight, topCandidate),
      );
    } else {
      placement = "bottom";
      top = Math.max(
        safeTop,
        Math.min(safeBottom - input.menuHeight, bottomCandidate),
      );
    }
  }

  const targetCenter =
    placement === "top" && input.firstLineRect.top >= safeTop
      ? (input.firstLineRect.left + input.firstLineRect.right) / 2
      : placement === "bottom" && input.lastLineRect.bottom <= safeBottom
        ? (input.lastLineRect.left + input.lastLineRect.right) / 2
        : (anchorRect.left + anchorRect.right) / 2;

  const maxLeft = Math.max(
    edgePadding,
    input.viewportWidth - input.menuWidth - edgePadding,
  );
  const left = Math.max(
    edgePadding,
    Math.min(maxLeft, targetCenter - input.menuWidth / 2),
  );

  const arrowMargin = 16;
  const arrowLeft = Math.max(
    arrowMargin,
    Math.min(input.menuWidth - arrowMargin, targetCenter - left),
  );

  return {
    left: Math.round(left),
    top: Math.round(top),
    placement,
    arrowLeft: Math.round(arrowLeft),
    visible: true,
  };
}

function toViewportRect(rect: DOMRect): ViewportRect {
  return {
    left: rect.left,
    top: rect.top,
    right: rect.right,
    bottom: rect.bottom,
    width: rect.width,
    height: rect.height,
  };
}

function unionViewportRects(rects: ViewportRect[]): ViewportRect | null {
  if (!rects.length) return null;
  let left = Number.POSITIVE_INFINITY;
  let top = Number.POSITIVE_INFINITY;
  let right = Number.NEGATIVE_INFINITY;
  let bottom = Number.NEGATIVE_INFINITY;
  for (const rect of rects) {
    if (rect.left < left) left = rect.left;
    if (rect.top < top) top = rect.top;
    if (rect.right > right) right = rect.right;
    if (rect.bottom > bottom) bottom = rect.bottom;
  }
  return {
    left,
    top,
    right,
    bottom,
    width: Math.max(0, right - left),
    height: Math.max(0, bottom - top),
  };
}

export function measureSelectionVisuals(
  scrollContainer: HTMLElement,
  range: Range,
): SelectionVisuals | undefined {
  const rawRects = Array.from(range.getClientRects()).filter(
    (rect) => rect.width >= 0.5 && rect.height >= 0.5,
  );
  const viewportRects = rawRects.length
    ? rawRects.map(toViewportRect)
    : (() => {
        const fallback = range.getBoundingClientRect();
        return fallback.width > 0 || fallback.height > 0
          ? [toViewportRect(fallback)]
          : [];
      })();

  if (!viewportRects.length) return undefined;

  const scrollRect = scrollContainer.getBoundingClientRect();
  const scrollLeft = scrollContainer.scrollLeft;
  const scrollTop = scrollContainer.scrollTop;

  const first = viewportRects[0]!;
  const last = viewportRects[viewportRects.length - 1]!;
  const selectionRect = unionViewportRects(viewportRects)!;

  // Group rectangles on the first and last visual lines so floating menus
  // center naturally over the top or bottom line of a multi-line selection.
  const firstLineRects = viewportRects.filter(
    (rect) =>
      Math.abs(rect.top - first.top) <= Math.max(6, first.height * 0.45),
  );
  const lastLineRects = viewportRects.filter(
    (rect) =>
      Math.abs(rect.bottom - last.bottom) <= Math.max(6, last.height * 0.45),
  );
  const firstLineRect = unionViewportRects(firstLineRects) ?? first;
  const lastLineRect = unionViewportRects(lastLineRects) ?? last;

  const visibleTop = Math.max(0, scrollRect.top);
  const visibleBottom = Math.min(window.innerHeight, scrollRect.bottom);
  const visibleLineRects = viewportRects.filter(
    (rect) => rect.bottom > visibleTop + 2 && rect.top < visibleBottom - 2,
  );
  const visibleRect = unionViewportRects(visibleLineRects);

  const rects: SelectionRectMetrics[] = viewportRects.map((rect) => ({
    left: rect.left - scrollRect.left + scrollLeft,
    top: rect.top - scrollRect.top + scrollTop,
    width: rect.width,
    height: rect.height,
  }));

  return {
    startHandle: {
      x: first.left - scrollRect.left + scrollLeft,
      top: first.top - scrollRect.top + scrollTop,
      height: first.height,
    },
    endHandle: {
      x: last.right - scrollRect.left + scrollLeft,
      top: last.top - scrollRect.top + scrollTop,
      height: last.height,
    },
    rects,
    selectionRect,
    firstLineRect,
    lastLineRect,
    visibleRect,
  };
}
