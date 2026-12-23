import {
  isHighSurrogate,
  isLowSurrogate,
  snapOffsetToCodePointBoundary,
  type BlockCaret,
  type CaretRange,
} from "./carets";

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
