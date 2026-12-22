import { describe, expect, test } from "bun:test";
import {
  buildWavyPath,
  mergeRectsIntoLines,
  type HighlightSegmentRect,
} from "../src/features/library/highlightGeometry";

function seg(
  left: number,
  top: number,
  width: number,
  height: number,
  groupKey: string | number = 1,
): HighlightSegmentRect {
  return {
    left,
    top,
    right: left + width,
    bottom: top + height,
    width,
    height,
    groupKey,
  };
}

describe("highlight geometry line merging", () => {
  test("merges fragmented inline segments on the same visual line into one continuous rect", () => {
    // 模拟同一行中：中文文本 + 带 padding 间隙与较小字号的 <code> + 英文混排文本
    const segments = [
      seg(0, 10, 80, 22, 1),
      seg(86, 12, 54, 18, 1), // inline code: 水平有 padding 间隙、高度较矮且 top 偏移
      seg(146, 9, 94, 24, 1), // font fallback: 高度略高
    ];

    const lines = mergeRectsIntoLines(segments);
    expect(lines).toHaveLength(1);
    expect(lines[0]).toEqual({
      left: 0,
      top: 9,
      right: 240,
      bottom: 33,
      width: 240,
      height: 24,
    });
  });

  test("keeps distinct visual lines separated while merging fragments per line", () => {
    const segments = [
      seg(120, 10, 180, 22, 1),
      seg(304, 11, 96, 20, 1),
      seg(0, 41, 140, 22, 1),
      seg(144, 42, 110, 20, 1),
      seg(0, 72, 95, 22, 1),
    ];

    const lines = mergeRectsIntoLines(segments);
    expect(lines).toHaveLength(3);
    expect(lines[0]).toEqual({
      left: 120,
      top: 10,
      right: 400,
      bottom: 32,
      width: 280,
      height: 22,
    });
    expect(lines[1]).toEqual({
      left: 0,
      top: 41,
      right: 254,
      bottom: 63,
      width: 254,
      height: 22,
    });
    expect(lines[2]).toEqual({
      left: 0,
      top: 72,
      right: 95,
      bottom: 94,
      width: 95,
      height: 22,
    });
  });

  test("does not bridge across distinct table cells or block groups sharing the same Y", () => {
    const segments = [
      seg(0, 10, 90, 22, "td-1"),
      seg(140, 10, 110, 22, "td-2"),
    ];

    const lines = mergeRectsIntoLines(segments);
    expect(lines).toHaveLength(2);
    expect(lines[0]!.left).toBe(0);
    expect(lines[0]!.right).toBe(90);
    expect(lines[1]!.left).toBe(140);
    expect(lines[1]!.right).toBe(250);
  });

  test("ignores degenerate zero-width or zero-height rects", () => {
    const segments = [
      seg(10, 10, 0, 22, 1),
      seg(10, 10, 50, 0.2, 1),
      seg(20, 10, 60, 20, 1),
    ];

    const lines = mergeRectsIntoLines(segments);
    expect(lines).toHaveLength(1);
    expect(lines[0]).toEqual({
      left: 20,
      top: 10,
      right: 80,
      bottom: 30,
      width: 60,
      height: 20,
    });
  });
});

describe("continuous wavy path builder", () => {
  test("returns empty string for negligible widths", () => {
    expect(buildWavyPath(0)).toBe("");
    expect(buildWavyPath(0.2)).toBe("");
  });

  test("generates a single continuous alternating quadratic wave spanning the full width", () => {
    const path = buildWavyPath(20, {
      halfPeriod: 5,
      amplitude: 1.5,
      centerY: 3,
    });
    expect(path.startsWith("M 0 3 ")).toBe(true);
    expect(path.endsWith(" 20 3")).toBe(true);

    const segments = path.split(" Q ").slice(1);
    expect(segments).toHaveLength(4);
    // 确认上下交替波动且相位不重置
    expect(segments[0]).toBe("2.5 0 5 3");
    expect(segments[1]).toBe("7.5 6 10 3");
    expect(segments[2]).toBe("12.5 0 15 3");
    expect(segments[3]).toBe("17.5 6 20 3");
  });

  test("scales the final partial half-wave cleanly to end exactly at width", () => {
    const path = buildWavyPath(12.5, {
      halfPeriod: 5,
      amplitude: 1.5,
      centerY: 3,
    });
    expect(path.endsWith(" 12.5 3")).toBe(true);
    const segments = path.split(" Q ").slice(1);
    expect(segments).toHaveLength(3);
    expect(segments[2]).toBe("11.25 1.5 12.5 3");
  });
});
