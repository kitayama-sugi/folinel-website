export interface BlockCaret {
  block: number;
  offset: number;
}

export interface CaretRange {
  start: BlockCaret;
  end: BlockCaret;
}

export interface WordBoundaries {
  start: number;
  end: number;
}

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

interface TextSegment {
  node: Text;
  start: number;
  end: number;
}

type CaretPositionLike = {
  offsetNode: Node | null;
  offset: number;
};

type DocumentWithCaretApis = Document & {
  caretPositionFromPoint?: (x: number, y: number) => CaretPositionLike | null;
  caretRangeFromPoint?: (x: number, y: number) => Range | null;
};

export function compareCarets(a: BlockCaret, b: BlockCaret): number {
  if (a.block !== b.block) return a.block - b.block;
  return a.offset - b.offset;
}

export function normalizeCaretRange(
  anchor: BlockCaret,
  focus: BlockCaret,
): CaretRange {
  return compareCarets(anchor, focus) <= 0
    ? { start: anchor, end: focus }
    : { start: focus, end: anchor };
}

export function isCaretRangeCollapsed(range: CaretRange): boolean {
  return (
    range.start.block === range.end.block &&
    range.start.offset === range.end.offset
  );
}

function isLowSurrogate(code: number): boolean {
  return code >= 0xdc00 && code <= 0xdfff;
}

function isHighSurrogate(code: number): boolean {
  return code >= 0xd800 && code <= 0xdbff;
}

export function snapOffsetToCodePointBoundary(
  text: string,
  offset: number,
  direction: "backward" | "forward" = "backward",
): number {
  const clamped = Math.max(0, Math.min(text.length, offset));
  if (clamped <= 0 || clamped >= text.length) return clamped;
  const code = text.charCodeAt(clamped);
  const prev = text.charCodeAt(clamped - 1);
  if (isLowSurrogate(code) && isHighSurrogate(prev)) {
    return direction === "forward" ? clamped + 1 : clamped - 1;
  }
  return clamped;
}

function isNonWhitespace(value: string): boolean {
  return /\S/.test(value);
}

function isWordCharacter(char: string): boolean {
  return /[\p{L}\p{N}_]/u.test(char);
}

function isCjkCharacter(char: string): boolean {
  return /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u.test(
    char,
  );
}

interface RawSegment {
  segment: string;
  index: number;
  isWordLike: boolean;
}

function segmentWords(text: string, locale: string): RawSegment[] {
  if (
    typeof Intl !== "undefined" &&
    "Segmenter" in Intl &&
    typeof Intl.Segmenter === "function"
  ) {
    try {
      const segmenter = new Intl.Segmenter(locale, { granularity: "word" });
      const segments: RawSegment[] = [];
      for (const item of segmenter.segment(text)) {
        segments.push({
          segment: item.segment,
          index: item.index,
          isWordLike: Boolean(item.isWordLike),
        });
      }
      return segments;
    } catch {
      // Fall back to regex segmentation below.
    }
  }

  const segments: RawSegment[] = [];
  let index = 0;
  while (index < text.length) {
    const rest = text.slice(index);
    const latin = rest.match(/^[A-Za-z0-9_]+(?:['’-][A-Za-z0-9_]+)*/);
    if (latin) {
      segments.push({ segment: latin[0], index, isWordLike: true });
      index += latin[0].length;
      continue;
    }
    const char = Array.from(rest)[0] ?? text[index]!;
    if (isCjkCharacter(char)) {
      segments.push({ segment: char, index, isWordLike: true });
      index += char.length;
      continue;
    }
    segments.push({
      segment: char,
      index,
      isWordLike: isWordCharacter(char),
    });
    index += char.length;
  }
  return segments;
}

/**
 * 根据文本内的 UTF-16 偏移定位最自然的词边界（支持中英文混排及 emoji 代理项）。
 */
export function wordBoundariesAtOffset(
  text: string,
  rawOffset: number,
  locale = "zh-CN",
): WordBoundaries | undefined {
  if (!text || !isNonWhitespace(text)) return undefined;
  const clamped = snapOffsetToCodePointBoundary(text, rawOffset, "backward");
  const segments = segmentWords(text, locale);
  if (!segments.length) return undefined;

  const findSegmentAt = (pos: number): number => {
    for (let i = 0; i < segments.length; i += 1) {
      const item = segments[i]!;
      if (pos >= item.index && pos < item.index + item.segment.length) {
        return i;
      }
    }
    return -1;
  };

  const toBounds = (item: RawSegment): WordBoundaries => ({
    start: item.index,
    end: item.index + item.segment.length,
  });

  const atIndex = findSegmentAt(
    clamped >= text.length ? Math.max(0, text.length - 1) : clamped,
  );
  const prevIndex = clamped > 0 ? findSegmentAt(clamped - 1) : -1;

  if (atIndex >= 0 && segments[atIndex]!.isWordLike) {
    return toBounds(segments[atIndex]!);
  }
  if (prevIndex >= 0 && segments[prevIndex]!.isWordLike) {
    return toBounds(segments[prevIndex]!);
  }

  // If the user pressed on punctuation or whitespace, look briefly to the
  // immediate neighbors for a word before falling back to the non-space token.
  if (atIndex >= 0 && isNonWhitespace(segments[atIndex]!.segment)) {
    return toBounds(segments[atIndex]!);
  }
  if (prevIndex >= 0 && isNonWhitespace(segments[prevIndex]!.segment)) {
    return toBounds(segments[prevIndex]!);
  }

  // Search outward for the nearest non-whitespace segment in the same block.
  const pivot = atIndex >= 0 ? atIndex : Math.max(0, prevIndex);
  for (let delta = 1; delta < segments.length; delta += 1) {
    const right = segments[pivot + delta];
    if (right && right.isWordLike) return toBounds(right);
    const left = segments[pivot - delta];
    if (left && left.isWordLike) return toBounds(left);
  }
  for (let delta = 1; delta < segments.length; delta += 1) {
    const right = segments[pivot + delta];
    if (right && isNonWhitespace(right.segment)) return toBounds(right);
    const left = segments[pivot - delta];
    if (left && isNonWhitespace(left.segment)) return toBounds(left);
  }

  return undefined;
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

export function supportsCustomHighlights(): boolean {
  return (
    typeof CSS !== "undefined" &&
    "highlights" in CSS &&
    typeof Highlight !== "undefined"
  );
}

export function getReaderBlocks(root: HTMLElement): HTMLElement[] {
  return [...root.querySelectorAll<HTMLElement>("[data-reader-block]")];
}

function collectTextSegments(block: Element): {
  segments: TextSegment[];
  text: string;
} {
  const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
  const segments: TextSegment[] = [];
  let cursor = 0;
  let text = "";
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const textNode = node as Text;
    const length = textNode.data.length;
    if (length === 0) continue;
    segments.push({ node: textNode, start: cursor, end: cursor + length });
    text += textNode.data;
    cursor += length;
  }
  return { segments, text };
}

export function getBlockRawText(block: Element): string {
  return collectTextSegments(block).text;
}

function rawOffsetForTextNode(
  block: Element,
  targetNode: Text,
  localOffset: number,
): number | undefined {
  const { segments } = collectTextSegments(block);
  for (const segment of segments) {
    if (segment.node === targetNode) {
      const clamped = Math.max(
        0,
        Math.min(targetNode.data.length, localOffset),
      );
      return segment.start + clamped;
    }
  }
  return undefined;
}

function domPointForBlockCaret(
  block: Element,
  offset: number,
): { node: Text; offset: number } | undefined {
  const { segments } = collectTextSegments(block);
  if (!segments.length) return undefined;
  const total = segments[segments.length - 1]!.end;
  const clamped = Math.max(0, Math.min(total, offset));
  for (const segment of segments) {
    if (clamped <= segment.end) {
      return {
        node: segment.node,
        offset: Math.max(
          0,
          Math.min(segment.node.data.length, clamped - segment.start),
        ),
      };
    }
  }
  const last = segments[segments.length - 1]!;
  return { node: last.node, offset: last.node.data.length };
}

export function domRangeFromCaretRange(
  root: HTMLElement,
  caretRange: CaretRange,
): Range | undefined {
  const blocks = getReaderBlocks(root);
  const startBlock = blocks[caretRange.start.block];
  const endBlock = blocks[caretRange.end.block];
  if (!startBlock || !endBlock) return undefined;

  const startPoint = domPointForBlockCaret(startBlock, caretRange.start.offset);
  const endPoint = domPointForBlockCaret(endBlock, caretRange.end.offset);
  if (!startPoint || !endPoint) return undefined;

  const range = document.createRange();
  range.setStart(startPoint.node, startPoint.offset);
  range.setEnd(endPoint.node, endPoint.offset);
  return range;
}

function caretFromBrowserPoint(
  clientX: number,
  clientY: number,
): { node: Node; offset: number } | undefined {
  const doc = document as DocumentWithCaretApis;
  if (typeof doc.caretPositionFromPoint === "function") {
    const position = doc.caretPositionFromPoint(clientX, clientY);
    if (position?.offsetNode) {
      return { node: position.offsetNode, offset: position.offset };
    }
  }
  if (typeof doc.caretRangeFromPoint === "function") {
    const range = doc.caretRangeFromPoint(clientX, clientY);
    if (range) {
      return { node: range.startContainer, offset: range.startOffset };
    }
  }
  return undefined;
}

function rectForCharacter(
  segment: TextSegment,
  localIndex: number,
  probeRange: Range,
): DOMRect | undefined {
  const data = segment.node.data;
  if (localIndex < 0 || localIndex >= data.length) return undefined;
  let end = localIndex + 1;
  if (
    end < data.length &&
    isHighSurrogate(data.charCodeAt(localIndex)) &&
    isLowSurrogate(data.charCodeAt(end))
  ) {
    end += 1;
  }
  probeRange.setStart(segment.node, localIndex);
  probeRange.setEnd(segment.node, end);
  const rects = probeRange.getClientRects();
  for (let i = 0; i < rects.length; i += 1) {
    const rect = rects[i]!;
    if (rect.width > 0 || rect.height > 0) return rect;
  }
  const bounding = probeRange.getBoundingClientRect();
  return bounding.width > 0 || bounding.height > 0 ? bounding : undefined;
}

function closestCaretInBlock(
  block: HTMLElement,
  blockIndex: number,
  clientX: number,
  clientY: number,
): BlockCaret | undefined {
  const { segments, text } = collectTextSegments(block);
  if (!segments.length || !text.length) return undefined;

  const blockRect = block.getBoundingClientRect();
  if (clientY <= blockRect.top - 2) {
    return { block: blockIndex, offset: 0 };
  }
  if (clientY >= blockRect.bottom + 2) {
    return { block: blockIndex, offset: text.length };
  }

  const probeRange = document.createRange();
  let bestOffset = 0;
  let bestVerticalDist = Number.POSITIVE_INFINITY;
  let bestHorizontalDist = Number.POSITIVE_INFINITY;

  for (const segment of segments) {
    probeRange.selectNodeContents(segment.node);
    const segRect = probeRange.getBoundingClientRect();
    if (segRect.width === 0 && segRect.height === 0) continue;

    // Skip segments clearly on another line when we already have a same-line match.
    const segVertDist =
      clientY < segRect.top
        ? segRect.top - clientY
        : clientY > segRect.bottom
          ? clientY - segRect.bottom
          : 0;
    if (bestVerticalDist === 0 && segVertDist > 4) continue;

    const data = segment.node.data;
    for (let i = 0; i < data.length; i += 1) {
      const charLength =
        i + 1 < data.length &&
        isHighSurrogate(data.charCodeAt(i)) &&
        isLowSurrogate(data.charCodeAt(i + 1))
          ? 2
          : 1;
      const rect = rectForCharacter(segment, i, probeRange);
      if (rect) {
        const vertDist =
          clientY < rect.top
            ? rect.top - clientY
            : clientY > rect.bottom
              ? clientY - rect.bottom
              : 0;
        const centerX = (rect.left + rect.right) / 2;
        const horizDist =
          clientX < rect.left
            ? rect.left - clientX
            : clientX > rect.right
              ? clientX - rect.right
              : Math.abs(clientX - centerX) * 0.01;

        const isBetter =
          vertDist < bestVerticalDist - 1 ||
          (Math.abs(vertDist - bestVerticalDist) <= 1 &&
            horizDist < bestHorizontalDist);

        if (isBetter) {
          bestVerticalDist = vertDist;
          bestHorizontalDist = horizDist;
          bestOffset =
            clientX >= centerX
              ? segment.start + i + charLength
              : segment.start + i;
        }
      }
      if (charLength === 2) i += 1;
    }
  }

  return {
    block: blockIndex,
    offset: snapOffsetToCodePointBoundary(text, bestOffset, "backward"),
  };
}

/**
 * 将视口坐标解析为阅读正文中的块级光标位置。
 * strict=true 用于发起新选区（长按/双击/拖拽起点），仅命中正文块内；
 * strict=false 用于拖拽扩选与拖动手柄，始终吸附至最近文本确保连续不卡顿。
 */
export function resolveCaretFromPoint(
  root: HTMLElement,
  clientX: number,
  clientY: number,
  options?: { strict?: boolean },
): BlockCaret | undefined {
  const strict = options?.strict ?? false;
  const blocks = getReaderBlocks(root);
  if (!blocks.length) return undefined;

  const hit = caretFromBrowserPoint(clientX, clientY);
  if (hit && hit.node.nodeType === Node.TEXT_NODE) {
    const textNode = hit.node as Text;
    const blockEl = textNode.parentElement?.closest<HTMLElement>(
      "[data-reader-block]",
    );
    if (blockEl && root.contains(blockEl)) {
      const blockIndex = Number(blockEl.dataset.readerBlock);
      if (Number.isInteger(blockIndex) && blocks[blockIndex] === blockEl) {
        const rect = blockEl.getBoundingClientRect();
        const tolerance = strict ? 10 : Number.POSITIVE_INFINITY;
        const withinStrict =
          clientX >= rect.left - tolerance &&
          clientX <= rect.right + tolerance &&
          clientY >= rect.top - tolerance &&
          clientY <= rect.bottom + tolerance;
        if (withinStrict) {
          const rawOffset = rawOffsetForTextNode(blockEl, textNode, hit.offset);
          if (rawOffset !== undefined) {
            return { block: blockIndex, offset: rawOffset };
          }
        }
      }
    }
  }

  // Fallback: locate nearest text-bearing block geometrically.
  let bestBlockIndex = -1;
  let bestDistance = Number.POSITIVE_INFINITY;
  for (let index = 0; index < blocks.length; index += 1) {
    const block = blocks[index]!;
    if (!getBlockRawText(block).trim()) continue;
    const rect = block.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) continue;

    if (strict) {
      const pad = 8;
      if (
        clientX < rect.left - pad ||
        clientX > rect.right + pad ||
        clientY < rect.top - pad ||
        clientY > rect.bottom + pad
      ) {
        continue;
      }
    }

    const vertDist =
      clientY < rect.top
        ? rect.top - clientY
        : clientY > rect.bottom
          ? clientY - rect.bottom
          : 0;
    const horizDist =
      clientX < rect.left
        ? rect.left - clientX
        : clientX > rect.right
          ? clientX - rect.right
          : 0;
    const distance = vertDist * 10 + horizDist;
    if (distance < bestDistance) {
      bestDistance = distance;
      bestBlockIndex = index;
    }
  }

  if (bestBlockIndex < 0) return undefined;
  return closestCaretInBlock(
    blocks[bestBlockIndex]!,
    bestBlockIndex,
    clientX,
    clientY,
  );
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

export function normalizedOffsetToRawOffset(
  raw: string,
  normalizedOffset: number,
): number {
  const target = Math.max(0, normalizedOffset);
  let normalizedIndex = 0;
  let inWhitespace = false;
  for (let index = 0; index < raw.length; index += 1) {
    const whitespace = /\s/.test(raw[index]!);
    if (whitespace && inWhitespace) continue;
    if (normalizedIndex === target) return index;
    normalizedIndex += 1;
    inWhitespace = whitespace;
  }
  return raw.length;
}

export interface AnchorLike {
  block: number;
  text: string;
  start: number;
  end: number;
}

export function anchorsMatch(
  a: ReadonlyArray<Pick<AnchorLike, "block" | "start" | "end">>,
  b: ReadonlyArray<Pick<AnchorLike, "block" | "start" | "end">>,
): boolean {
  if (a.length === 0 || a.length !== b.length) return false;
  for (let index = 0; index < a.length; index += 1) {
    const left = a[index]!;
    const right = b[index]!;
    if (
      left.block !== right.block ||
      left.start !== right.start ||
      left.end !== right.end
    ) {
      return false;
    }
  }
  return true;
}

export function caretRangeFromAnchors(
  root: HTMLElement,
  anchors: ReadonlyArray<AnchorLike>,
): CaretRange | null {
  if (!anchors.length) return null;
  const blocks = getReaderBlocks(root);
  const sorted = [...anchors].sort((left, right) =>
    left.block !== right.block
      ? left.block - right.block
      : left.start - right.start,
  );
  const first = sorted[0]!;
  const last = sorted[sorted.length - 1]!;
  const startBlock = blocks[first.block];
  const endBlock = blocks[last.block];
  if (!startBlock || !endBlock) return null;

  const startRawText = getBlockRawText(startBlock);
  const endRawText = getBlockRawText(endBlock);
  const startOffset = normalizedOffsetToRawOffset(startRawText, first.start);
  const endOffset = normalizedOffsetToRawOffset(endRawText, last.end);

  const range: CaretRange = {
    start: { block: first.block, offset: startOffset },
    end: { block: last.block, offset: endOffset },
  };
  return isCaretRangeCollapsed(range) ? null : range;
}

export function findMarkAtPoint<
  T extends { quote: string; anchors: ReadonlyArray<AnchorLike> },
>(
  root: HTMLElement,
  marks: readonly T[],
  clientX: number,
  clientY: number,
  rangeForAnchorFn: (
    block: Element | undefined,
    anchor: AnchorLike,
  ) => Range | undefined,
  paddingPx = 3,
): T | undefined {
  if (!marks.length) return undefined;
  const blocks = getReaderBlocks(root);
  let matched: T | undefined;
  let matchedLength = Number.POSITIVE_INFINITY;

  for (const mark of marks) {
    let hit = false;
    for (const anchor of mark.anchors) {
      const range = rangeForAnchorFn(blocks[anchor.block], anchor);
      if (!range) continue;
      const rects = Array.from(range.getClientRects());
      for (const rect of rects) {
        if (rect.width < 0.5 || rect.height < 0.5) continue;
        if (
          clientX >= rect.left - paddingPx &&
          clientX <= rect.right + paddingPx &&
          clientY >= rect.top - paddingPx &&
          clientY <= rect.bottom + paddingPx
        ) {
          hit = true;
          break;
        }
      }
      if (hit) break;
    }
    if (hit && mark.quote.length < matchedLength) {
      matched = mark;
      matchedLength = mark.quote.length;
    }
  }

  return matched;
}
