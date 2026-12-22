export interface BoxRect {
  left: number;
  top: number;
  right: number;
  bottom: number;
  width: number;
  height: number;
}

export interface HighlightSegmentRect extends BoxRect {
  groupKey?: string | number;
}

export interface HighlightLineRect extends BoxRect {}

const LINE_GROUP_SELECTOR =
  "p, li, td, th, h1, h2, h3, h4, h5, h6, pre, blockquote, dt, dd, figcaption, [data-reader-block]";

function roundCoord(value: number): number {
  return Math.round(value * 100) / 100;
}

function verticalOverlap(
  aTop: number,
  aBottom: number,
  bTop: number,
  bBottom: number,
): number {
  return Math.min(aBottom, bBottom) - Math.max(aTop, bTop);
}

/**
 * 将同一段落/单元格内因行内标签、字体回退或空白拆碎的多个文本片段矩形
 * 合并为每一行连续、高度齐整的整行矩形，避免背景/下划线/波浪线断成一截一截。
 */
export function mergeRectsIntoLines(
  rects: readonly HighlightSegmentRect[],
): HighlightLineRect[] {
  const valid = rects.filter(
    (rect) =>
      Number.isFinite(rect.left) &&
      Number.isFinite(rect.top) &&
      Number.isFinite(rect.width) &&
      Number.isFinite(rect.height) &&
      rect.width >= 0.5 &&
      rect.height >= 0.5,
  );
  if (!valid.length) return [];

  const buckets = new Map<string | number, HighlightSegmentRect[]>();
  for (const rect of valid) {
    const key = rect.groupKey ?? "__default__";
    const list = buckets.get(key);
    if (list) list.push(rect);
    else buckets.set(key, [rect]);
  }

  const mergedLines: HighlightLineRect[] = [];

  for (const groupRects of buckets.values()) {
    const sorted = [...groupRects].sort((a, b) => {
      const midA = (a.top + a.bottom) / 2;
      const midB = (b.top + b.bottom) / 2;
      if (Math.abs(midA - midB) > 1) return midA - midB;
      return a.left - b.left;
    });

    const lines: HighlightLineRect[] = [];
    for (const rect of sorted) {
      let target: HighlightLineRect | undefined;
      let bestOverlapRatio = 0;

      for (const line of lines) {
        const overlap = verticalOverlap(
          line.top,
          line.bottom,
          rect.top,
          rect.bottom,
        );
        if (overlap <= 0) continue;
        const minHeight = Math.min(line.height, rect.height);
        const ratio = minHeight > 0 ? overlap / minHeight : 0;
        if (ratio >= 0.4 && ratio > bestOverlapRatio) {
          bestOverlapRatio = ratio;
          target = line;
        }
      }

      if (target) {
        target.left = Math.min(target.left, rect.left);
        target.top = Math.min(target.top, rect.top);
        target.right = Math.max(target.right, rect.right);
        target.bottom = Math.max(target.bottom, rect.bottom);
        target.width = Math.max(0, target.right - target.left);
        target.height = Math.max(0, target.bottom - target.top);
      } else {
        lines.push({
          left: rect.left,
          top: rect.top,
          right: rect.right,
          bottom: rect.bottom,
          width: rect.width,
          height: rect.height,
        });
      }
    }

    for (const line of lines) {
      const left = roundCoord(line.left);
      const top = roundCoord(line.top);
      const right = roundCoord(line.right);
      const bottom = roundCoord(line.bottom);
      mergedLines.push({
        left,
        top,
        right,
        bottom,
        width: roundCoord(Math.max(0, right - left)),
        height: roundCoord(Math.max(0, bottom - top)),
      });
    }
  }

  return mergedLines.sort((a, b) =>
    Math.abs(a.top - b.top) > 1 ? a.top - b.top : a.left - b.left,
  );
}

function pushClientRects(
  target: HighlightSegmentRect[],
  clientRects: DOMRectList,
  originLeft: number,
  originTop: number,
  groupKey: number,
) {
  for (let i = 0; i < clientRects.length; i += 1) {
    const rect = clientRects[i]!;
    if (rect.width < 0.5 || rect.height < 0.5) continue;
    const left = rect.left - originLeft;
    const top = rect.top - originTop;
    target.push({
      left,
      top,
      right: left + rect.width,
      bottom: top + rect.height,
      width: rect.width,
      height: rect.height,
      groupKey,
    });
  }
}

/**
 * 仅从 Range 覆盖的文本节点提取精确行片段并按视觉行合并，
 * 避免 block/inline 元素外框干扰及跨节点/字体回退导致的视觉断裂。
 */
export function collectRangeLineRects(
  range: Range,
  container: HTMLElement,
): HighlightLineRect[] {
  if (range.collapsed) return [];

  const containerRect = container.getBoundingClientRect();
  const originLeft = containerRect.left - container.scrollLeft;
  const originTop = containerRect.top - container.scrollTop;

  const groupIds = new WeakMap<Element, number>();
  let nextGroupId = 1;
  const getGroupId = (textNode: Text): number => {
    const parent = textNode.parentElement;
    const groupEl = parent?.closest(LINE_GROUP_SELECTOR) ?? container;
    const existing = groupIds.get(groupEl);
    if (existing !== undefined) return existing;
    const assigned = nextGroupId;
    nextGroupId += 1;
    groupIds.set(groupEl, assigned);
    return assigned;
  };

  const segments: HighlightSegmentRect[] = [];

  if (
    range.startContainer === range.endContainer &&
    range.startContainer.nodeType === Node.TEXT_NODE
  ) {
    const textNode = range.startContainer as Text;
    if (range.endOffset > range.startOffset) {
      pushClientRects(
        segments,
        range.getClientRects(),
        originLeft,
        originTop,
        getGroupId(textNode),
      );
    }
    return mergeRectsIntoLines(segments);
  }

  const root = range.commonAncestorContainer;
  const probeRange = document.createRange();
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);

  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const textNode = node as Text;
    if (!textNode.data.length) continue;
    if (!range.intersectsNode(textNode)) continue;

    probeRange.selectNodeContents(textNode);
    if (range.compareBoundaryPoints(Range.START_TO_START, probeRange) > 0) {
      if (range.startContainer === textNode) {
        probeRange.setStart(textNode, range.startOffset);
      } else {
        continue;
      }
    }
    if (range.compareBoundaryPoints(Range.END_TO_END, probeRange) < 0) {
      if (range.endContainer === textNode) {
        probeRange.setEnd(textNode, range.endOffset);
      } else {
        continue;
      }
    }

    if (probeRange.collapsed) continue;

    const slice = textNode.data.slice(
      probeRange.startOffset,
      probeRange.endOffset,
    );
    // 跳过仅由源码换行缩进构成的无意义空白文本节点（如列表项之间）
    if (/^\s+$/.test(slice) && /[\r\n]/.test(slice)) {
      const parent = textNode.parentElement;
      const whiteSpace = parent ? window.getComputedStyle(parent).whiteSpace : "";
      if (!whiteSpace.startsWith("pre")) continue;
    }

    pushClientRects(
      segments,
      probeRange.getClientRects(),
      originLeft,
      originTop,
      getGroupId(textNode),
    );
  }

  return mergeRectsIntoLines(segments);
}

/**
 * 为指定宽度生成一条相位连续、平滑衔接的 SVG 二次贝塞尔波浪路径。
 */
export function buildWavyPath(
  width: number,
  options?: {
    halfPeriod?: number;
    amplitude?: number;
    centerY?: number;
  },
): string {
  const safeWidth = Math.max(0, width);
  if (safeWidth < 0.5) return "";

  const halfPeriod = options?.halfPeriod ?? 4.5;
  const amplitude = options?.amplitude ?? 1.45;
  const centerY = options?.centerY ?? 3;

  const commands: string[] = [`M 0 ${roundCoord(centerY)}`];
  let x = 0;
  let direction = -1;

  while (x < safeWidth - 0.01) {
    const nextX = Math.min(safeWidth, x + halfPeriod);
    const span = nextX - x;
    const ratio = span / halfPeriod;
    const cx = roundCoord(x + span / 2);
    // 二次贝塞尔控制点偏移 2 * amplitude 时，曲线中点极值恰好为 amplitude
    const cy = roundCoord(centerY + direction * amplitude * 2 * ratio);
    commands.push(`Q ${cx} ${cy} ${roundCoord(nextX)} ${roundCoord(centerY)}`);
    x = nextX;
    direction = -direction;
  }

  return commands.join(" ");
}
