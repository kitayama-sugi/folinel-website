import DOMPurify from "dompurify";
import { marked, type Token } from "marked";

function readableToken(token: Token): string {
  if (["image", "def", "hr", "checkbox"].includes(token.type)) return "";
  if (["br", "space"].includes(token.type)) return "\n";
  if (token.type === "table") {
    const table = token as unknown as { header: Token[]; rows: Token[][] };
    const cells: Token[][] = table.rows.reduce<Token[][]>(
      (all, row) => [...all, row],
      [table.header],
    );
    return cells.map((cell) => cell.map(readableToken).join("")).join("\n");
  }
  const withTokens = token as Token & { tokens?: Token[]; text?: string };
  const text = withTokens.tokens
    ? (withTokens.tokens as Token[]).map(readableToken).join("")
    : (withTokens.text ?? "");
  return /^(paragraph|heading|list_item|code|blockquote)$/.test(token.type)
    ? `${text}\n`
    : text;
}

export function tokenBlocks(markdown: string) {
  const tokens = marked.lexer(markdown);
  return tokens.map((token) => ({
    html: DOMPurify.sanitize(
      String(marked.parser(Object.assign([token], { links: tokens.links }))),
    ),
    text: readableToken(token).replace(/\s+/g, " "),
    heading:
      token.type === "heading"
        ? { level: token.depth, title: token.text }
        : undefined,
  }));
}
