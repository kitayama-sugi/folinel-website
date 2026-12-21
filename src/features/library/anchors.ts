/**
 * 将 DOM 文本的空白归一化为 ReaderKit 使用的单个空格，并保留
 * 每个归一化边界对应的原始 UTF-16 边界。DOM Range 的 offset 同样使用
 * UTF-16，因此不会把 emoji 或其它代理项拆成错误的位置。
 */
export function normalizeTextWithBoundaries(raw: string) {
  const boundaries = new Array<number>(raw.length + 1);
  let normalized = "";
  let inWhitespace = false;

  for (let index = 0; index < raw.length; index += 1) {
    const whitespace = /\s/.test(raw[index]!);
    boundaries[index] = normalized.length;
    if (whitespace) {
      if (inWhitespace) continue;
      normalized += " ";
    } else {
      normalized += raw[index]!;
    }
    inWhitespace = whitespace;
  }
  boundaries[raw.length] = normalized.length;
  return { text: normalized, boundaries };
}

export function normalizedOffsetAtRawBoundary(
  boundaries: readonly number[],
  rawOffset: number,
) {
  const offset = Math.max(0, Math.min(boundaries.length - 1, rawOffset));
  return boundaries[offset]!;
}
