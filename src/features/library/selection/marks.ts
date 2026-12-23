import { isCaretRangeCollapsed, type CaretRange } from "./carets";
import { getBlockRawText, getReaderBlocks } from "./dom";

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

// Quotes can repeat, and an edited block may reuse the same offsets.
export function matchesAnnotation(
  mark: { quote: string; anchors: readonly AnchorLike[] },
  selection: { quote: string; anchors: readonly AnchorLike[] },
) {
  return (
    mark.quote === selection.quote &&
    anchorsMatch(mark.anchors, selection.anchors) &&
    mark.anchors.every(
      (anchor, index) =>
        anchor.text.replace(/\s+/g, " ") ===
        selection.anchors[index]!.text.replace(/\s+/g, " "),
    )
  );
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
