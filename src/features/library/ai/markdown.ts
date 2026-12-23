import DOMPurify from "dompurify";
import { Marked } from "marked";

const aiMarked = new Marked({
  gfm: true,
  breaks: true,
});

export function renderAiMarkdown(markdown: string): string {
  const html = aiMarked.parse(markdown, { async: false });
  const rawHtml = typeof html === "string" ? html : "";
  if (typeof window === "undefined") return rawHtml;
  const clean = DOMPurify.sanitize(rawHtml, {
    USE_PROFILES: { html: true },
    FORBID_TAGS: ["style", "script", "iframe", "object", "embed", "form"],
  });
  return clean.replace(
    /<a\s+/g,
    '<a target="_blank" rel="noopener noreferrer" ',
  );
}
