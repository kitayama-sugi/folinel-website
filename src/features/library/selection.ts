export {
  type BlockCaret,
  type CaretRange,
  type WordBoundaries,
  compareCarets,
  normalizeCaretRange,
  isCaretRangeCollapsed,
  snapOffsetToCodePointBoundary,
  wordBoundariesAtOffset,
} from "./selection/carets";
export {
  type SelectionHandleMetrics,
  type SelectionRectMetrics,
  type ViewportRect,
  type SelectionVisuals,
  type FloatingMenuLayoutInput,
  type FloatingMenuPosition,
  computeFloatingMenuPosition,
  measureSelectionVisuals,
} from "./selection/geometry";
export {
  supportsCustomHighlights,
  getReaderBlocks,
  getBlockRawText,
  domRangeFromCaretRange,
  resolveCaretFromPoint,
} from "./selection/dom";
export {
  normalizedOffsetToRawOffset,
  type AnchorLike,
  anchorsMatch,
  caretRangeFromAnchors,
  findMarkAtPoint,
} from "./selection/marks";
