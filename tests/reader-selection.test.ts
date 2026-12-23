import { describe, expect, test } from "bun:test";
import { matchesAnnotation } from "../src/features/library/selection/marks";
import {
  anchorsMatch,
  compareCarets,
  computeFloatingMenuPosition,
  isCaretRangeCollapsed,
  normalizeCaretRange,
  normalizedOffsetToRawOffset,
  snapOffsetToCodePointBoundary,
  wordBoundariesAtOffset,
  type ViewportRect,
} from "../src/features/library/selection";

function rect(
  left: number,
  top: number,
  width: number,
  height: number,
): ViewportRect {
  return {
    left,
    top,
    right: left + width,
    bottom: top + height,
    width,
    height,
  };
}

describe("reader custom selection caret utilities", () => {
  test("compares and normalizes forward and backward cross-block ranges", () => {
    const a = { block: 1, offset: 8 };
    const b = { block: 3, offset: 2 };

    expect(compareCarets(a, b)).toBeLessThan(0);
    expect(compareCarets(b, a)).toBeGreaterThan(0);
    expect(compareCarets(a, { block: 1, offset: 8 })).toBe(0);

    expect(normalizeCaretRange(a, b)).toEqual({ start: a, end: b });
    expect(normalizeCaretRange(b, a)).toEqual({ start: a, end: b });
    expect(
      isCaretRangeCollapsed({ start: a, end: { block: 1, offset: 8 } }),
    ).toBe(true);
    expect(isCaretRangeCollapsed({ start: a, end: b })).toBe(false);
  });

  test("avoids splitting UTF-16 surrogate pairs", () => {
    const text = "Hi😀ok";
    // "😀" occupies UTF-16 indices 2 and 3.
    expect(snapOffsetToCodePointBoundary(text, 3, "backward")).toBe(2);
    expect(snapOffsetToCodePointBoundary(text, 3, "forward")).toBe(4);
    expect(snapOffsetToCodePointBoundary(text, 2, "backward")).toBe(2);
  });
});

describe("reader word selection boundaries", () => {
  test("selects full English words and falls back cleanly at trailing boundary", () => {
    const sentence = "Hello reader world";
    const mid = wordBoundariesAtOffset(sentence, 8, "en-US");
    expect(mid).toBeDefined();
    expect(sentence.slice(mid!.start, mid!.end)).toBe("reader");

    // Pressing right after the last letter of "Hello" lands on the space at index 5.
    const trailing = wordBoundariesAtOffset(sentence, 5, "en-US");
    expect(trailing).toBeDefined();
    expect(sentence.slice(trailing!.start, trailing!.end)).toBe("Hello");
  });

  test("segments Chinese words rather than selecting the entire paragraph", () => {
    const text = "我们在阅读界面屏蔽系统长按菜单";
    const bounds = wordBoundariesAtOffset(text, 4, "zh-CN");
    expect(bounds).toBeDefined();
    const word = text.slice(bounds!.start, bounds!.end);
    expect(word.length).toBeGreaterThan(0);
    expect(word.length).toBeLessThan(text.length);
    expect(text.includes(word)).toBe(true);
  });

  test("handles mixed Chinese and English text and rejects whitespace-only blocks", () => {
    const mixed = "使用 Lateron 阅读长文";
    const english = wordBoundariesAtOffset(mixed, 5, "zh-CN");
    expect(english).toBeDefined();
    expect(mixed.slice(english!.start, english!.end)).toBe("Lateron");

    expect(wordBoundariesAtOffset("   \n\t  ", 2, "zh-CN")).toBeUndefined();
  });
});

describe("floating selection menu layout", () => {
  const container = rect(0, 56, 390, 788);

  test("places menu centered above selection when space permits", () => {
    const line = rect(140, 320, 110, 26);
    const pos = computeFloatingMenuPosition({
      selectionRect: line,
      firstLineRect: line,
      lastLineRect: line,
      visibleRect: line,
      containerRect: container,
      menuWidth: 280,
      menuHeight: 44,
      viewportWidth: 390,
      viewportHeight: 844,
      gapAbove: 12,
      gapBelow: 28,
    });

    expect(pos.visible).toBe(true);
    expect(pos.placement).toBe("top");
    expect(pos.top).toBe(320 - 44 - 12);
    // Selection center is 195; menu left should be 195 - 140 = 55.
    expect(pos.left).toBe(55);
    expect(pos.arrowLeft).toBe(140);
  });

  test("flips below selection when too close to top toolbar", () => {
    const line = rect(140, 72, 110, 26);
    const pos = computeFloatingMenuPosition({
      selectionRect: line,
      firstLineRect: line,
      lastLineRect: line,
      visibleRect: line,
      containerRect: container,
      menuWidth: 280,
      menuHeight: 44,
      viewportWidth: 390,
      viewportHeight: 844,
      gapAbove: 12,
      gapBelow: 28,
    });

    expect(pos.visible).toBe(true);
    expect(pos.placement).toBe("bottom");
    expect(pos.top).toBe(72 + 26 + 28);
  });

  test("clamps horizontally within viewport and keeps arrow pointed at selection", () => {
    const line = rect(18, 300, 44, 24);
    const pos = computeFloatingMenuPosition({
      selectionRect: line,
      firstLineRect: line,
      lastLineRect: line,
      visibleRect: line,
      containerRect: container,
      menuWidth: 280,
      menuHeight: 44,
      viewportWidth: 390,
      viewportHeight: 844,
      edgePadding: 10,
    });

    expect(pos.visible).toBe(true);
    expect(pos.left).toBe(10);
    // Selection center is 40; arrow offset relative to menu left=10 is 30.
    expect(pos.arrowLeft).toBe(30);
  });

  test("hides menu when selection scrolls completely out of viewport", () => {
    const offscreen = rect(100, -120, 140, 24);
    const pos = computeFloatingMenuPosition({
      selectionRect: offscreen,
      firstLineRect: offscreen,
      lastLineRect: offscreen,
      visibleRect: null,
      containerRect: container,
      menuWidth: 280,
      menuHeight: 44,
      viewportWidth: 390,
      viewportHeight: 844,
    });

    expect(pos.visible).toBe(false);
  });

  test("keeps menu within safe bounds for selections spanning the full viewport", () => {
    const full = rect(30, 20, 320, 860);
    const visible = rect(30, 56, 320, 788);
    const pos = computeFloatingMenuPosition({
      selectionRect: full,
      firstLineRect: rect(30, 20, 320, 26),
      lastLineRect: rect(30, 854, 180, 26),
      visibleRect: visible,
      containerRect: container,
      menuWidth: 280,
      menuHeight: 44,
      viewportWidth: 390,
      viewportHeight: 844,
    });

    expect(pos.visible).toBe(true);
    expect(pos.top).toBeGreaterThanOrEqual(64);
    expect(pos.top + 44).toBeLessThanOrEqual(836);
  });
});

describe("anchor mapping and matching utilities", () => {
  test("maps normalized whitespace offsets back to raw block indices", () => {
    const raw = "Hello   world\n\tLateron";
    // Normalized string: "Hello world Lateron" (length 19)
    expect(normalizedOffsetToRawOffset(raw, 0)).toBe(0);
    expect(normalizedOffsetToRawOffset(raw, 6)).toBe(8); // 'w' in "world"
    expect(normalizedOffsetToRawOffset(raw, 12)).toBe(15); // 'L' in "Lateron"
    expect(normalizedOffsetToRawOffset(raw, 19)).toBe(raw.length);
  });

  test("matches identical multi-block anchor arrays and rejects mismatches", () => {
    const a = [
      { block: 0, start: 4, end: 12 },
      { block: 1, start: 0, end: 9 },
    ];
    const b = [
      { block: 0, start: 4, end: 12 },
      { block: 1, start: 0, end: 9 },
    ];
    const c = [
      { block: 0, start: 4, end: 12 },
      { block: 1, start: 0, end: 10 },
    ];
    expect(anchorsMatch(a, b)).toBe(true);
    expect(anchorsMatch(a, c)).toBe(false);
    expect(anchorsMatch([], [])).toBe(false);
  });

  test("duplicate words require matching offsets, block context and all anchor segments", () => {
    const first = { block: 0, start: 0, end: 4, text: "same same" };
    const mark = { quote: "same", anchors: [first] };
    expect(matchesAnnotation(mark, mark)).toBe(true);
    for (const other of [
      { ...first, start: 5, end: 9 },
      { ...first, block: 1 },
      { ...first, text: "same edit" },
    ]) {
      expect(matchesAnnotation(mark, { ...mark, anchors: [other] })).toBe(
        false,
      );
    }
    expect(matchesAnnotation(mark, { ...mark, anchors: [] })).toBe(false);
    const second = { ...first, block: 1 };
    const multi = { quote: "samesame", anchors: [first, second] };
    expect(
      matchesAnnotation(multi, {
        ...multi,
        anchors: [first, { ...second, block: 2 }],
      }),
    ).toBe(false);
  });

  test("flips taller two-row floating menu below selection when top space is tight", () => {
    const container = rect(0, 56, 390, 788);
    const line = rect(90, 140, 180, 24);
    // Top space is 140 - (56 + 8) = 76px; fits single-row (46px) but NOT two-row (106px).
    const pos = computeFloatingMenuPosition({
      selectionRect: line,
      firstLineRect: line,
      lastLineRect: line,
      visibleRect: line,
      containerRect: container,
      menuWidth: 300,
      menuHeight: 106,
      viewportWidth: 390,
      viewportHeight: 844,
      gapAbove: 12,
      gapBelow: 24,
    });
    expect(pos.visible).toBe(true);
    expect(pos.placement).toBe("bottom");
    expect(pos.top).toBe(140 + 24 + 24);
  });
});
