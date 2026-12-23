const MAX_ARTICLE_CONTEXT_CHARS = 3600;

export function buildReaderSystemPrompt(options: {
  articleTitle: string;
  articleMarkdown: string;
  quote?: string;
  customSystemPrompt?: string;
}): string {
  const baseInstruction =
    options.customSystemPrompt?.trim() ||
    "You are Lateron's thoughtful reading assistant. Reply in the same language as the user's question. Be clear, structured, insightful, and grounded in the article and quoted passage.";

  const excerpt = options.articleMarkdown
    .replace(/\r\n/g, "\n")
    .trim()
    .slice(0, MAX_ARTICLE_CONTEXT_CHARS);

  const parts = [baseInstruction, `\nArticle title: ${options.articleTitle}`];
  if (options.quote?.trim()) {
    parts.push(`\nFocused passage:\n"""\n${options.quote.trim()}\n"""`);
  }
  if (excerpt) {
    parts.push(`\nArticle excerpt for context:\n${excerpt}`);
  }
  return parts.join("\n");
}

export function buildTranslationPrompt(options: {
  text: string;
  targetLanguageName: string;
  articleTitle?: string;
}): { systemPrompt: string; userPrompt: string } {
  const systemParts = [
    `You are a precise literary and technical translator. Translate the user's selected text into natural, idiomatic ${options.targetLanguageName}.`,
    "Output only the translation itself—no preface, quotes, labels, or commentary.",
    "Preserve original paragraph breaks, inline code identifiers, and technical terms where appropriate.",
  ];
  if (options.articleTitle?.trim()) {
    systemParts.push(
      `Article title for context: ${options.articleTitle.trim()}`,
    );
  }
  return {
    systemPrompt: systemParts.join("\n"),
    userPrompt: options.text.trim(),
  };
}
