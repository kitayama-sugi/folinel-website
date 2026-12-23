import type { Anchor } from "../api";
import {
  normalizeTextWithBoundaries,
  normalizedOffsetAtRawBoundary,
} from "../anchors";

export function selectionAnchorKey(anchors: readonly Anchor[]): string {
  return anchors
    .map((anchor) => `${anchor.block}:${anchor.start}-${anchor.end}`)
    .join(",");
}

export function normalizedText(element: Element) {
  return normalizeTextWithBoundaries(element.textContent ?? "").text;
}

function boundaryText(root: Element, container: Node, offset: number) {
  const range = document.createRange();
  range.setStart(root, 0);
  range.setEnd(container, offset);
  return range.toString();
}

export function selectedAnchors(
  root: HTMLElement,
  range: Range,
): Anchor[] | undefined {
  const blocks = [...root.querySelectorAll<HTMLElement>("[data-reader-block]")];
  const anchors: Anchor[] = [];
  for (const [index, block] of blocks.entries()) {
    if (!range.intersectsNode(block)) continue;
    const blockRange = document.createRange();
    blockRange.selectNodeContents(block);
    const intersection = document.createRange();
    intersection.selectNodeContents(block);
    if (range.compareBoundaryPoints(Range.START_TO_START, blockRange) <= 0)
      intersection.setStart(block, 0);
    else intersection.setStart(range.startContainer, range.startOffset);
    if (range.compareBoundaryPoints(Range.END_TO_END, blockRange) >= 0)
      intersection.setEnd(block, block.childNodes.length);
    else intersection.setEnd(range.endContainer, range.endOffset);
    const normalized = normalizeTextWithBoundaries(block.textContent ?? "");
    const startRaw = boundaryText(
      block,
      intersection.startContainer,
      intersection.startOffset,
    ).length;
    const endRaw = boundaryText(
      block,
      intersection.endContainer,
      intersection.endOffset,
    ).length;
    const start = normalizedOffsetAtRawBoundary(
      normalized.boundaries,
      startRaw,
    );
    const end = normalizedOffsetAtRawBoundary(normalized.boundaries, endRaw);
    const text = normalized.text;
    if (end > start) anchors.push({ block: index, text, start, end });
  }
  return anchors.length ? anchors : undefined;
}

export function rangeForAnchor(block: Element | undefined, anchor: Anchor) {
  if (
    !block ||
    !Number.isInteger(anchor.start) ||
    !Number.isInteger(anchor.end)
  )
    return undefined;
  const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
  const nodes: Text[] = [];
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    nodes.push(node as Text);
  }
  const full = normalizedText(block);
  const target = anchor.text.replace(/\s+/g, " ");
  const start = Math.max(0, Math.min(full.length, anchor.start));
  const end = Math.max(start, Math.min(full.length, anchor.end));
  if (!target || target !== full || end <= start) return undefined;
  let raw = "";
  for (const node of nodes) {
    for (let index = 0; index < node.data.length; index += 1) {
      raw += node.data[index];
    }
  }
  const normalized = raw.replace(/\s+/g, " ");
  if (normalized.length < end) return undefined;
  const toRaw = (position: number) => {
    let normalizedIndex = 0;
    let inWhitespace = false;
    for (let index = 0; index < raw.length; index += 1) {
      const whitespace = /\s/.test(raw[index]!);
      if (whitespace && inWhitespace) continue;
      if (normalizedIndex === position) return index;
      normalizedIndex += 1;
      inWhitespace = whitespace;
    }
    return raw.length;
  };
  const fromRaw = toRaw(start);
  const toRawEnd = toRaw(end);
  let fromNode: Text | undefined;
  let toNode: Text | undefined;
  let fromOffset = 0;
  let toOffset = 0;
  let cursor = 0;
  for (const node of nodes) {
    const next = cursor + node.data.length;
    if (!fromNode && fromRaw <= next) {
      fromNode = node;
      fromOffset = Math.max(0, fromRaw - cursor);
    }
    if (!toNode && toRawEnd <= next) {
      toNode = node;
      toOffset = Math.max(0, toRawEnd - cursor);
    }
    cursor = next;
  }
  if (!fromNode || !toNode) return undefined;
  const range = document.createRange();
  range.setStart(fromNode, fromOffset);
  range.setEnd(toNode, toOffset);
  return range;
}
