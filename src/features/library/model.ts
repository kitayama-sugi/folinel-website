import type {
  Anchor,
  LibraryArticle,
  LibrarySnapshot,
  Mark,
  MarkColor,
  MarkStyle,
} from "./api";

export type LibraryFilter = "all" | "unread" | "starred" | "archived";
export type LibrarySort = "newest" | "oldest" | "title";
export type LibraryViewMode = "grid" | "list";

export interface NormalizedFolder {
  id: string;
  name: string;
  parentId?: string;
  color?: string;
  depth: number;
  count: number;
  order: number;
}

export interface NormalizedTag {
  id: string;
  name: string;
  color?: string;
  count: number;
  order: number;
}

export interface LibraryCounts {
  all: number;
  unread: number;
  starred: number;
  archived: number;
}

export interface LibraryIndex {
  folders: NormalizedFolder[];
  tags: NormalizedTag[];
  folderById: Map<string, NormalizedFolder>;
  tagById: Map<string, NormalizedTag>;
  articleFolders: Map<string, NormalizedFolder[]>;
  articleTags: Map<string, NormalizedTag[]>;
  counts: LibraryCounts;
}

const HEX_COLOR_RE = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;
const NAMED_COLORS: Record<string, string> = {
  red: "#d95c5c",
  pink: "#df6b8f",
  orange: "#d98236",
  yellow: "#c9972c",
  green: "#479361",
  teal: "#2f8f8b",
  blue: "#3b76d8",
  purple: "#8464d6",
  indigo: "#5966d6",
  gray: "#7b7b75",
};

function rowString(row: Record<string, unknown>, ...keys: string[]): string {
  for (const key of keys) {
    const value = row[key];
    if (typeof value === "string") {
      const trimmed = value.trim();
      if (trimmed) return trimmed;
    } else if (typeof value === "number" && Number.isFinite(value)) {
      return String(value);
    }
  }
  return "";
}

function rowNumber(
  row: Record<string, unknown>,
  fallback: number,
  ...keys: string[]
): number {
  for (const key of keys) {
    const value = row[key];
    if (typeof value === "number" && Number.isFinite(value)) return value;
  }
  return fallback;
}

function isRowDeleted(row: Record<string, unknown>): boolean {
  if (row.is_deleted === true || row.is_deleted === 1) return true;
  if (row.deleted === true || row.deleted === 1) return true;
  const deletedAt = row.deleted_at;
  if (typeof deletedAt === "number" && deletedAt > 0) return true;
  if (typeof deletedAt === "string" && deletedAt.trim().length > 0) return true;
  return false;
}

export function sanitizeColor(raw: string): string | undefined {
  if (!raw) return undefined;
  const value = raw.trim();
  if (HEX_COLOR_RE.test(value)) return value;
  const named = NAMED_COLORS[value.toLowerCase()];
  return named;
}

export function articleHostname(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

function stripMarkdown(markdown: string): string {
  return markdown
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/[#>*_~`|-]/g, " ");
}

export function estimateReadingStats(markdown: string) {
  const plain = stripMarkdown(markdown);
  const cjkCount = (
    plain.match(/[\u4e00-\u9fff\u3040-\u30ff\uac00-\ud7af]/g) ?? []
  ).length;
  const latinWords = (
    plain
      .replace(/[\u4e00-\u9fff\u3040-\u30ff\uac00-\ud7af]/g, " ")
      .match(/[a-zA-Z0-9]+/g) ?? []
  ).length;
  return {
    wordCount: cjkCount + latinWords,
    readingMinutes: Math.max(1, Math.round(cjkCount / 380 + latinWords / 220)),
  };
}

export function estimateWordCount(markdown: string): number {
  return estimateReadingStats(markdown).wordCount;
}

export function estimateReadingMinutes(markdown: string): number {
  return estimateReadingStats(markdown).readingMinutes;
}

export function domainToneIndex(hostname: string): number {
  let hash = 0;
  for (let i = 0; i < hostname.length; i += 1) {
    hash = (hash * 31 + hostname.charCodeAt(i)) >>> 0;
  }
  return hash % 6;
}

export interface CardMedia {
  url: string;
  kind: "image" | "video";
}

export interface ArticleSiteInfo {
  name: string;
  hostname: string;
  iconUrl?: string;
  monogram: string;
  tone: number;
}
export type CardPreviewContent =
  | {
      kind: "highlight";
      before: string;
      highlight: string;
      after: string;
      color: MarkColor;
      style: MarkStyle;
      hasHighlight: boolean;
      note?: string;
    }
  | {
      kind: "note";
      text: string;
    }
  | {
      kind: "excerpt";
      text: string;
    };

const AVATAR_HOST_PATTERNS: RegExp[] = [
  /^avatars\.githubusercontent\.com$/i,
  /^(?:www\.|secure\.)?gravatar\.com$/i,
  /^ui-avatars\.com$/i,
  /^sns-avatar[^.]*\.xhscdn\.com$/i,
  /^tvax?\d*\.sinaimg\.cn$/i,
  /^(?:third)?wx\.qlogo\.cn$/i,
  /^yt\d+\.(?:ggpht\.com|googleusercontent\.com)$/i,
  /^abs\.twimg\.com$/i,
];

const AVATAR_PATH_PATTERNS: RegExp[] = [
  /\/profile_images?\//i,
  /\/(?:user[-_]?)?avatars?\//i,
  /\/headimg\b/i,
  /\/bfs\/face\//i,
  /\/userpic\b/i,
  /\/favicons?\b/i,
  /\/apple-touch-icon/i,
  /\/safari-pinned-tab/i,
  /\/mstile-/i,
  /\/site[-_]?icon/i,
  /\/brand[-_]?logo/i,
];

const AVATAR_FILENAME_PATTERNS: RegExp[] = [
  /\.ico$/i,
  /^favicon(?:[-_.].*)?$/i,
  /^apple-touch-icon/i,
  /(?:^|[-_.])(?:avatar|headimg|userpic|profile[-_]?pic|site[-_]?icon)(?:[-_.]|$)/i,
  /(?:^|[-_.])logo(?:\.[a-z0-9]+)?$/i,
];

const ZHIHU_AVATAR_RE = /zhimg\.com\/.*_(?:im|is|xs|s|l)\.(?:jpg|jpeg|png|webp)$/i;

const KNOWN_SITES: Array<{ match: (host: string) => boolean; name: string }> = [
  { match: (h) => h === "mp.weixin.qq.com", name: "微信公众号" },
  { match: (h) => h === "zhihu.com" || h.endsWith(".zhihu.com"), name: "知乎" },
  {
    match: (h) => h === "xiaohongshu.com" || h.endsWith(".xiaohongshu.com"),
    name: "小红书",
  },
  {
    match: (h) => h === "bilibili.com" || h.endsWith(".bilibili.com") || h === "b23.tv",
    name: "哔哩哔哩",
  },
  {
    match: (h) =>
      h === "youtube.com" || h.endsWith(".youtube.com") || h === "youtu.be",
    name: "YouTube",
  },
  {
    match: (h) =>
      h === "x.com" || h === "twitter.com" || h.endsWith(".twitter.com"),
    name: "X",
  },
  {
    match: (h) => h === "weibo.com" || h.endsWith(".weibo.com") || h === "m.weibo.cn",
    name: "微博",
  },
  { match: (h) => h === "github.com" || h.endsWith(".github.com"), name: "GitHub" },
  { match: (h) => h === "sspai.com" || h.endsWith(".sspai.com"), name: "少数派" },
  { match: (h) => h === "juejin.cn" || h.endsWith(".juejin.cn"), name: "掘金" },
  { match: (h) => h === "douban.com" || h.endsWith(".douban.com"), name: "豆瓣" },
  { match: (h) => h === "douyin.com" || h.endsWith(".douyin.com"), name: "抖音" },
  { match: (h) => h === "medium.com" || h.endsWith(".medium.com"), name: "Medium" },
  {
    match: (h) => h === "substack.com" || h.endsWith(".substack.com"),
    name: "Substack",
  },
  { match: (h) => h === "reddit.com" || h.endsWith(".reddit.com"), name: "Reddit" },
  { match: (h) => h === "news.ycombinator.com", name: "Hacker News" },
  { match: (h) => h === "notion.so" || h.endsWith(".notion.site"), name: "Notion" },
  { match: (h) => h === "figma.com" || h.endsWith(".figma.com"), name: "Figma" },
  { match: (h) => h === "linear.app" || h.endsWith(".linear.app"), name: "Linear" },
  { match: (h) => h === "vercel.com" || h.endsWith(".vercel.com"), name: "Vercel" },
  {
    match: (h) => h === "anthropic.com" || h.endsWith(".anthropic.com"),
    name: "Anthropic",
  },
  { match: (h) => h === "openai.com" || h.endsWith(".openai.com"), name: "OpenAI" },
];

function isRecordLike(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function isSafeImageUrl(raw: unknown): raw is string {
  if (typeof raw !== "string") return false;
  const value = raw.trim();
  if (!value) return false;
  if (/^data:image\/(?:png|jpeg|jpg|webp|gif|avif|svg\+xml);/i.test(value)) {
    return true;
  }
  if (value.startsWith("/") && !value.startsWith("//")) return true;
  try {
    const parsed = new URL(value);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

function normalizeUrlForComparison(raw: string): string {
  const trimmed = raw.trim();
  try {
    const parsed = new URL(trimmed);
    return `${parsed.hostname.toLowerCase()}${parsed.pathname.replace(/\/+$/, "")}`;
  } catch {
    return trimmed.replace(/\/+$/, "").toLowerCase();
  }
}

function collectDisallowedMediaUrls(
  metadata?: Record<string, unknown>,
): Set<string> {
  const set = new Set<string>();
  if (!metadata) return set;
  const keys = [
    "authorAvatar",
    "author_avatar",
    "avatar",
    "avatarUrl",
    "avatar_url",
    "userAvatar",
    "user_avatar",
    "profileImage",
    "profile_image",
    "profileImageUrl",
    "profile_image_url",
    "favicon",
    "siteIcon",
    "site_icon",
    "siteLogo",
    "site_logo",
    "icon",
    "iconUrl",
    "icon_url",
    "logo",
    "logoUrl",
    "logo_url",
  ];
  for (const key of keys) {
    const val = metadata[key];
    if (typeof val === "string" && val.trim()) {
      set.add(normalizeUrlForComparison(val));
    }
  }
  if (isRecordLike(metadata.author)) {
    for (const key of ["avatar", "avatarUrl", "avatar_url", "icon", "image"]) {
      const val = metadata.author[key];
      if (typeof val === "string" && val.trim()) {
        set.add(normalizeUrlForComparison(val));
      }
    }
  }
  return set;
}

export function isAvatarOrIconUrl(
  rawUrl: string,
  metadata?: Record<string, unknown>,
): boolean {
  const trimmed = rawUrl.trim();
  if (!trimmed) return true;
  const disallowed = collectDisallowedMediaUrls(metadata);
  if (disallowed.has(normalizeUrlForComparison(trimmed))) return true;
  if (trimmed.startsWith("data:image/")) return false;

  let hostname = "";
  let pathname = trimmed;
  try {
    const parsed = new URL(trimmed, "https://lateron.local");
    hostname = parsed.hostname.toLowerCase();
    pathname = parsed.pathname;
  } catch {
    return true;
  }

  if (AVATAR_HOST_PATTERNS.some((pattern) => pattern.test(hostname))) {
    return true;
  }
  if (AVATAR_PATH_PATTERNS.some((pattern) => pattern.test(pathname))) {
    return true;
  }
  if (ZHIHU_AVATAR_RE.test(`${hostname}${pathname}`)) {
    return true;
  }
  const filename = pathname.split("/").pop() ?? "";
  if (
    filename &&
    AVATAR_FILENAME_PATTERNS.some((pattern) => pattern.test(filename))
  ) {
    return true;
  }
  return false;
}

function pickValidMediaUrl(
  candidate: unknown,
  metadata?: Record<string, unknown>,
): string | undefined {
  if (!isSafeImageUrl(candidate)) return undefined;
  const trimmed = candidate.trim();
  if (isAvatarOrIconUrl(trimmed, metadata)) return undefined;
  return trimmed;
}

function extractUrlFromMediaItem(
  item: unknown,
  preferVideoPoster: boolean,
): { url?: unknown; isVideo: boolean } {
  if (typeof item === "string") {
    return { url: item, isVideo: false };
  }
  if (!isRecordLike(item)) return { isVideo: false };
  const type = String(item.type ?? item.kind ?? item.mediaType ?? "").toLowerCase();
  const isVideo =
    type.includes("video") ||
    Boolean(item.poster || item.videoPoster || item.video_poster);
  if (preferVideoPoster || isVideo) {
    return {
      url:
        item.poster ??
        item.videoPoster ??
        item.video_poster ??
        item.cover ??
        item.coverUrl ??
        item.cover_url ??
        item.thumbnail ??
        item.thumbnailUrl ??
        item.thumbnail_url ??
        item.previewUrl,
      isVideo: true,
    };
  }
  return {
    url:
      item.url ??
      item.src ??
      item.image ??
      item.cover ??
      item.coverUrl ??
      item.thumbnail,
    isVideo: false,
  };
}

function extractFirstMarkdownImage(
  markdown: string,
  metadata?: Record<string, unknown>,
): string | undefined {
  if (!markdown) return undefined;
  const imageRe = /!\[([^\]]*)\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g;
  let match: RegExpExecArray | null;
  while ((match = imageRe.exec(markdown))) {
    const alt = (match[1] ?? "").trim().toLowerCase();
    const url = (match[2] ?? "").trim().replace(/^<|>$/g, "");
    if (/(?:^|\b)(?:avatar|头像|icon|favicon|logo)(?:\b|$)/i.test(alt)) {
      continue;
    }
    const valid = pickValidMediaUrl(url, metadata);
    if (valid) return valid;
  }
  return undefined;
}

export function resolveCardMedia(article: LibraryArticle): CardMedia | null {
  const entry = article.entry;
  const metadata = isRecordLike(article.metadata) ? article.metadata : {};
  const entryKind = String(
    entry.kind ?? metadata.kind ?? metadata.mediaType ?? "",
  ).toLowerCase();
  const isVideoEntry = entryKind === "video" || entryKind.includes("video");

  // 1. Explicit video poster / video cover from metadata
  for (const key of [
    "videoPoster",
    "video_poster",
    "videoCover",
    "video_cover",
    "poster",
  ]) {
    const url = pickValidMediaUrl(metadata[key], metadata);
    if (url) return { url, kind: "video" };
  }
  if (isRecordLike(metadata.video)) {
    const extracted = extractUrlFromMediaItem(metadata.video, true);
    const url = pickValidMediaUrl(extracted.url, metadata);
    if (url) return { url, kind: "video" };
  }
  if (Array.isArray(metadata.videos)) {
    for (const item of metadata.videos) {
      const extracted = extractUrlFromMediaItem(item, true);
      const url = pickValidMediaUrl(extracted.url, metadata);
      if (url) return { url, kind: "video" };
    }
  }

  // 2. Structured media arrays from metadata (video poster or image)
  if (Array.isArray(metadata.media)) {
    for (const item of metadata.media) {
      const extracted = extractUrlFromMediaItem(item, false);
      const url = pickValidMediaUrl(extracted.url, metadata);
      if (url) return { url, kind: extracted.isVideo ? "video" : "image" };
    }
  }

  // 3. Explicit video entry with valid non-avatar cover_url
  if (isVideoEntry) {
    const url =
      pickValidMediaUrl(entry.cover_url, metadata) ??
      pickValidMediaUrl(
        metadata.thumbnail ?? metadata.thumbnailUrl ?? metadata.thumbnail_url,
        metadata,
      );
    if (url) return { url, kind: "video" };
  }

  // 4. Explicit image arrays / fields from metadata
  for (const listKey of ["images", "photos", "mediaImages", "media_images"]) {
    const list = metadata[listKey];
    if (Array.isArray(list)) {
      for (const item of list) {
        const extracted = extractUrlFromMediaItem(item, false);
        const url = pickValidMediaUrl(extracted.url, metadata);
        if (url) return { url, kind: extracted.isVideo ? "video" : "image" };
      }
    }
  }

  // 5. Entry cover_url (strictly excluding avatars & site icons)
  const entryCover = pickValidMediaUrl(entry.cover_url, metadata);
  if (entryCover) {
    return { url: entryCover, kind: isVideoEntry ? "video" : "image" };
  }

  // 6. Metadata image cover fallback
  for (const key of ["coverImage", "cover_image", "ogImage", "og_image", "image"]) {
    const url = pickValidMediaUrl(metadata[key], metadata);
    if (url) return { url, kind: "image" };
  }

  // 7. First non-avatar content image embedded in Markdown body
  const markdownImage = extractFirstMarkdownImage(article.markdown, metadata);
  if (markdownImage) {
    return { url: markdownImage, kind: "image" };
  }

  return null;
}

export function resolveArticleSite(article: LibraryArticle): ArticleSiteInfo {
  const hostname = articleHostname(article.entry.canonical_url);
  const metadata = isRecordLike(article.metadata) ? article.metadata : {};

  const explicitName = rowString(
    metadata,
    "siteName",
    "site_name",
    "platformName",
    "platform_name",
    "sourceName",
    "source_name",
  );
  const knownSite = hostname
    ? KNOWN_SITES.find((site) => site.match(hostname.toLowerCase()))?.name
    : undefined;
  const name = explicitName || knownSite || hostname || "Lateron";

  let iconUrl: string | undefined;
  for (const key of [
    "siteIcon",
    "site_icon",
    "favicon",
    "siteLogo",
    "site_logo",
  ]) {
    const candidate = metadata[key];
    if (isSafeImageUrl(candidate)) {
      iconUrl = candidate.trim();
      break;
    }
  }
  if (!iconUrl && article.entry.canonical_url) {
    try {
      const parsed = new URL(article.entry.canonical_url);
      if (parsed.protocol === "https:" || parsed.protocol === "http:") {
        iconUrl = `${parsed.origin}/favicon.ico`;
      }
    } catch {
      // Fallback to monogram icon when URL cannot be parsed.
    }
  }

  const firstChar = Array.from(name.trim())[0] ?? "L";
  return {
    name,
    hostname,
    iconUrl,
    monogram: firstChar.toUpperCase(),
    tone: domainToneIndex(hostname || name),
  };
}

const SENTENCE_END_RE = /[。！？!?；;\n]/;

function collapseWhitespace(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

function normalizeTextForComparison(text: string): string {
  return text
    .toLowerCase()
    .replace(/[\s\p{P}\p{S}]+/gu, "")
    .trim();
}

function trimTextEnd(text: string, maxLength: number): string {
  const clean = text.trimEnd();
  if (clean.length <= maxLength) return clean;
  const sliced = clean.slice(0, maxLength);
  // Avoid cutting an ASCII word in half when a recent space is available.
  const lastSpace = sliced.lastIndexOf(" ");
  const cut =
    /[A-Za-z0-9]/.test(clean[maxLength] ?? "") &&
    lastSpace >= Math.floor(maxLength * 0.6)
      ? sliced.slice(0, lastSpace)
      : sliced;
  return `${cut.trimEnd()}…`;
}

function trimTextStart(text: string, maxLength: number): string {
  const clean = text.trimStart();
  if (clean.length <= maxLength) return clean;
  const startIndex = clean.length - maxLength;
  let sliced = clean.slice(startIndex);
  if (/[A-Za-z0-9]/.test(clean[startIndex - 1] ?? "")) {
    const firstSpace = sliced.indexOf(" ");
    if (firstSpace > 0 && firstSpace <= Math.floor(maxLength * 0.4)) {
      sliced = sliced.slice(firstSpace + 1);
    }
  }
  return `…${sliced.trimStart()}`;
}

function extractBeforeWindow(rawBefore: string, maxBefore: number): string {
  if (!rawBefore) return "";
  const hasTrailingSpace = /\s$/.test(rawBefore);
  const normalized = rawBefore.replace(/\s+/g, " ").trimStart();
  if (!normalized) return "";

  // Prefer starting at the beginning of the current sentence if it fits.
  let sentenceStart = 0;
  for (let i = normalized.length - 1; i >= 0; i -= 1) {
    if (SENTENCE_END_RE.test(normalized[i]!)) {
      sentenceStart = i + 1;
      break;
    }
  }
  const currentSentencePrefix = normalized.slice(sentenceStart).trimStart();
  let result: string;
  if (currentSentencePrefix.length <= maxBefore) {
    result = currentSentencePrefix;
  } else {
    result = trimTextStart(currentSentencePrefix, maxBefore);
  }
  if (!result) return "";
  if (hasTrailingSpace && !result.endsWith(" ")) {
    return `${result} `;
  }
  return result;
}

function extractAfterWindow(rawAfter: string, maxAfter: number): string {
  if (!rawAfter) return "";
  const hasLeadingSpace = /^\s/.test(rawAfter);
  const normalized = rawAfter.replace(/\s+/g, " ").trimEnd();
  if (!normalized) return "";

  const trimmedLeft = normalized.trimStart();
  if (!trimmedLeft) return "";

  let sentenceEnd = -1;
  for (let i = 0; i < trimmedLeft.length; i += 1) {
    if (SENTENCE_END_RE.test(trimmedLeft[i]!)) {
      sentenceEnd = i + 1;
      break;
    }
  }

  let result: string;
  if (sentenceEnd > 0 && sentenceEnd <= maxAfter) {
    result = trimmedLeft.slice(0, sentenceEnd);
  } else if (trimmedLeft.length <= maxAfter) {
    result = trimmedLeft;
  } else {
    result = trimTextEnd(trimmedLeft, maxAfter);
  }

  if (!result) return "";
  if (hasLeadingSpace && !result.startsWith(" ")) {
    return ` ${result}`;
  }
  return result;
}

function findValidAnchor(mark: Mark): Anchor | null {
  for (const anchor of mark.anchors) {
    if (
      anchor &&
      typeof anchor.text === "string" &&
      anchor.start >= 0 &&
      anchor.end > anchor.start &&
      anchor.end <= anchor.text.length &&
      anchor.text.slice(anchor.start, anchor.end).trim().length > 0
    ) {
      return anchor;
    }
  }
  return null;
}

function selectFeaturedMark(marks: Mark[]): Mark | null {
  if (!marks.length) return null;
  const usable = marks.filter(
    (mark) => Boolean(findValidAnchor(mark)) || collapseWhitespace(mark.quote).length > 0,
  );
  if (!usable.length) return null;

  const withNote = usable.filter(
    (mark) => typeof mark.note === "string" && collapseWhitespace(mark.note).length > 0,
  );
  const pool = withNote.length > 0 ? withNote : usable;

  let latest = pool[0]!;
  for (let i = 1; i < pool.length; i += 1) {
    const candidate = pool[i]!;
    const candidateTime = Number.isFinite(candidate.created_at)
      ? candidate.created_at
      : -Infinity;
    const latestTime = Number.isFinite(latest.created_at)
      ? latest.created_at
      : -Infinity;
    if (candidateTime >= latestTime) {
      latest = candidate;
    }
  }
  return latest;
}

function buildHighlightPreview(
  mark: Mark,
  maxLength: number,
): Extract<CardPreviewContent, { kind: "highlight" }> | null {
  const note = mark.note ? collapseWhitespace(mark.note) || undefined : undefined;
  const hasHighlight = mark.has_highlight === true || mark.has_highlight === 1;
  const anchor = findValidAnchor(mark);

  if (anchor) {
    const rawBefore = anchor.text.slice(0, anchor.start);
    const rawHighlight = anchor.text.slice(anchor.start, anchor.end);
    const rawAfter = anchor.text.slice(anchor.end);

    const cleanHighlight = collapseWhitespace(rawHighlight);
    if (cleanHighlight) {
      const maxHighlight = Math.max(96, maxLength);
      const highlight =
        cleanHighlight.length > maxHighlight
          ? trimTextEnd(cleanHighlight, maxHighlight)
          : cleanHighlight;
      const maxBefore = Math.min(28, Math.max(14, Math.floor(maxLength * 0.2)));
      const before = extractBeforeWindow(rawBefore, maxBefore);
      const remaining = Math.max(18, maxLength - before.length - highlight.length);
      const after =
        highlight.endsWith("…") ? "" : extractAfterWindow(rawAfter, remaining);

      return {
        kind: "highlight",
        before,
        highlight,
        after,
        color: mark.color,
        style: mark.style,
        hasHighlight,
        note,
      };
    }
  }

  const fallbackQuote = collapseWhitespace(mark.quote);
  if (!fallbackQuote) return null;
  return {
    kind: "highlight",
    before: "",
    highlight: trimTextEnd(fallbackQuote, maxLength),
    after: "",
    color: mark.color,
    style: mark.style,
    hasHighlight,
    note,
  };
}

function deduplicateAgainstTitle(paragraph: string, title: string): string {
  const cleanParagraph = collapseWhitespace(paragraph);
  if (!cleanParagraph) return "";
  const cleanTitle = collapseWhitespace(title);
  if (!cleanTitle) return cleanParagraph;

  const normParagraph = normalizeTextForComparison(cleanParagraph);
  const normTitle = normalizeTextForComparison(cleanTitle);
  if (!normTitle) return cleanParagraph;
  if (normParagraph === normTitle) return "";

  if (cleanParagraph.toLowerCase().startsWith(cleanTitle.toLowerCase())) {
    const remainder = cleanParagraph
      .slice(cleanTitle.length)
      .replace(/^[\s:：—\-–·|。.,，!?！？]+/, "")
      .trim();
    if (remainder) return remainder;
    return "";
  }
  return cleanParagraph;
}
function cleanMarkdownForPreview(markdown: string): string {
  return collapseWhitespace(
    markdown
      .replace(/```[\s\S]*?```/g, " ")
      .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
      .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
      .replace(/^\s{0,3}(?:>+\s*|#{1,6}\s+|[-*+]\s+|\d+\.\s+)/gm, "")
      .replace(/(\*\*|__|~~)(.*?)\1/g, "$2")
      .replace(/(`+)([^`]+)\1/g, "$2")
      .replace(/(^|[^\\*])\*([^*]+)\*/g, "$1$2")
      .replace(/(^|[^\\_])_([^_]+)_/g, "$1$2"),
  );
}


function extractFirstParagraph(article: LibraryArticle, maxLength: number): string {
  const title = article.entry.title;
  if (article.markdown) {
    const withoutCodeBlocks = article.markdown.replace(/```[\s\S]*?```/g, "\n\n");
    const blocks = withoutCodeBlocks.split(/\r?\n\s*\r?\n/);
    let fallbackCandidate = "";

    for (const rawBlock of blocks) {
      const trimmed = rawBlock.trim();
      if (!trimmed) continue;
      if (/^#{1,6}\s+/.test(trimmed)) continue;
      if (/^(?:[-*_]\s*){3,}$/.test(trimmed)) continue;
      if (/^!\[[^\]]*\]\([^)]*\)$/.test(trimmed)) continue;

      const withoutHeadingLines = trimmed.replace(/^#{1,6}\s+.*$/gm, " ");
      const cleaned = cleanMarkdownForPreview(withoutHeadingLines);
      if (!cleaned) continue;
      if (/^https?:\/\/\S+$/i.test(cleaned)) continue;

      const deduped = deduplicateAgainstTitle(cleaned, title);
      if (!deduped) continue;

      if (!fallbackCandidate) fallbackCandidate = deduped;
      // Skip very short metadata/byline lines when a richer paragraph follows.
      if (deduped.length < 14 && !SENTENCE_END_RE.test(deduped)) {
        continue;
      }
      return trimTextEnd(deduped, maxLength);
    }

    if (fallbackCandidate) {
      return trimTextEnd(fallbackCandidate, maxLength);
    }
  }

  const summary = deduplicateAgainstTitle(article.entry.summary, title);
  if (summary) return trimTextEnd(summary, maxLength);
  return "";
}

export function resolveCardPreview(
  article: LibraryArticle,
  maxLength = 150,
): CardPreviewContent | null {
  const featuredMark = selectFeaturedMark(article.marks);
  if (featuredMark) {
    const highlightPreview = buildHighlightPreview(featuredMark, maxLength);
    if (highlightPreview) return highlightPreview;
  }

  const articleNote = article.note?.body
    ? cleanMarkdownForPreview(article.note.body)
    : "";
  if (articleNote) {
    return {
      kind: "note",
      text: trimTextEnd(articleNote, maxLength),
    };
  }

  const firstParagraph = extractFirstParagraph(article, maxLength);
  if (firstParagraph) {
    return {
      kind: "excerpt",
      text: firstParagraph,
    };
  }

  return null;
}

export function buildLibraryIndex(snapshot?: LibrarySnapshot): LibraryIndex {
  const articles = snapshot?.articles ?? [];
  const existingEntryIds = new Set(articles.map((article) => article.entry.id));

  const counts: LibraryCounts = {
    all: articles.length,
    unread: 0,
    starred: 0,
    archived: 0,
  };
  for (const article of articles) {
    const entry = article.entry;
    if (!entry.is_read && !entry.is_archived) counts.unread += 1;
    if (entry.is_starred) counts.starred += 1;
    if (entry.is_archived) counts.archived += 1;
  }

  // Normalize folders
  const rawFolderMap = new Map<string, NormalizedFolder>();
  for (const [idx, row] of (snapshot?.folders ?? []).entries()) {
    if (isRowDeleted(row)) continue;
    const id = rowString(row, "id", "folder_id");
    const name = rowString(row, "name", "title");
    if (!id || !name) continue;
    const parentId = rowString(row, "parent_id", "parentId") || undefined;
    rawFolderMap.set(id, {
      id,
      name,
      parentId: parentId && parentId !== id ? parentId : undefined,
      color: sanitizeColor(rowString(row, "color")),
      depth: 0,
      count: 0,
      order: rowNumber(row, idx, "sort_order", "position", "order"),
    });
  }

  // Normalize tags
  const rawTagMap = new Map<string, NormalizedTag>();
  for (const [idx, row] of (snapshot?.tags ?? []).entries()) {
    if (isRowDeleted(row)) continue;
    const id = rowString(row, "id", "tag_id");
    const name = rowString(row, "name", "title");
    if (!id || !name) continue;
    rawTagMap.set(id, {
      id,
      name,
      color: sanitizeColor(rowString(row, "color")),
      count: 0,
      order: rowNumber(row, idx, "sort_order", "position", "order"),
    });
  }

  // Build entry <-> folder mapping (deduplicated)
  const folderEntrySets = new Map<string, Set<string>>();
  const articleFolderIds = new Map<string, Set<string>>();
  for (const row of snapshot?.entry_folders ?? []) {
    if (isRowDeleted(row)) continue;
    const entryId = rowString(row, "entry_id", "entryId");
    const folderId = rowString(row, "folder_id", "folderId");
    if (!entryId || !folderId) continue;
    if (!existingEntryIds.has(entryId) || !rawFolderMap.has(folderId)) continue;
    let entrySet = folderEntrySets.get(folderId);
    if (!entrySet) {
      entrySet = new Set();
      folderEntrySets.set(folderId, entrySet);
    }
    entrySet.add(entryId);

    let fIds = articleFolderIds.get(entryId);
    if (!fIds) {
      fIds = new Set();
      articleFolderIds.set(entryId, fIds);
    }
    fIds.add(folderId);
  }
  for (const [folderId, folder] of rawFolderMap) {
    folder.count = folderEntrySets.get(folderId)?.size ?? 0;
  }

  // Build entry <-> tag mapping (deduplicated)
  const tagEntrySets = new Map<string, Set<string>>();
  const articleTagIds = new Map<string, Set<string>>();
  for (const row of snapshot?.entry_tags ?? []) {
    if (isRowDeleted(row)) continue;
    const entryId = rowString(row, "entry_id", "entryId");
    const tagId = rowString(row, "tag_id", "tagId");
    if (!entryId || !tagId) continue;
    if (!existingEntryIds.has(entryId) || !rawTagMap.has(tagId)) continue;
    let entrySet = tagEntrySets.get(tagId);
    if (!entrySet) {
      entrySet = new Set();
      tagEntrySets.set(tagId, entrySet);
    }
    entrySet.add(entryId);

    let tIds = articleTagIds.get(entryId);
    if (!tIds) {
      tIds = new Set();
      articleTagIds.set(entryId, tIds);
    }
    tIds.add(tagId);
  }
  for (const [tagId, tag] of rawTagMap) {
    tag.count = tagEntrySets.get(tagId)?.size ?? 0;
  }

  // Tree-sort folders safely (handles missing parents & prevents cycles)
  const childrenByParent = new Map<string, NormalizedFolder[]>();
  const roots: NormalizedFolder[] = [];
  for (const folder of rawFolderMap.values()) {
    if (folder.parentId && rawFolderMap.has(folder.parentId)) {
      const siblings = childrenByParent.get(folder.parentId) ?? [];
      siblings.push(folder);
      childrenByParent.set(folder.parentId, siblings);
    } else {
      roots.push(folder);
    }
  }
  const sortFolders = (list: NormalizedFolder[]) =>
    list.sort((a, b) => a.order - b.order || a.name.localeCompare(b.name));
  sortFolders(roots);
  for (const list of childrenByParent.values()) sortFolders(list);

  const folders: NormalizedFolder[] = [];
  const visited = new Set<string>();
  const visit = (item: NormalizedFolder, depth: number) => {
    if (visited.has(item.id)) return;
    visited.add(item.id);
    item.depth = Math.min(depth, 3);
    folders.push(item);
    for (const child of childrenByParent.get(item.id) ?? []) {
      visit(child, depth + 1);
    }
  };
  for (const root of roots) visit(root, 0);
  // Any cyclic leftover folders still appear cleanly at root depth
  for (const folder of sortFolders([...rawFolderMap.values()])) {
    if (!visited.has(folder.id)) visit(folder, 0);
  }

  const tags = [...rawTagMap.values()].sort(
    (a, b) =>
      b.count - a.count || a.order - b.order || a.name.localeCompare(b.name),
  );

  const articleFolders = new Map<string, NormalizedFolder[]>();
  for (const [entryId, ids] of articleFolderIds) {
    articleFolders.set(
      entryId,
      [...ids]
        .map((id) => rawFolderMap.get(id))
        .filter((item): item is NormalizedFolder => Boolean(item)),
    );
  }

  const articleTags = new Map<string, NormalizedTag[]>();
  for (const [entryId, ids] of articleTagIds) {
    articleTags.set(
      entryId,
      [...ids]
        .map((id) => rawTagMap.get(id))
        .filter((item): item is NormalizedTag => Boolean(item)),
    );
  }

  return {
    folders,
    tags,
    folderById: rawFolderMap,
    tagById: rawTagMap,
    articleFolders,
    articleTags,
    counts,
  };
}

export function filterArticles(
  articles: LibraryArticle[],
  index: LibraryIndex,
  options: {
    filter: LibraryFilter;
    folder?: string;
    tag?: string;
    search: string;
    sort: LibrarySort;
  },
): LibraryArticle[] {
  const { filter, folder, tag, search, sort } = options;
  const text = search.trim().toLowerCase();

  const filtered = articles.filter((article) => {
    const entry = article.entry;
    if (filter === "unread" && (entry.is_read || entry.is_archived))
      return false;
    if (filter === "starred" && !entry.is_starred) return false;
    if (filter === "archived" && !entry.is_archived) return false;

    const foldersForArticle = index.articleFolders.get(entry.id) ?? [];
    const tagsForArticle = index.articleTags.get(entry.id) ?? [];
    if (folder && !foldersForArticle.some((item) => item.id === folder))
      return false;
    if (tag && !tagsForArticle.some((item) => item.id === tag)) return false;

    if (!text) return true;
    const haystack = [
      entry.title,
      entry.author,
      entry.summary,
      articleHostname(entry.canonical_url),
      article.markdown,
      article.note?.body ?? "",
      ...article.marks.map((mark) => `${mark.quote} ${mark.note ?? ""}`),
      ...foldersForArticle.map((item) => item.name),
      ...tagsForArticle.map((item) => item.name),
    ]
      .join(" ")
      .toLowerCase();
    return haystack.includes(text);
  });

  return filtered.sort((a, b) =>
    sort === "title"
      ? a.entry.title.localeCompare(b.entry.title)
      : sort === "oldest"
        ? a.entry.saved_at - b.entry.saved_at
        : b.entry.saved_at - a.entry.saved_at,
  );
}

export function descendantFolderIds(
  folders: NormalizedFolder[],
  rootId: string,
): Set<string> {
  const result = new Set<string>([rootId]);
  let expanded = true;
  while (expanded) {
    expanded = false;
    for (const folder of folders) {
      if (
        folder.parentId &&
        result.has(folder.parentId) &&
        !result.has(folder.id)
      ) {
        result.add(folder.id);
        expanded = true;
      }
    }
  }
  return result;
}

export function estimateCardWeight(article: LibraryArticle): number {
  const entry = article.entry;
  const hasMedia = Boolean(resolveCardMedia(article));
  let weight = 1;
  if (hasMedia) {
    weight += 1.45;
  } else {
    const preview = resolveCardPreview(article, 140);
    if (preview) {
      const textLen =
        preview.kind === "highlight"
          ? preview.before.length +
            preview.highlight.length +
            preview.after.length
          : preview.text.length;
      weight += Math.min(0.95, (textLen / 90) * 0.5);
      if (preview.kind === "highlight" && preview.note) {
        weight += 0.22;
      }
    }
  }
  if (entry.title) weight += Math.min(0.7, (entry.title.length / 42) * 0.35);
  if (article.marks.length > 0) weight += 0.15;
  return weight;
}

export function distributeMasonryColumns<T>(
  items: T[],
  columnCount: number,
  estimateWeight: (item: T) => number = () => 1,
): T[][] {
  const safeCols = Math.max(1, Math.floor(columnCount));
  if (safeCols === 1) return [items];
  const columns: T[][] = Array.from({ length: safeCols }, () => []);
  const heights = Array.from({ length: safeCols }, () => 0);
  for (const item of items) {
    let shortest = 0;
    for (let i = 1; i < safeCols; i += 1) {
      if (heights[i]! < heights[shortest]!) {
        shortest = i;
      }
    }
    columns[shortest]!.push(item);
    heights[shortest]! += Math.max(0.1, estimateWeight(item));
  }
  return columns;
}

export function computeMasonryColumnCount(
  containerWidth: number,
  minColumnWidth = 285,
  gap = 20,
  maxColumns = 6,
): number {
  if (!Number.isFinite(containerWidth) || containerWidth <= 0) return 2;
  const computed = Math.floor((containerWidth + gap) / (minColumnWidth + gap));
  return Math.max(2, Math.min(maxColumns, computed));
}
