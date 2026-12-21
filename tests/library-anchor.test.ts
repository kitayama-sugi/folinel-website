import { describe, expect, test } from "bun:test";
import {
  normalizeTextWithBoundaries,
  normalizedOffsetAtRawBoundary,
} from "../src/features/library/anchors";

describe("library reader anchor normalization", () => {
  test("collapses whitespace and maps raw boundaries", () => {
    const normalized = normalizeTextWithBoundaries("一  二\n三");

    expect(normalized.text).toBe("一 二 三");
    expect(normalizedOffsetAtRawBoundary(normalized.boundaries, 0)).toBe(0);
    expect(normalizedOffsetAtRawBoundary(normalized.boundaries, 2)).toBe(2);
    expect(normalizedOffsetAtRawBoundary(normalized.boundaries, 3)).toBe(2);
    expect(normalizedOffsetAtRawBoundary(normalized.boundaries, 4)).toBe(3);
    expect(normalizedOffsetAtRawBoundary(normalized.boundaries, 6)).toBe(5);
  });

  test("keeps UTF-16 offsets for supplementary characters", () => {
    const normalized = normalizeTextWithBoundaries("A 😀 B");

    expect(normalized.text).toBe("A 😀 B");
    expect(normalized.text.length).toBe(6);
    expect(normalizedOffsetAtRawBoundary(normalized.boundaries, 4)).toBe(4);
    expect(normalizedOffsetAtRawBoundary(normalized.boundaries, 6)).toBe(6);
  });
});
