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

export function isLowSurrogate(code: number): boolean {
  return code >= 0xdc00 && code <= 0xdfff;
}

export function isHighSurrogate(code: number): boolean {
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
