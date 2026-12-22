import DOMPurify from "dompurify";
import { marked, type Token } from "marked";
import {
  Archive,
  ArrowLeft,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  ExternalLink,
  FileText,
  Folder,
  FolderInput,
  Hash,
  Highlighter,
  Info,
  Link2,
  List,
  MessageSquareText,
  Minus,
  Monitor,
  Moon,
  MoreHorizontal,
  NotebookPen,
  PanelRight,
  Plus,
  RotateCcw,
  Share2,
  Sparkles,
  Star,
  Sun,
  Tag,
  Trash2,
  Type,
  X,
} from "lucide-react";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type RefObject,
} from "react";
import { errorMessage } from "../../lib/api";
import {
  setThemePreference,
  useThemePreference,
  type ThemePreference,
} from "../../lib/theme";
import { getSessionToken } from "../auth/session";
import {
  normalizeTextWithBoundaries,
  normalizedOffsetAtRawBoundary,
} from "./anchors";
import {
  removeHighlight,
  saveArticleNote,
  saveHighlight,
  saveReadingPosition,
  saveThought,
  setEntryFlag,
  setEntryFolder,
  setEntryTag,
  type Anchor,
  type LibraryArticle,
  type Mark,
  type MarkColor,
  type MarkStyle,
} from "./api";
import {
  articleHostname,
  estimateReadingMinutes,
  estimateWordCount,
  type NormalizedFolder,
  type NormalizedTag,
} from "./model";
import * as m from "../../paraglide/messages.js";
import {
  appearanceCssVars,
  DEFAULT_APPEARANCE,
  isDefaultReaderAppearance,
  MAX_FONT_SIZE,
  MIN_FONT_SIZE,
  readStoredAppearance,
  writeStoredAppearance,
  type ReaderAppearance,
} from "./preferences";
import {
  buildWavyPath,
  collectRangeLineRects,
  type HighlightLineRect,
} from "./highlightGeometry";
import { anchorsMatch, findMarkAtPoint } from "./selection";
import { ReaderAiWorkspace } from "./ReaderAiWorkspace";
import { useReaderSelection, type SelectionSource } from "./useReaderSelection";
type ReaderToolbarMenu = "folder" | "tags" | "appearance" | "more" | null;

const MARK_COLORS: readonly MarkColor[] = [
  "pink",
  "purple",
  "blue",
  "green",
  "yellow",
];
const MARK_STYLES: readonly MarkStyle[] = ["background", "underline", "wavy"];
const MARK_COLOR_SWATCH: Record<MarkColor, string> = {
  pink: "#e85d7c",
  purple: "#8f62e8",
  blue: "#3d8bfd",
  green: "#2ea85d",
  yellow: "#d9921a",
};
const HIGHLIGHT_COLOR_STORAGE_KEY = "lateron.reader.highlightColor";
const HIGHLIGHT_STYLE_STORAGE_KEY = "lateron.reader.highlightStyle";

function readStoredHighlightColor(): MarkColor {
  if (typeof window === "undefined") return "purple";
  try {
    const raw = window.localStorage.getItem(HIGHLIGHT_COLOR_STORAGE_KEY);
    if (raw && (MARK_COLORS as readonly string[]).includes(raw)) {
      return raw as MarkColor;
    }
  } catch {
    // Ignore storage read failures.
  }
  return "purple";
}

function readStoredHighlightStyle(): MarkStyle {
  if (typeof window === "undefined") return "background";
  try {
    const raw = window.localStorage.getItem(HIGHLIGHT_STYLE_STORAGE_KEY);
    if (raw && (MARK_STYLES as readonly string[]).includes(raw)) {
      return raw as MarkStyle;
    }
  } catch {
    // Ignore storage read failures.
  }
  return "background";
}

function writeStoredHighlightPref(color: MarkColor, style: MarkStyle) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(HIGHLIGHT_COLOR_STORAGE_KEY, color);
    window.localStorage.setItem(HIGHLIGHT_STYLE_STORAGE_KEY, style);
  } catch {
    // Ignore storage write failures.
  }
}

async function writeClipboardText(text: string): Promise<boolean> {
  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to execCommand fallback (e.g., mobile LAN HTTP context).
    }
  }
  if (typeof document === "undefined") return false;
  const textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.setAttribute("readonly", "");
  textarea.style.position = "fixed";
  textarea.style.top = "-9999px";
  textarea.style.left = "-9999px";
  textarea.style.opacity = "0";
  document.body.appendChild(textarea);
  textarea.select();
  textarea.setSelectionRange(0, text.length);
  let copied = false;
  try {
    copied = document.execCommand("copy");
  } catch {
    copied = false;
  }
  document.body.removeChild(textarea);
  return copied;
}

function selectionAnchorKey(anchors: readonly Anchor[]): string {
  return anchors
    .map((anchor) => `${anchor.block}:${anchor.start}-${anchor.end}`)
    .join(",");
}
function formatDateValue(raw: unknown): string | undefined {
  if (typeof raw === "number" && Number.isFinite(raw) && raw > 0) {
    const ms = raw > 1e12 ? raw : raw * 1000;
    const date = new Date(ms);
    if (!Number.isNaN(date.getTime())) return date.toLocaleDateString();
  }
  if (typeof raw === "string" && raw.trim()) {
    const trimmed = raw.trim();
    const parsed = new Date(trimmed);
    if (!Number.isNaN(parsed.getTime())) return parsed.toLocaleDateString();
    return trimmed;
  }
  return undefined;
}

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

function tokenBlocks(markdown: string) {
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

function normalizedText(element: Element) {
  return normalizeTextWithBoundaries(element.textContent ?? "").text;
}

function boundaryText(root: Element, container: Node, offset: number) {
  const range = document.createRange();
  range.setStart(root, 0);
  range.setEnd(container, offset);
  return range.toString();
}

export function selectedAnchors(
  root: HTMLElement,
  range: Range,
): Anchor[] | undefined {
  const blocks = [...root.querySelectorAll<HTMLElement>("[data-reader-block]")];
  const anchors: Anchor[] = [];
  for (const [index, block] of blocks.entries()) {
    if (!range.intersectsNode(block)) continue;
    const blockRange = document.createRange();
    blockRange.selectNodeContents(block);
    const intersection = document.createRange();
    intersection.selectNodeContents(block);
    if (range.compareBoundaryPoints(Range.START_TO_START, blockRange) <= 0)
      intersection.setStart(block, 0);
    else intersection.setStart(range.startContainer, range.startOffset);
    if (range.compareBoundaryPoints(Range.END_TO_END, blockRange) >= 0)
      intersection.setEnd(block, block.childNodes.length);
    else intersection.setEnd(range.endContainer, range.endOffset);
    const normalized = normalizeTextWithBoundaries(block.textContent ?? "");
    const startRaw = boundaryText(
      block,
      intersection.startContainer,
      intersection.startOffset,
    ).length;
    const endRaw = boundaryText(
      block,
      intersection.endContainer,
      intersection.endOffset,
    ).length;
    const start = normalizedOffsetAtRawBoundary(
      normalized.boundaries,
      startRaw,
    );
    const end = normalizedOffsetAtRawBoundary(normalized.boundaries, endRaw);
    const text = normalized.text;
    if (end > start) anchors.push({ block: index, text, start, end });
  }
  return anchors.length ? anchors : undefined;
}

export function rangeForAnchor(block: Element | undefined, anchor: Anchor) {
  if (
    !block ||
    !Number.isInteger(anchor.start) ||
    !Number.isInteger(anchor.end)
  )
    return undefined;
  const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
  const nodes: Text[] = [];
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    nodes.push(node as Text);
  }
  const full = normalizedText(block);
  const target = anchor.text.replace(/\s+/g, " ");
  const start = Math.max(0, Math.min(full.length, anchor.start));
  const end = Math.max(start, Math.min(full.length, anchor.end));
  if (!target || target !== full || end <= start) return undefined;
  let raw = "";
  for (const node of nodes) {
    for (let index = 0; index < node.data.length; index += 1) {
      raw += node.data[index];
    }
  }
  const normalized = raw.replace(/\s+/g, " ");
  if (normalized.length < end) return undefined;
  const toRaw = (position: number) => {
    let normalizedIndex = 0;
    let inWhitespace = false;
    for (let index = 0; index < raw.length; index += 1) {
      const whitespace = /\s/.test(raw[index]!);
      if (whitespace && inWhitespace) continue;
      if (normalizedIndex === position) return index;
      normalizedIndex += 1;
      inWhitespace = whitespace;
    }
    return raw.length;
  };
  const fromRaw = toRaw(start);
  const toRawEnd = toRaw(end);
  let fromNode: Text | undefined;
  let toNode: Text | undefined;
  let fromOffset = 0;
  let toOffset = 0;
  let cursor = 0;
  for (const node of nodes) {
    const next = cursor + node.data.length;
    if (!fromNode && fromRaw <= next) {
      fromNode = node;
      fromOffset = Math.max(0, fromRaw - cursor);
    }
    if (!toNode && toRawEnd <= next) {
      toNode = node;
      toOffset = Math.max(0, toRawEnd - cursor);
    }
    cursor = next;
  }
  if (!fromNode || !toNode) return undefined;
  const range = document.createRange();
  range.setStart(fromNode, fromOffset);
  range.setEnd(toNode, toOffset);
  return range;
}

interface HighlightOverlayItem {
  id: string;
  hasHighlight: boolean;
  color: MarkColor;
  style: MarkStyle;
  hasThought: boolean;
  lines: HighlightLineRect[];
}

function useHighlightOverlays(
  containerRef: RefObject<HTMLElement | null>,
  marks: Mark[],
  markdown: string,
  layoutKey: string,
): HighlightOverlayItem[] {
  const [overlays, setOverlays] = useState<HighlightOverlayItem[]>([]);

  useLayoutEffect(() => {
    const container = containerRef.current;
    if (!container) {
      setOverlays([]);
      return;
    }

    let disposed = false;
    let rafId: number | null = null;

    const measureNow = () => {
      if (disposed) return;
      const blocks = [
        ...container.querySelectorAll<HTMLElement>("[data-reader-block]"),
      ];
      const next: HighlightOverlayItem[] = [];

      for (const mark of marks) {
        const style: MarkStyle = (MARK_STYLES as readonly string[]).includes(
          mark.style,
        )
          ? mark.style
          : "background";
        const hasHighlight = Boolean(mark.has_highlight);
        const hasThought = Boolean(
          mark.note?.trim() && (!hasHighlight || style === "background"),
        );
        if (!hasHighlight && !hasThought) continue;

        const lines: HighlightLineRect[] = [];
        for (const anchor of mark.anchors) {
          const range = rangeForAnchor(blocks[anchor.block], anchor);
          if (!range) continue;
          lines.push(...collectRangeLineRects(range, container));
        }
        if (!lines.length) continue;

        next.push({
          id: mark.id,
          hasHighlight,
          color: mark.color,
          style,
          hasThought,
          lines,
        });
      }

      setOverlays(next);
    };

    const scheduleMeasure = () => {
      if (disposed || rafId !== null) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = null;
        measureNow();
      });
    };

    // 清理可能残留的旧版 CSS Custom Highlights，避免与叠加层重复绘制
    if (typeof CSS !== "undefined" && "highlights" in CSS) {
      for (const color of MARK_COLORS) {
        CSS.highlights.delete(`lateron-${color}`);
        for (const style of MARK_STYLES) {
          CSS.highlights.delete(`lateron-${color}-${style}`);
        }
      }
      CSS.highlights.delete("lateron-thought");
    }

    measureNow();

    const resizeObserver =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(scheduleMeasure)
        : null;
    resizeObserver?.observe(container);

    const images = [...container.querySelectorAll("img")];
    for (const img of images) {
      if (!img.complete) {
        img.addEventListener("load", scheduleMeasure, { once: true });
        img.addEventListener("error", scheduleMeasure, { once: true });
      }
    }

    const articleEl = container.closest(".reader-article");
    articleEl?.addEventListener("transitionend", scheduleMeasure);
    window.addEventListener("resize", scheduleMeasure);
    document.fonts?.ready.then(scheduleMeasure).catch(() => {});

    return () => {
      disposed = true;
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      resizeObserver?.disconnect();
      for (const img of images) {
        img.removeEventListener("load", scheduleMeasure);
        img.removeEventListener("error", scheduleMeasure);
      }
      articleEl?.removeEventListener("transitionend", scheduleMeasure);
      window.removeEventListener("resize", scheduleMeasure);
    };
  }, [containerRef, marks, markdown, layoutKey]);

  return overlays;
}

export interface ReaderAdjacentArticle {
  id: string;
  title: string;
}

interface ReaderProps {
  article: LibraryArticle;
  folders?: NormalizedFolder[];
  tags?: NormalizedTag[];
  allFolders?: NormalizedFolder[];
  allTags?: NormalizedTag[];
  prevArticle?: ReaderAdjacentArticle;
  nextArticle?: ReaderAdjacentArticle;
  onSelectArticle?: (entryId: string) => void;
  onBack: () => void;
  onChanged: () => void;
}

export function LibraryReader({
  article,
  folders = [],
  tags = [],
  allFolders = [],
  allTags = [],
  prevArticle,
  nextArticle,
  onSelectArticle,
  onBack,
  onChanged,
}: ReaderProps) {
  const contentRef = useRef<HTMLElement>(null);
  const markdownRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const selectionMenuRef = useRef<HTMLDivElement>(null);
  const themePreference = useThemePreference();
  const [appearance, setAppearance] = useState<ReaderAppearance>(() =>
    readStoredAppearance(),
  );
  const [openMenu, setOpenMenu] = useState<ReaderToolbarMenu>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedSelection, setCopiedSelection] = useState(false);
  const [sharedSelection, setSharedSelection] = useState(false);
  const [panel, setPanel] = useState<"info" | "notes" | "outline" | null>(null);
  const [lastPanel, setLastPanel] = useState<"info" | "notes" | "outline">(
    "info",
  );
  const [scrollProgress, setScrollProgress] = useState(() =>
    Math.max(0, Math.min(1, article.position?.progress ?? 0)),
  );
  const [titleReveal, setTitleReveal] = useState(0);
  const [mobileDockVisible, setMobileDockVisible] = useState(true);
  const [selection, setSelection] = useState<{
    quote: string;
    anchors: Anchor[];
    source: SelectionSource;
  }>();
  const [composer, setComposer] = useState<"article" | "thought" | null>(null);
  const [aiOpen, setAiOpen] = useState(false);
  const [aiInitialQuote, setAiInitialQuote] = useState("");
  const [draft, setDraft] = useState("");
  const [selectionColor, setSelectionColor] = useState<MarkColor>(() =>
    readStoredHighlightColor(),
  );
  const [selectionStyle, setSelectionStyle] = useState<MarkStyle>(() =>
    readStoredHighlightStyle(),
  );
  const [optimisticHighlight, setOptimisticHighlight] = useState<{
    key: string;
    quote: string;
    anchors: Anchor[];
    hasHighlight: boolean;
    color: MarkColor;
    style: MarkStyle;
  } | null>(null);
  const markedRead = useRef(false);
  const restored = useRef(false);
  const mounted = useRef(true);
  const writing = useRef(false);
  const highlightQueue = useRef<Promise<void>>(Promise.resolve());
  const highlightWriteSeq = useRef(0);
  const highlightPendingCount = useRef(0);
  const selectAnchorsRef = useRef<
    (anchors: Anchor[], source?: SelectionSource) => boolean
  >(() => false);
  const clearSelectionRef = useRef<() => void>(() => {});
  const [busy, setBusy] = useState(false);
  const [writeError, setWriteError] = useState<unknown>();

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  useEffect(() => {
    if (!copiedLink) return;
    const timer = window.setTimeout(() => setCopiedLink(false), 1800);
    return () => window.clearTimeout(timer);
  }, [copiedLink]);

  useEffect(() => {
    if (!copiedSelection) return;
    const timer = window.setTimeout(() => setCopiedSelection(false), 1200);
    return () => window.clearTimeout(timer);
  }, [copiedSelection]);

  useEffect(() => {
    if (!sharedSelection) return;
    const timer = window.setTimeout(() => setSharedSelection(false), 1400);
    return () => window.clearTimeout(timer);
  }, [sharedSelection]);

  useEffect(() => {
    if (highlightPendingCount.current > 0) return;
    setOptimisticHighlight((current) => {
      if (!current) return null;
      const matched = article.marks.find(
        (mark) =>
          anchorsMatch(mark.anchors, current.anchors) ||
          mark.quote === current.quote,
      );
      const converged = current.hasHighlight
        ? Boolean(
            matched?.has_highlight &&
            matched.color === current.color &&
            matched.style === current.style,
          )
        : !matched?.has_highlight;
      return converged ? null : current;
    });
  }, [article.marks]);
  const updateAppearance = useCallback(
    (updater: (prev: ReaderAppearance) => ReaderAppearance) => {
      setAppearance((prev) => {
        const next = updater(prev);
        writeStoredAppearance(next);
        return next;
      });
    },
    [],
  );

  const isDefaultAppearance = isDefaultReaderAppearance(appearance);
  const performWrite = useCallback(
    async (operation: () => Promise<unknown>) => {
      if (writing.current) return false;
      writing.current = true;
      setBusy(true);
      setWriteError(undefined);
      try {
        await operation();
        if (!mounted.current) return false;
        onChanged();
        return true;
      } catch (failure) {
        if (mounted.current) setWriteError(failure);
        return false;
      } finally {
        writing.current = false;
        if (mounted.current) setBusy(false);
      }
    },
    [onChanged],
  );

  const performHighlightWrite = useCallback(
    (operation: () => Promise<unknown>) => {
      const seq = ++highlightWriteSeq.current;
      highlightPendingCount.current += 1;
      setWriteError(undefined);
      const task = highlightQueue.current.then(async () => {
        try {
          await operation();
          if (!mounted.current) return true;
          onChanged();
          return true;
        } catch (failure) {
          if (mounted.current) setWriteError(failure);
          return false;
        } finally {
          highlightPendingCount.current = Math.max(
            0,
            highlightPendingCount.current - 1,
          );
        }
      });
      highlightQueue.current = task.then(
        () => undefined,
        () => undefined,
      );
      return task.then((ok) => ({
        ok,
        isLatest: seq === highlightWriteSeq.current,
      }));
    },
    [onChanged],
  );
  const blocks = useMemo(
    () => tokenBlocks(article.markdown),
    [article.markdown],
  );
  const headings = blocks.flatMap((block, index) =>
    block.heading ? [{ ...block.heading, index }] : [],
  );
  const effectiveMarks = useMemo(() => {
    if (!optimisticHighlight) return article.marks;
    const index = article.marks.findIndex(
      (mark) =>
        anchorsMatch(mark.anchors, optimisticHighlight.anchors) ||
        mark.quote === optimisticHighlight.quote,
    );
    if (index >= 0) {
      const existing = article.marks[index]!;
      const updated: Mark = {
        ...existing,
        has_highlight: optimisticHighlight.hasHighlight,
        color: optimisticHighlight.color,
        style: optimisticHighlight.style,
      };
      const next = [...article.marks];
      next[index] = updated;
      return next;
    }
    if (!optimisticHighlight.hasHighlight) return article.marks;
    return [
      ...article.marks,
      {
        id: `optimistic-${optimisticHighlight.key}`,
        quote: optimisticHighlight.quote,
        color: optimisticHighlight.color,
        style: optimisticHighlight.style,
        has_highlight: true,
        anchors: optimisticHighlight.anchors,
        created_at: Math.floor(Date.now() / 1000),
      },
    ];
  }, [article.marks, optimisticHighlight]);
  const highlightLayoutKey = `${appearance.font}:${appearance.size}:${appearance.lineHeight}:${appearance.width}:${panel ?? ""}:${aiOpen ? "ai" : "no"}`;
  const highlightOverlays = useHighlightOverlays(
    markdownRef,
    effectiveMarks,
    article.markdown,
    highlightLayoutKey,
  );
  useEffect(() => {
    if (!article.entry.is_read && !markedRead.current) {
      markedRead.current = true;
      void performWrite(() => setEntryFlag(article.entry.id, "is_read", true));
    }
  }, [article.entry.id, article.entry.is_read, performWrite]);

  useEffect(() => {
    const scroll = scrollRef.current;
    if (!scroll) return;
    if (!restored.current) {
      const saved = article.position?.progress ?? 0;
      if (saved > 0)
        scroll.scrollTop = saved * (scroll.scrollHeight - scroll.clientHeight);
      restored.current = true;
    }
    const computeReveal = (top: number) =>
      Math.max(0, Math.min(1, (top - 32) / 104));
    setTitleReveal(computeReveal(scroll.scrollTop));
    const token = getSessionToken();
    let timer: number | undefined;
    let lastTop = scroll.scrollTop;
    let scrollDelta = 0;
    const onScroll = () => {
      const currentTop = scroll.scrollTop;
      setTitleReveal(computeReveal(currentTop));
      const maxScroll = Math.max(0, scroll.scrollHeight - scroll.clientHeight);
      if (currentTop <= 48 || maxScroll - currentTop <= 48) {
        scrollDelta = 0;
        setMobileDockVisible(true);
      } else {
        const delta = currentTop - lastTop;
        if (delta > 0) {
          scrollDelta = scrollDelta > 0 ? scrollDelta + delta : delta;
          if (scrollDelta > 28) {
            setMobileDockVisible(false);
            scrollDelta = 0;
          }
        } else if (delta < 0) {
          scrollDelta = scrollDelta < 0 ? scrollDelta + delta : delta;
          if (scrollDelta < -16) {
            setMobileDockVisible(true);
            scrollDelta = 0;
          }
        }
      }
      lastTop = currentTop;
      const progress =
        scroll.scrollHeight <= scroll.clientHeight
          ? 1
          : Math.max(
              0,
              Math.min(
                1,
                scroll.scrollTop / (scroll.scrollHeight - scroll.clientHeight),
              ),
            );
      setScrollProgress(progress);
      const visible = blocks.findIndex((_, index) => {
        const node = contentRef.current?.querySelector(
          `[data-reader-block="${index}"]`,
        );
        return (
          node && (node as HTMLElement).getBoundingClientRect().bottom > 80
        );
      });
      const block = Math.max(0, visible);
      const node = contentRef.current?.querySelector(
        `[data-reader-block="${block}"]`,
      );
      const text = node ? normalizedText(node) : "";
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        if (getSessionToken() !== token) return;
        void saveReadingPosition(article.entry.id, block, text, progress).catch(
          (failure) => {
            if (mounted.current) setWriteError(failure);
          },
        );
      }, 800);
    };
    scroll.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      scroll.removeEventListener("scroll", onScroll);
      window.clearTimeout(timer);
    };
  }, [article.entry.id, article.position?.progress, blocks]);

  const selectionKey = useMemo(
    () => (selection ? selectionAnchorKey(selection.anchors) : ""),
    [selection],
  );

  const activeMark = useMemo(() => {
    if (!selection) return undefined;
    const byAnchors = effectiveMarks.find(
      (mark) =>
        (mark.has_highlight || Boolean(mark.note?.trim())) &&
        anchorsMatch(mark.anchors, selection.anchors),
    );
    if (byAnchors) return byAnchors;
    return effectiveMarks.find(
      (mark) =>
        (mark.has_highlight || Boolean(mark.note?.trim())) &&
        mark.quote === selection.quote,
    );
  }, [effectiveMarks, selection]);

  const isSelectionHighlighted = Boolean(activeMark?.has_highlight);
  const activeHighlightColor = activeMark?.has_highlight
    ? activeMark.color
    : selectionColor;
  const activeHighlightStyle = activeMark?.has_highlight
    ? activeMark.style
    : selectionStyle;
  const activeThoughtText = activeMark?.note?.trim() ?? "";

  useEffect(() => {
    if (activeMark?.has_highlight) {
      setSelectionColor(activeMark.color);
      setSelectionStyle(activeMark.style);
    }
  }, [activeMark?.color, activeMark?.has_highlight, activeMark?.style]);

  const copySelectionText = useCallback((quote: string) => {
    void writeClipboardText(quote).then((ok) => {
      if (ok && mounted.current) setCopiedSelection(true);
    });
  }, []);

  const handleContentTap = useCallback(
    (clientX: number, clientY: number) => {
      const root = contentRef.current;
      if (!root || composer !== null || aiOpen) return false;
      const interactiveMarks = effectiveMarks.filter(
        (mark) => mark.has_highlight || Boolean(mark.note?.trim()),
      );
      if (!interactiveMarks.length) return false;
      const hit = findMarkAtPoint(
        root,
        interactiveMarks,
        clientX,
        clientY,
        rangeForAnchor,
      );
      if (!hit) return false;
      if (
        selection &&
        (anchorsMatch(selection.anchors, hit.anchors) ||
          selection.quote === hit.quote)
      ) {
        clearSelectionRef.current();
        return true;
      }
      if (hit.has_highlight) {
        setSelectionColor(hit.color);
        setSelectionStyle(hit.style);
      }
      return selectAnchorsRef.current(hit.anchors, "mark");
    },
    [aiOpen, composer, effectiveMarks, selection],
  );

  const appearanceLayoutKey = `${appearance.font}:${appearance.size}:${appearance.lineHeight}:${appearance.width}:${panel ?? ""}:${isSelectionHighlighted ? "hl" : "raw"}:${activeThoughtText ? "th" : "no"}`;

  const {
    visuals: selectionVisuals,
    floatingMenu,
    isDragging: isSelecting,
    activeHandle,
    useFallbackRects,
    selectAnchors,
    clearSelection,
    consumeSuppressedClick,
    handlePointerDown,
  } = useReaderSelection({
    contentRef,
    scrollRef,
    menuRef: selectionMenuRef,
    articleId: article.entry.id,
    layoutKey: appearanceLayoutKey,
    disabled: composer !== null || aiOpen,
    suppressSelectionPaint: isSelectionHighlighted,
    computeAnchors: selectedAnchors,
    onSelectionChange: (next) => {
      setSelection(next);
      if (!next) {
        setCopiedSelection(false);
        setSharedSelection(false);
        setOptimisticHighlight(null);
      }
    },
    onContentTap: handleContentTap,
    onKeyboardCopy: copySelectionText,
  });

  selectAnchorsRef.current = selectAnchors;
  clearSelectionRef.current = clearSelection;
  useEffect(() => {
    if (!openMenu) return;
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest("[data-reader-popover-root]")) return;
      setOpenMenu(null);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpenMenu(null);
    };
    document.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [openMenu]);

  useEffect(() => {
    if (!panel || composer || openMenu) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setPanel(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [composer, openMenu, panel]);

  function selectPanel(next: "info" | "notes" | "outline") {
    setLastPanel(next);
    setPanel(next);
    setOpenMenu(null);
  }

  function togglePanel() {
    setOpenMenu(null);
    if (panel) {
      setPanel(null);
    } else {
      setPanel(lastPanel);
    }
  }

  function toggleToolbarMenu(menu: Exclude<ReaderToolbarMenu, null>) {
    setOpenMenu((current) => (current === menu ? null : menu));
  }

  async function copyOriginalUrl() {
    try {
      await navigator.clipboard?.writeText(article.entry.canonical_url);
      if (mounted.current) setCopiedLink(true);
    } catch (failure) {
      if (mounted.current) setWriteError(failure);
    }
  }

  async function toggleHighlightSelection() {
    if (!selection) return;
    const { quote, anchors, source } = selection;
    const key = selectionKey;
    if (isSelectionHighlighted) {
      const nextOptimistic = {
        key,
        quote,
        anchors,
        hasHighlight: false,
        color: activeHighlightColor,
        style: activeHighlightStyle,
      };
      setOptimisticHighlight(nextOptimistic);
      const { ok, isLatest } = await performHighlightWrite(() =>
        removeHighlight(article.entry.id, quote, anchors),
      );
      if (!ok) {
        if (mounted.current && isLatest) setOptimisticHighlight(null);
        return;
      }
      if (isLatest && source === "mark" && !activeThoughtText) {
        clearSelection();
      }
      return;
    }

    const color = selectionColor;
    const style = selectionStyle;
    writeStoredHighlightPref(color, style);
    setOptimisticHighlight({
      key,
      quote,
      anchors,
      hasHighlight: true,
      color,
      style,
    });
    const { ok, isLatest } = await performHighlightWrite(() =>
      saveHighlight(article.entry.id, quote, anchors, color, style),
    );
    if (!ok && mounted.current && isLatest) {
      setOptimisticHighlight(null);
    }
  }

  async function updateHighlightAppearance(
    nextColor: MarkColor,
    nextStyle: MarkStyle,
  ) {
    setSelectionColor(nextColor);
    setSelectionStyle(nextStyle);
    writeStoredHighlightPref(nextColor, nextStyle);
    if (!selection) return;
    if (
      isSelectionHighlighted &&
      activeHighlightColor === nextColor &&
      activeHighlightStyle === nextStyle
    ) {
      return;
    }
    const { quote, anchors } = selection;
    setOptimisticHighlight({
      key: selectionKey,
      quote,
      anchors,
      hasHighlight: true,
      color: nextColor,
      style: nextStyle,
    });
    const { ok, isLatest } = await performHighlightWrite(() =>
      saveHighlight(article.entry.id, quote, anchors, nextColor, nextStyle),
    );
    if (!ok && mounted.current && isLatest) {
      setOptimisticHighlight(null);
    }
  }

  function openThoughtComposer() {
    if (!selection) return;
    setDraft(activeMark?.note ?? "");
    setComposer("thought");
  }

  async function shareSelectionText() {
    if (!selection) return;
    const title = article.entry.title || hostname;
    const shareText = `「${selection.quote}」\n—— ${title}${article.entry.canonical_url ? `\n${article.entry.canonical_url}` : ""}`;
    if (
      typeof navigator !== "undefined" &&
      typeof navigator.share === "function"
    ) {
      try {
        await navigator.share({
          title,
          text: shareText,
          url: article.entry.canonical_url || undefined,
        });
        return;
      } catch (failure) {
        if (failure instanceof DOMException && failure.name === "AbortError") {
          return;
        }
      }
    }
    const copied = await writeClipboardText(shareText);
    if (copied && mounted.current) {
      setSharedSelection(true);
    }
  }

  function openAiPanel(quote?: string) {
    setOpenMenu(null);
    setAiInitialQuote((quote ?? selection?.quote ?? "").trim());
    setAiOpen(true);
  }

  async function submitComposer() {
    const saved = await performWrite(async () => {
      if (composer === "article")
        await saveArticleNote(article.entry.id, draft);
      if (composer === "thought" && selection)
        await saveThought(
          article.entry.id,
          selection.quote,
          selection.anchors,
          draft,
        );
    });
    if (saved) {
      setComposer(null);
      clearSelection();
    }
  }

  const hostname = articleHostname(article.entry.canonical_url);
  const publishedDate = formatDateValue(article.metadata.publishedAt);
  const savedDate = formatDateValue(article.entry.saved_at);
  const displayDate = publishedDate ?? savedDate ?? "";
  const readingMinutes = useMemo(
    () => estimateReadingMinutes(article.markdown),
    [article.markdown],
  );
  const wordCount = useMemo(
    () => estimateWordCount(article.markdown),
    [article.markdown],
  );

  const assignedFolderIds = useMemo(
    () => new Set(folders.map((item) => item.id)),
    [folders],
  );
  const assignedTagIds = useMemo(
    () => new Set(tags.map((item) => item.id)),
    [tags],
  );

  const readerStyle = useMemo(
    () => appearanceCssVars(appearance),
    [appearance],
  );

  return (
    <div className="library-reader" style={readerStyle}>
      <header className="reader-toolbar">
        <div className="reader-toolbar-left">
          <button
            className="icon-button"
            type="button"
            onClick={onBack}
            title={m.library_back()}
            aria-label={m.library_back()}
          >
            <ArrowLeft size={17} aria-hidden="true" />
          </button>
          {onSelectArticle && (
            <>
              <button
                className="icon-button reader-desktop-only"
                type="button"
                disabled={!prevArticle}
                onClick={() => {
                  if (!prevArticle) return;
                  setOpenMenu(null);
                  onSelectArticle(prevArticle.id);
                }}
                title={
                  prevArticle
                    ? `${m.reader_prev_article()} · ${prevArticle.title}`
                    : m.reader_prev_article()
                }
                aria-label={m.reader_prev_article()}
              >
                <ChevronUp size={16} aria-hidden="true" />
              </button>
              <button
                className="icon-button reader-desktop-only"
                type="button"
                disabled={!nextArticle}
                onClick={() => {
                  if (!nextArticle) return;
                  setOpenMenu(null);
                  onSelectArticle(nextArticle.id);
                }}
                title={
                  nextArticle
                    ? `${m.reader_next_article()} · ${nextArticle.title}`
                    : m.reader_next_article()
                }
                aria-label={m.reader_next_article()}
              >
                <ChevronDown size={16} aria-hidden="true" />
              </button>
            </>
          )}
        </div>

        <div
          className="reader-toolbar-title"
          aria-hidden={titleReveal < 0.05}
          style={{
            opacity: titleReveal,
            transform: `translateY(${((1 - titleReveal) * 6).toFixed(2)}px)`,
            pointerEvents: titleReveal > 0.05 ? "auto" : "none",
          }}
        >
          <strong>{article.entry.title || m.library_untitled()}</strong>
          {hostname && <span>{hostname}</span>}
        </div>

        <div className="reader-toolbar-actions">
          <div
            className="reader-popover-anchor reader-desktop-only-anchor"
            data-reader-popover-root
          >
            <button
              className={`icon-button reader-desktop-only ${openMenu === "folder" ? "is-active" : ""}`}
              type="button"
              aria-haspopup="dialog"
              aria-expanded={openMenu === "folder"}
              onClick={() => toggleToolbarMenu("folder")}
              title={m.reader_organize_folder()}
              aria-label={m.reader_organize_folder()}
            >
              <FolderInput size={16} aria-hidden="true" />
              {folders.length > 0 && (
                <span className="reader-action-dot" aria-hidden="true" />
              )}
            </button>
            {openMenu === "folder" && (
              <div
                className="reader-popover reader-popover-organize"
                role="dialog"
                aria-label={m.reader_organize_folder()}
              >
                <div className="reader-popover-section">
                  <div className="reader-popover-heading">
                    {m.reader_organize_folder()}
                  </div>
                  <div className="reader-popover-list">
                    <button
                      type="button"
                      disabled={busy}
                      className={`reader-popover-option ${folders.length === 0 ? "is-selected" : ""}`}
                      onClick={() =>
                        void performWrite(() =>
                          setEntryFolder(article.entry.id, null),
                        )
                      }
                    >
                      <Folder size={14} aria-hidden="true" />
                      <span className="reader-popover-option-label">
                        {m.reader_organize_no_folder()}
                      </span>
                      {folders.length === 0 && (
                        <Check size={14} aria-hidden="true" />
                      )}
                    </button>
                    {allFolders.length > 0 ? (
                      allFolders.map((item) => {
                        const active = assignedFolderIds.has(item.id);
                        return (
                          <button
                            key={item.id}
                            type="button"
                            disabled={busy}
                            style={{
                              paddingLeft: `${10 + Math.min(item.depth, 3) * 14}px`,
                            }}
                            className={`reader-popover-option ${active ? "is-selected" : ""}`}
                            onClick={() =>
                              void performWrite(() =>
                                setEntryFolder(
                                  article.entry.id,
                                  active ? null : item.id,
                                ),
                              )
                            }
                          >
                            <Folder
                              size={14}
                              style={
                                item.color ? { color: item.color } : undefined
                              }
                              aria-hidden="true"
                            />
                            <span className="reader-popover-option-label">
                              {item.name}
                            </span>
                            {active && <Check size={14} aria-hidden="true" />}
                          </button>
                        );
                      })
                    ) : (
                      <p className="reader-popover-empty">
                        {m.library_folders_empty()}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>

          <div
            className="reader-popover-anchor reader-desktop-only-anchor"
            data-reader-popover-root
          >
            <button
              className={`icon-button reader-desktop-only ${openMenu === "tags" ? "is-active" : ""}`}
              type="button"
              aria-haspopup="dialog"
              aria-expanded={openMenu === "tags"}
              onClick={() => toggleToolbarMenu("tags")}
              title={m.reader_organize_tags()}
              aria-label={m.reader_organize_tags()}
            >
              <Tag size={16} aria-hidden="true" />
              {tags.length > 0 && (
                <span className="reader-action-dot" aria-hidden="true" />
              )}
            </button>
            {openMenu === "tags" && (
              <div
                className="reader-popover reader-popover-organize"
                role="dialog"
                aria-label={m.reader_organize_tags()}
              >
                <div className="reader-popover-section">
                  <div className="reader-popover-heading">
                    {m.reader_organize_tags()}
                  </div>
                  {allTags.length > 0 ? (
                    <div className="reader-popover-tags">
                      {allTags.map((item) => {
                        const active = assignedTagIds.has(item.id);
                        return (
                          <button
                            key={item.id}
                            type="button"
                            disabled={busy}
                            className={`reader-popover-tag ${active ? "is-selected" : ""}`}
                            aria-pressed={active}
                            onClick={() =>
                              void performWrite(() =>
                                setEntryTag(article.entry.id, item.id, !active),
                              )
                            }
                          >
                            <Hash
                              size={11}
                              style={
                                item.color && !active
                                  ? { color: item.color }
                                  : undefined
                              }
                              aria-hidden="true"
                            />
                            <span>{item.name}</span>
                            {active && <Check size={11} aria-hidden="true" />}
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="reader-popover-empty">
                      {m.library_tags_empty()}
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>

          <div
            className="reader-popover-anchor reader-desktop-only-anchor"
            data-reader-popover-root
          >
            <button
              className={`icon-button reader-desktop-only ${openMenu === "appearance" ? "is-active" : ""}`}
              type="button"
              aria-haspopup="dialog"
              aria-expanded={openMenu === "appearance"}
              onClick={() => toggleToolbarMenu("appearance")}
              title={m.reader_appearance()}
              aria-label={m.reader_appearance()}
            >
              <Type size={16} aria-hidden="true" />
            </button>
            {openMenu === "appearance" && (
              <div
                className="reader-popover reader-popover-appearance"
                role="dialog"
                aria-label={m.reader_appearance()}
              >
                <div className="reader-appearance-head">
                  <span>{m.reader_appearance()}</span>
                  {!isDefaultAppearance && (
                    <button
                      type="button"
                      className="reader-appearance-reset"
                      onClick={() => updateAppearance(() => DEFAULT_APPEARANCE)}
                    >
                      <RotateCcw size={12} aria-hidden="true" />
                      {m.reader_reset_appearance()}
                    </button>
                  )}
                </div>

                <div className="reader-appearance-row">
                  <span className="reader-appearance-label">
                    {m.reader_font_family()}
                  </span>
                  <div className="reader-segmented" role="group">
                    {(
                      [
                        ["sans", m.reader_font_sans()],
                        ["serif", m.reader_font_serif()],
                        ["mono", m.reader_font_mono()],
                      ] as const
                    ).map(([value, label]) => (
                      <button
                        key={value}
                        type="button"
                        className={appearance.font === value ? "is-active" : ""}
                        aria-pressed={appearance.font === value}
                        onClick={() =>
                          updateAppearance((prev) => ({ ...prev, font: value }))
                        }
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="reader-appearance-row">
                  <span className="reader-appearance-label">
                    {m.reader_font_size()}
                  </span>
                  <div className="reader-stepper" role="group">
                    <button
                      type="button"
                      disabled={appearance.size <= MIN_FONT_SIZE}
                      onClick={() =>
                        updateAppearance((prev) => ({
                          ...prev,
                          size: Math.max(MIN_FONT_SIZE, prev.size - 1),
                        }))
                      }
                      aria-label="-"
                    >
                      <Minus size={14} aria-hidden="true" />
                    </button>
                    <span className="reader-stepper-value">
                      {appearance.size}px
                    </span>
                    <button
                      type="button"
                      disabled={appearance.size >= MAX_FONT_SIZE}
                      onClick={() =>
                        updateAppearance((prev) => ({
                          ...prev,
                          size: Math.min(MAX_FONT_SIZE, prev.size + 1),
                        }))
                      }
                      aria-label="+"
                    >
                      <Plus size={14} aria-hidden="true" />
                    </button>
                  </div>
                </div>

                <div className="reader-appearance-row">
                  <span className="reader-appearance-label">
                    {m.reader_line_height()}
                  </span>
                  <div className="reader-segmented" role="group">
                    {(
                      [
                        ["compact", m.reader_line_compact()],
                        ["standard", m.reader_line_standard()],
                        ["relaxed", m.reader_line_relaxed()],
                      ] as const
                    ).map(([value, label]) => (
                      <button
                        key={value}
                        type="button"
                        className={
                          appearance.lineHeight === value ? "is-active" : ""
                        }
                        aria-pressed={appearance.lineHeight === value}
                        onClick={() =>
                          updateAppearance((prev) => ({
                            ...prev,
                            lineHeight: value,
                          }))
                        }
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="reader-appearance-row">
                  <span className="reader-appearance-label">
                    {m.reader_width()}
                  </span>
                  <div className="reader-segmented" role="group">
                    {(
                      [
                        ["narrow", m.reader_width_narrow()],
                        ["standard", m.reader_width_standard()],
                        ["wide", m.reader_width_wide()],
                      ] as const
                    ).map(([value, label]) => (
                      <button
                        key={value}
                        type="button"
                        className={
                          appearance.width === value ? "is-active" : ""
                        }
                        aria-pressed={appearance.width === value}
                        onClick={() =>
                          updateAppearance((prev) => ({
                            ...prev,
                            width: value,
                          }))
                        }
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="reader-appearance-row">
                  <span className="reader-appearance-label">
                    {m.reader_theme()}
                  </span>
                  <div className="reader-segmented" role="group">
                    {(
                      [
                        ["light", m.reader_theme_light(), Sun],
                        ["dark", m.reader_theme_dark(), Moon],
                        ["system", m.reader_theme_system(), Monitor],
                      ] as ReadonlyArray<
                        readonly [ThemePreference, string, typeof Sun]
                      >
                    ).map(([value, label, Icon]) => (
                      <button
                        key={value}
                        type="button"
                        className={themePreference === value ? "is-active" : ""}
                        aria-pressed={themePreference === value}
                        onClick={() => setThemePreference(value)}
                      >
                        <Icon size={12} aria-hidden="true" />
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="reader-popover-anchor" data-reader-popover-root>
            <button
              className={`icon-button ${openMenu === "more" ? "is-active" : ""}`}
              type="button"
              aria-haspopup="menu"
              aria-expanded={openMenu === "more"}
              onClick={() => toggleToolbarMenu("more")}
              title={m.reader_more()}
              aria-label={m.reader_more()}
            >
              <MoreHorizontal size={17} aria-hidden="true" />
            </button>
            {openMenu === "more" && (
              <div
                className="reader-popover reader-popover-more"
                role="menu"
                aria-label={m.reader_more()}
              >
                <button
                  type="button"
                  role="menuitem"
                  disabled={busy}
                  className={`reader-menu-item ${article.entry.is_starred ? "is-starred" : ""}`}
                  onClick={() => {
                    setOpenMenu(null);
                    void performWrite(() =>
                      setEntryFlag(
                        article.entry.id,
                        "is_starred",
                        !article.entry.is_starred,
                      ),
                    );
                  }}
                >
                  <Star
                    size={15}
                    fill={article.entry.is_starred ? "currentColor" : "none"}
                    aria-hidden="true"
                  />
                  <span>
                    {article.entry.is_starred
                      ? m.library_unstar()
                      : m.library_star()}
                  </span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  disabled={busy}
                  className="reader-menu-item"
                  onClick={() => {
                    setOpenMenu(null);
                    void performWrite(() =>
                      setEntryFlag(
                        article.entry.id,
                        "is_read",
                        !article.entry.is_read,
                      ),
                    );
                  }}
                >
                  <Check size={15} aria-hidden="true" />
                  <span>
                    {article.entry.is_read
                      ? m.library_mark_unread()
                      : m.library_mark_read()}
                  </span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  disabled={busy}
                  className="reader-menu-item"
                  onClick={() => {
                    setOpenMenu(null);
                    void performWrite(() =>
                      setEntryFlag(
                        article.entry.id,
                        "is_archived",
                        !article.entry.is_archived,
                      ),
                    );
                  }}
                >
                  <Archive size={15} aria-hidden="true" />
                  <span>
                    {article.entry.is_archived
                      ? m.library_unarchive()
                      : m.library_archive()}
                  </span>
                </button>
                <div className="reader-popover-divider" aria-hidden="true" />
                <button
                  type="button"
                  role="menuitem"
                  className="reader-menu-item"
                  onClick={() => setOpenMenu("folder")}
                >
                  <FolderInput size={15} aria-hidden="true" />
                  <span className="reader-menu-item-label">
                    {m.reader_organize_folder()}
                  </span>
                  {folders[0] && (
                    <span className="reader-menu-item-meta">
                      {folders[0].name}
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  role="menuitem"
                  className="reader-menu-item"
                  onClick={() => setOpenMenu("tags")}
                >
                  <Tag size={15} aria-hidden="true" />
                  <span className="reader-menu-item-label">
                    {m.reader_organize_tags()}
                  </span>
                  {tags.length > 0 && (
                    <span className="reader-menu-item-meta">{tags.length}</span>
                  )}
                </button>
                <div className="reader-popover-divider" aria-hidden="true" />
                <button
                  type="button"
                  role="menuitem"
                  className="reader-menu-item"
                  onClick={() => void copyOriginalUrl()}
                >
                  {copiedLink ? (
                    <Check size={15} aria-hidden="true" />
                  ) : (
                    <Link2 size={15} aria-hidden="true" />
                  )}
                  <span>
                    {copiedLink ? m.reader_copied() : m.reader_copy_link()}
                  </span>
                </button>
                <a
                  role="menuitem"
                  className="reader-menu-item"
                  href={article.entry.canonical_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => setOpenMenu(null)}
                >
                  <ExternalLink size={15} aria-hidden="true" />
                  <span>{m.library_open_original()}</span>
                </a>
              </div>
            )}
          </div>

          <span
            className="reader-toolbar-sep reader-desktop-only"
            aria-hidden="true"
          />

          <button
            className={`icon-button reader-desktop-only ${aiOpen ? "is-active" : ""}`}
            onClick={() => openAiPanel()}
            aria-expanded={aiOpen}
            type="button"
            title={m.reader_ai_panel_title()}
            aria-label={m.reader_ai_panel_title()}
          >
            <Sparkles size={16} aria-hidden="true" />
          </button>
          <button
            className={`icon-button reader-desktop-only ${panel ? "is-active" : ""}`}
            onClick={togglePanel}
            aria-expanded={panel !== null}
            type="button"
            title={m.reader_panel_toggle()}
            aria-label={m.reader_panel_toggle()}
          >
            <PanelRight size={17} aria-hidden="true" />
          </button>
        </div>

        <div className="reader-progress-bar" aria-hidden="true">
          <span style={{ width: `${Math.round(scrollProgress * 100)}%` }} />
        </div>
      </header>

      {writeError != null && (
        <p className="form-notice" role="alert">
          {errorMessage(writeError)}
        </p>
      )}

      <div className="reader-content-area">
        <div
          className="reader-scroll"
          ref={scrollRef}
          onClick={(event) => {
            if (consumeSuppressedClick()) return;
            if (mobileDockVisible || openMenu || selection) return;
            const target = event.target as HTMLElement | null;
            if (
              target?.closest(
                "a, button, input, textarea, select, label, [data-reader-selection-ui]",
              )
            ) {
              return;
            }
            setMobileDockVisible(true);
          }}
        >
          {useFallbackRects &&
            selectionVisuals &&
            !composer &&
            !aiOpen &&
            (!isSelectionHighlighted || isSelecting) && (
              <div className="reader-selection-rects" aria-hidden="true">
                {selectionVisuals.rects.map((rect, index) => (
                  <span
                    key={index}
                    className="reader-selection-rect"
                    style={{
                      left: `${rect.left}px`,
                      top: `${rect.top}px`,
                      width: `${rect.width}px`,
                      height: `${rect.height}px`,
                    }}
                  />
                ))}
              </div>
            )}
          <article className="reader-article" ref={contentRef}>
            <header className="reader-article-header">
              {(folders.length > 0 || tags.length > 0) && (
                <div className="reader-taxonomy">
                  {folders.map((item) => (
                    <span
                      key={`rf-${item.id}`}
                      className="library-chip library-chip-folder"
                    >
                      <Folder
                        size={11}
                        style={item.color ? { color: item.color } : undefined}
                        aria-hidden="true"
                      />
                      <span>{item.name}</span>
                    </span>
                  ))}
                  {tags.map((item) => (
                    <span
                      key={`rt-${item.id}`}
                      className="library-chip library-chip-tag"
                    >
                      <Hash
                        size={11}
                        style={item.color ? { color: item.color } : undefined}
                        aria-hidden="true"
                      />
                      <span>{item.name}</span>
                    </span>
                  ))}
                </div>
              )}
              <h1>{article.entry.title || m.library_untitled()}</h1>
              <div className="reader-byline">
                <span>{article.entry.author || hostname}</span>
                {displayDate && <span>{displayDate}</span>}
                <span>
                  {m.reader_minutes({ minutes: String(readingMinutes) })}
                </span>
              </div>
              {article.entry.summary && (
                <p className="reader-summary">{article.entry.summary}</p>
              )}
            </header>
            <div className="reader-markdown" ref={markdownRef}>
              {highlightOverlays.length > 0 && (
                <div
                  className="reader-highlight-layer is-bg"
                  aria-hidden="true"
                >
                  {highlightOverlays.map((overlay) =>
                    overlay.hasHighlight && overlay.style === "background"
                      ? overlay.lines.map((line, lineIndex) => (
                          <span
                            key={`bg-${overlay.id}-${lineIndex}`}
                            className={`reader-hl-bg reader-hl-color-${overlay.color}`}
                            style={{
                              left: `${line.left}px`,
                              top: `${line.top}px`,
                              width: `${line.width}px`,
                              height: `${line.height}px`,
                            }}
                          />
                        ))
                      : null,
                  )}
                </div>
              )}
              {blocks.map((block, index) => (
                <div
                  className="reader-block"
                  data-reader-block={index}
                  key={index}
                  dangerouslySetInnerHTML={{ __html: block.html }}
                />
              ))}
              {highlightOverlays.length > 0 && (
                <div
                  className="reader-highlight-layer is-lines"
                  aria-hidden="true"
                >
                  {highlightOverlays.map((overlay) => {
                    const showUnderline =
                      overlay.hasHighlight && overlay.style === "underline";
                    const showWavy =
                      overlay.hasHighlight && overlay.style === "wavy";
                    if (!showUnderline && !showWavy && !overlay.hasThought) {
                      return null;
                    }
                    return overlay.lines.map((line, lineIndex) => (
                      <div
                        key={`ln-${overlay.id}-${lineIndex}`}
                        className="reader-highlight-line-box"
                        style={{
                          left: `${line.left}px`,
                          top: `${line.top}px`,
                          width: `${line.width}px`,
                          height: `${line.height}px`,
                        }}
                      >
                        {showUnderline && (
                          <span
                            className={`reader-hl-underline reader-hl-color-${overlay.color}`}
                          />
                        )}
                        {showWavy && (
                          <svg
                            className={`reader-hl-wavy reader-hl-color-${overlay.color}`}
                            width={line.width}
                            height={6}
                            viewBox={`0 0 ${line.width} 6`}
                            preserveAspectRatio="none"
                          >
                            <path d={buildWavyPath(line.width)} />
                          </svg>
                        )}
                        {overlay.hasThought && (
                          <span className="reader-hl-thought" />
                        )}
                      </div>
                    ));
                  })}
                </div>
              )}
            </div>
          </article>
          {selectionVisuals &&
            !composer &&
            !aiOpen &&
            selection?.source === "gesture" && (
              <>
                <button
                  type="button"
                  tabIndex={-1}
                  className={`reader-selection-handle is-start ${activeHandle === "start" ? "is-dragging" : ""}`}
                  data-reader-selection-ui
                  aria-label="Selection start handle"
                  style={{
                    left: `${selectionVisuals.startHandle.x}px`,
                    top: `${selectionVisuals.startHandle.top}px`,
                    height: `${selectionVisuals.startHandle.height}px`,
                  }}
                  onPointerDown={(event) => handlePointerDown("start", event)}
                  onContextMenu={(event) => event.preventDefault()}
                >
                  <span
                    className="reader-selection-handle-bar"
                    aria-hidden="true"
                  />
                  <span
                    className="reader-selection-handle-knob"
                    aria-hidden="true"
                  />
                </button>
                <button
                  type="button"
                  tabIndex={-1}
                  className={`reader-selection-handle is-end ${activeHandle === "end" ? "is-dragging" : ""}`}
                  data-reader-selection-ui
                  aria-label="Selection end handle"
                  style={{
                    left: `${selectionVisuals.endHandle.x}px`,
                    top: `${selectionVisuals.endHandle.top}px`,
                    height: `${selectionVisuals.endHandle.height}px`,
                  }}
                  onPointerDown={(event) => handlePointerDown("end", event)}
                  onContextMenu={(event) => event.preventDefault()}
                >
                  <span
                    className="reader-selection-handle-bar"
                    aria-hidden="true"
                  />
                  <span
                    className="reader-selection-handle-knob"
                    aria-hidden="true"
                  />
                </button>
              </>
            )}
          {selection &&
            !composer &&
            !aiOpen &&
            !isSelecting &&
            selectionVisuals && (
              <div
                ref={selectionMenuRef}
                className={`selection-actions ${floatingMenu?.visible ? "is-visible" : "is-measuring"} ${isSelectionHighlighted ? "has-style-row" : ""}`}
                role="toolbar"
                data-reader-selection-ui
                data-placement={floatingMenu?.placement ?? "top"}
                style={
                  floatingMenu
                    ? ({
                        left: `${floatingMenu.left}px`,
                        top: `${floatingMenu.top}px`,
                        "--selection-arrow-left": `${floatingMenu.arrowLeft}px`,
                      } as CSSProperties)
                    : undefined
                }
                onPointerDown={(event) => event.stopPropagation()}
                onContextMenu={(event) => event.preventDefault()}
              >
                <div className="selection-main-card">
                  {activeThoughtText && (
                    <button
                      type="button"
                      className="selection-thought-preview"
                      onClick={openThoughtComposer}
                    >
                      <MessageSquareText size={13} aria-hidden="true" />
                      <span className="selection-thought-preview-text">
                        {activeThoughtText}
                      </span>
                      <span className="selection-thought-preview-edit">
                        {m.reader_edit()}
                      </span>
                    </button>
                  )}
                  <div className="selection-action-row">
                    <button
                      type="button"
                      className={`selection-action-btn ${copiedSelection ? "is-active" : ""}`}
                      onClick={() => copySelectionText(selection.quote)}
                    >
                      {copiedSelection ? (
                        <Check size={16} aria-hidden="true" />
                      ) : (
                        <Copy size={16} aria-hidden="true" />
                      )}
                      <span>
                        {copiedSelection ? m.reader_copied() : m.reader_copy()}
                      </span>
                    </button>
                    <button
                      type="button"
                      className={`selection-action-btn ${isSelectionHighlighted ? "is-destructive" : ""}`}
                      onClick={() => void toggleHighlightSelection()}
                    >
                      {isSelectionHighlighted ? (
                        <Trash2 size={16} aria-hidden="true" />
                      ) : (
                        <Highlighter size={16} aria-hidden="true" />
                      )}
                      <span>
                        {isSelectionHighlighted
                          ? m.reader_delete_highlight()
                          : m.reader_highlight()}
                      </span>
                    </button>
                    <button
                      type="button"
                      className={`selection-action-btn ${activeThoughtText ? "is-active" : ""}`}
                      onClick={openThoughtComposer}
                    >
                      <MessageSquareText size={16} aria-hidden="true" />
                      <span>{m.reader_thought()}</span>
                    </button>
                    <button
                      type="button"
                      className="selection-action-btn"
                      onClick={() => openAiPanel(selection.quote)}
                    >
                      <Sparkles size={16} aria-hidden="true" />
                      <span>{m.reader_ai()}</span>
                    </button>
                    <button
                      type="button"
                      className={`selection-action-btn ${sharedSelection ? "is-active" : ""}`}
                      onClick={() => void shareSelectionText()}
                    >
                      {sharedSelection ? (
                        <Check size={16} aria-hidden="true" />
                      ) : (
                        <Share2 size={16} aria-hidden="true" />
                      )}
                      <span>
                        {sharedSelection ? m.reader_shared() : m.reader_share()}
                      </span>
                    </button>
                  </div>
                </div>
                {isSelectionHighlighted && (
                  <div className="selection-style-card">
                    <div
                      className="selection-colors"
                      role="group"
                      aria-label={m.reader_highlight_color()}
                    >
                      {MARK_COLORS.map((color) => (
                        <button
                          key={color}
                          type="button"
                          className={`color-dot color-dot-${color} ${activeHighlightColor === color ? "is-selected" : ""}`}
                          aria-label={m.reader_color({ color })}
                          aria-pressed={activeHighlightColor === color}
                          onClick={() =>
                            void updateHighlightAppearance(
                              color,
                              activeHighlightStyle,
                            )
                          }
                        />
                      ))}
                    </div>
                    <span className="selection-style-sep" aria-hidden="true" />
                    <div
                      className="selection-styles"
                      role="group"
                      aria-label={m.reader_highlight_style()}
                    >
                      {MARK_STYLES.map((style) => {
                        const label =
                          style === "background"
                            ? m.reader_style_background()
                            : style === "underline"
                              ? m.reader_style_underline()
                              : m.reader_style_wavy();
                        return (
                          <button
                            key={style}
                            type="button"
                            className={`selection-style-btn ${activeHighlightStyle === style ? "is-selected" : ""}`}
                            title={label}
                            aria-label={label}
                            aria-pressed={activeHighlightStyle === style}
                            onClick={() =>
                              void updateHighlightAppearance(
                                activeHighlightColor,
                                style,
                              )
                            }
                          >
                            <HighlightStyleGlyph
                              style={style}
                              color={MARK_COLOR_SWATCH[activeHighlightColor]}
                            />
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}
        </div>
        <nav
          className={`reader-mobile-dock ${
            !selection &&
            !panel &&
            (mobileDockVisible ||
              openMenu === "appearance" ||
              openMenu === "folder" ||
              openMenu === "tags")
              ? ""
              : "is-hidden"
          }`}
          aria-label={m.reader_more()}
          data-reader-popover-root
        >
          {onSelectArticle && (
            <>
              <button
                className="reader-dock-btn"
                type="button"
                disabled={!prevArticle}
                onClick={() => {
                  if (!prevArticle) return;
                  setOpenMenu(null);
                  onSelectArticle(prevArticle.id);
                }}
                title={
                  prevArticle
                    ? `${m.reader_prev_article()} · ${prevArticle.title}`
                    : m.reader_prev_article()
                }
                aria-label={m.reader_prev_article()}
              >
                <ChevronUp size={19} aria-hidden="true" />
              </button>
              <button
                className="reader-dock-btn"
                type="button"
                disabled={!nextArticle}
                onClick={() => {
                  if (!nextArticle) return;
                  setOpenMenu(null);
                  onSelectArticle(nextArticle.id);
                }}
                title={
                  nextArticle
                    ? `${m.reader_next_article()} · ${nextArticle.title}`
                    : m.reader_next_article()
                }
                aria-label={m.reader_next_article()}
              >
                <ChevronDown size={19} aria-hidden="true" />
              </button>
              <span className="reader-dock-sep" aria-hidden="true" />
            </>
          )}
          <button
            className={`reader-dock-btn ${openMenu === "appearance" ? "is-active" : ""}`}
            type="button"
            aria-haspopup="dialog"
            aria-expanded={openMenu === "appearance"}
            onClick={() => toggleToolbarMenu("appearance")}
            title={m.reader_appearance()}
            aria-label={m.reader_appearance()}
          >
            <Type size={18} aria-hidden="true" />
          </button>
          <button
            className={`reader-dock-btn ${aiOpen ? "is-active" : ""}`}
            type="button"
            onClick={() => openAiPanel()}
            aria-expanded={aiOpen}
            title={m.reader_ai_panel_title()}
            aria-label={m.reader_ai_panel_title()}
          >
            <Sparkles size={18} aria-hidden="true" />
          </button>
          <button
            className={`reader-dock-btn ${panel ? "is-active" : ""}`}
            type="button"
            onClick={togglePanel}
            aria-expanded={panel !== null}
            title={m.reader_panel_toggle()}
            aria-label={m.reader_panel_toggle()}
          >
            <PanelRight size={18} aria-hidden="true" />
          </button>
        </nav>
        {panel && (
          <>
            <div
              className="reader-panel-backdrop"
              aria-hidden="true"
              onClick={() => setPanel(null)}
            />
            <ReaderPanel
              article={article}
              folders={folders}
              tags={tags}
              hostname={hostname}
              publishedDate={publishedDate}
              savedDate={savedDate}
              readingMinutes={readingMinutes}
              wordCount={wordCount}
              scrollProgress={scrollProgress}
              copiedLink={copiedLink}
              panel={panel}
              onPanel={selectPanel}
              headings={headings}
              onClose={() => setPanel(null)}
              onCopyLink={() => void copyOriginalUrl()}
              onLocate={(index) => {
                contentRef.current
                  ?.querySelector(`[data-reader-block="${index}"]`)
                  ?.scrollIntoView({ behavior: "smooth", block: "center" });
                if (
                  typeof window !== "undefined" &&
                  window.innerWidth <= 1024
                ) {
                  setPanel(null);
                }
              }}
              onArticleNote={() => {
                setDraft(article.note?.body ?? "");
                setComposer("article");
              }}
              onEditThought={(mark) => {
                setSelection({
                  quote: mark.quote,
                  anchors: mark.anchors,
                  source: "mark",
                });
                setDraft(mark.note ?? "");
                setComposer("thought");
              }}
              onToggleHighlight={(mark) => {
                void performWrite(() =>
                  mark.has_highlight
                    ? removeHighlight(
                        article.entry.id,
                        mark.quote,
                        mark.anchors,
                      )
                    : saveHighlight(
                        article.entry.id,
                        mark.quote,
                        mark.anchors,
                        mark.color,
                        mark.style,
                      ),
                );
              }}
              onChangeColor={(mark, color) => {
                void performWrite(() =>
                  saveHighlight(
                    article.entry.id,
                    mark.quote,
                    mark.anchors,
                    color,
                    mark.style,
                  ),
                );
              }}
            />
          </>
        )}
      </div>
      {composer && (
        <Composer
          title={
            composer === "article"
              ? m.reader_article_note()
              : m.reader_write_thought()
          }
          value={draft}
          onChange={setDraft}
          busy={busy}
          error={writeError}
          onClose={() => setComposer(null)}
          onSubmit={() => void submitComposer()}
        />
      )}
      {aiOpen && (
        <ReaderAiWorkspace
          articleId={article.entry.id}
          articleTitle={article.entry.title || hostname}
          articleMarkdown={article.markdown}
          initialQuote={aiInitialQuote}
          onCopyText={writeClipboardText}
          onClose={() => setAiOpen(false)}
        />
      )}
    </div>
  );
}

function ReaderPanel({
  article,
  folders,
  tags,
  hostname,
  publishedDate,
  savedDate,
  readingMinutes,
  wordCount,
  scrollProgress,
  copiedLink,
  panel,
  onPanel,
  headings,
  onClose,
  onCopyLink,
  onLocate,
  onArticleNote,
  onEditThought,
  onToggleHighlight,
  onChangeColor,
}: {
  article: LibraryArticle;
  folders: NormalizedFolder[];
  tags: NormalizedTag[];
  hostname: string;
  publishedDate?: string;
  savedDate?: string;
  readingMinutes: number;
  wordCount: number;
  scrollProgress: number;
  copiedLink: boolean;
  panel: "info" | "notes" | "outline";
  onPanel: (panel: "info" | "notes" | "outline") => void;
  headings: Array<{ level: number; title: string; index: number }>;
  onClose: () => void;
  onCopyLink: () => void;
  onLocate: (index: number) => void;
  onArticleNote: () => void;
  onEditThought: (mark: Mark) => void;
  onToggleHighlight: (mark: Mark) => void;
  onChangeColor: (mark: Mark, color: MarkColor) => void;
}) {
  const notes = article.marks.filter((mark) => mark.has_highlight || mark.note);
  const highlightsCount = article.marks.filter(
    (mark) => mark.has_highlight,
  ).length;
  const thoughtsCount = article.marks.filter((mark) =>
    Boolean(mark.note?.trim()),
  ).length;
  const hasArticleNote = Boolean(article.note?.body?.trim());
  const progressPct = Math.round(
    Math.max(0, Math.min(1, scrollProgress)) * 100,
  );

  return (
    <aside className="reader-panel">
      <div className="reader-panel-head">
        <div className="reader-panel-tabs">
          <button
            className={panel === "info" ? "is-active" : ""}
            onClick={() => onPanel("info")}
            type="button"
          >
            <Info size={14} />
            {m.reader_info()}
          </button>
          <button
            className={panel === "notes" ? "is-active" : ""}
            onClick={() => onPanel("notes")}
            type="button"
          >
            <NotebookPen size={14} />
            {m.reader_notes()}
          </button>
          <button
            className={panel === "outline" ? "is-active" : ""}
            onClick={() => onPanel("outline")}
            type="button"
          >
            <List size={14} />
            {m.reader_outline()}
          </button>
        </div>
        <button
          type="button"
          className="icon-button"
          onClick={onClose}
          aria-label={m.library_close()}
        >
          <X size={16} />
        </button>
      </div>

      {panel === "info" && (
        <div className="reader-panel-body reader-info-body">
          <section className="reader-info-hero">
            {article.entry.cover_url && (
              <div className="reader-info-cover-wrap">
                <img
                  className="reader-info-cover"
                  src={article.entry.cover_url}
                  alt=""
                  loading="lazy"
                  decoding="async"
                />
              </div>
            )}
            <div className="reader-info-hero-copy">
              <h2 className="reader-info-title">
                {article.entry.title || m.library_untitled()}
              </h2>
              <div
                className="reader-info-statuses"
                aria-label={m.reader_info_status()}
              >
                <span
                  className={`reader-status-pill ${article.entry.is_read ? "is-read" : "is-unread"}`}
                >
                  {article.entry.is_read
                    ? m.reader_status_read()
                    : m.reader_status_unread()}
                </span>
                {article.entry.is_starred && (
                  <span className="reader-status-pill is-starred">
                    <Star size={11} fill="currentColor" aria-hidden="true" />
                    {m.reader_status_starred()}
                  </span>
                )}
                {article.entry.is_archived && (
                  <span className="reader-status-pill is-archived">
                    <Archive size={11} aria-hidden="true" />
                    {m.reader_status_archived()}
                  </span>
                )}
              </div>
            </div>
          </section>

          <section className="reader-info-card reader-info-progress">
            <div className="reader-info-progress-head">
              <span>{m.reader_info_progress()}</span>
              <strong>{progressPct}%</strong>
            </div>
            <div className="reader-info-progress-track" aria-hidden="true">
              <span style={{ width: `${progressPct}%` }} />
            </div>
          </section>

          <section className="reader-info-stats">
            <button
              type="button"
              className="reader-info-stat"
              onClick={() => onPanel("notes")}
            >
              <strong>{highlightsCount}</strong>
              <span>{m.reader_info_highlights()}</span>
            </button>
            <button
              type="button"
              className="reader-info-stat"
              onClick={() => onPanel("notes")}
            >
              <strong>{thoughtsCount}</strong>
              <span>{m.reader_info_thoughts()}</span>
            </button>
            <button
              type="button"
              className="reader-info-stat"
              onClick={onArticleNote}
            >
              <strong>
                {hasArticleNote
                  ? m.reader_info_note_saved()
                  : m.reader_info_note_empty()}
              </strong>
              <span>{m.reader_info_note()}</span>
            </button>
          </section>

          {article.entry.summary && (
            <section className="reader-info-section">
              <h3 className="reader-info-section-title">
                {m.reader_info_summary()}
              </h3>
              <p className="reader-info-summary-text">
                {article.entry.summary}
              </p>
            </section>
          )}

          <section className="reader-info-section">
            <h3 className="reader-info-section-title">
              {m.reader_info_details()}
            </h3>
            <dl className="reader-info-dl">
              <div className="reader-info-row">
                <dt>{m.reader_info_author()}</dt>
                <dd>
                  {article.entry.author || m.reader_info_author_unknown()}
                </dd>
              </div>
              {hostname && (
                <div className="reader-info-row">
                  <dt>{m.reader_source()}</dt>
                  <dd>{hostname}</dd>
                </div>
              )}
              {publishedDate && (
                <div className="reader-info-row">
                  <dt>{m.reader_info_published()}</dt>
                  <dd>{publishedDate}</dd>
                </div>
              )}
              {savedDate && (
                <div className="reader-info-row">
                  <dt>{m.reader_info_saved()}</dt>
                  <dd>{savedDate}</dd>
                </div>
              )}
              <div className="reader-info-row">
                <dt>{m.reader_info_words()}</dt>
                <dd>
                  {m.reader_info_words_value({
                    count: wordCount.toLocaleString(),
                  })}
                </dd>
              </div>
              <div className="reader-info-row">
                <dt>{m.reader_reading_time()}</dt>
                <dd>{m.reader_minutes({ minutes: String(readingMinutes) })}</dd>
              </div>
            </dl>
          </section>

          <section className="reader-info-section">
            <h3 className="reader-info-section-title">{m.reader_organize()}</h3>
            {folders.length > 0 || tags.length > 0 ? (
              <div className="reader-taxonomy">
                {folders.map((item) => (
                  <span
                    key={`if-${item.id}`}
                    className="library-chip library-chip-folder"
                  >
                    <Folder
                      size={11}
                      style={item.color ? { color: item.color } : undefined}
                      aria-hidden="true"
                    />
                    <span>{item.name}</span>
                  </span>
                ))}
                {tags.map((item) => (
                  <span
                    key={`it-${item.id}`}
                    className="library-chip library-chip-tag"
                  >
                    <Hash
                      size={11}
                      style={item.color ? { color: item.color } : undefined}
                      aria-hidden="true"
                    />
                    <span>{item.name}</span>
                  </span>
                ))}
              </div>
            ) : (
              <p className="reader-info-empty-copy">
                {m.reader_info_no_taxonomy()}
              </p>
            )}
          </section>

          <section className="reader-info-section">
            <h3 className="reader-info-section-title">
              {m.reader_info_original_url()}
            </h3>
            <div className="reader-info-url-box">
              <a
                href={article.entry.canonical_url}
                target="_blank"
                rel="noopener noreferrer"
                className="reader-info-url-text"
                title={article.entry.canonical_url}
              >
                {article.entry.canonical_url}
              </a>
              <div className="reader-info-url-actions">
                <button
                  type="button"
                  className="reader-info-url-btn"
                  onClick={onCopyLink}
                >
                  {copiedLink ? (
                    <Check size={13} aria-hidden="true" />
                  ) : (
                    <Copy size={13} aria-hidden="true" />
                  )}
                  <span>
                    {copiedLink ? m.reader_copied() : m.reader_copy()}
                  </span>
                </button>
                <a
                  href={article.entry.canonical_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="reader-info-url-btn"
                >
                  <ExternalLink size={13} aria-hidden="true" />
                  <span>{m.library_open_original()}</span>
                </a>
              </div>
            </div>
          </section>
        </div>
      )}

      {panel === "outline" && (
        <div className="reader-panel-body">
          {headings.length ? (
            headings.map((heading) => (
              <button
                className="outline-item"
                style={{ paddingLeft: `${12 + (heading.level - 1) * 16}px` }}
                key={heading.index}
                onClick={() => onLocate(heading.index)}
                type="button"
              >
                {heading.title}
              </button>
            ))
          ) : (
            <p className="empty-state">{m.reader_no_outline()}</p>
          )}
        </div>
      )}

      {panel === "notes" && (
        <div className="reader-panel-body">
          <button
            type="button"
            className="panel-note-action"
            onClick={onArticleNote}
          >
            <FileText size={16} />
            {m.reader_article_note()}
          </button>
          {notes.length ? (
            notes.map((note) => (
              <div className="reader-note-card" key={note.id}>
                <button
                  type="button"
                  className="reader-note-jump"
                  onClick={() => onLocate(note.anchors[0]?.block ?? 0)}
                >
                  <span className={`note-swatch note-swatch-${note.color}`} />
                  <span>
                    <strong>{note.quote}</strong>
                    {note.note && <small>{note.note}</small>}
                  </span>
                </button>
                <div className="reader-note-actions">
                  {(["pink", "purple", "blue", "green", "yellow"] as const).map(
                    (color) => (
                      <button
                        key={color}
                        type="button"
                        className={`color-dot color-dot-${color} ${note.color === color ? "is-selected" : ""}`}
                        aria-label={m.reader_color({ color })}
                        onClick={() => onChangeColor(note, color)}
                      />
                    ),
                  )}
                  <button
                    type="button"
                    className="reader-note-text-action"
                    onClick={() => onEditThought(note)}
                  >
                    {m.reader_edit()}
                  </button>
                  <button
                    type="button"
                    className="reader-note-text-action"
                    onClick={() => onToggleHighlight(note)}
                  >
                    {note.has_highlight
                      ? m.reader_remove_highlight()
                      : m.reader_restore_highlight()}
                  </button>
                </div>
              </div>
            ))
          ) : (
            <p className="empty-state">{m.reader_no_notes()}</p>
          )}
        </div>
      )}
    </aside>
  );
}

function Composer({
  title,
  value,
  onChange,
  onClose,
  onSubmit,
  busy,
  error,
}: {
  title: string;
  value: string;
  onChange: (value: string) => void;
  onClose: () => void;
  busy: boolean;
  error: unknown;
  onSubmit: () => void;
}) {
  return (
    <div
      className="composer-backdrop"
      role="presentation"
      onMouseDown={onClose}
    >
      <div
        className="composer"
        role="dialog"
        aria-modal="true"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className="composer-head">
          <strong>{title}</strong>
          <button
            type="button"
            className="icon-button"
            onClick={onClose}
            disabled={busy}
            aria-label={m.library_close()}
          >
            <X size={16} />
          </button>
        </div>
        <textarea
          autoFocus
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={m.reader_note_placeholder()}
        />
        {error != null && (
          <p className="form-notice" role="alert">
            {errorMessage(error)}
          </p>
        )}
        <div className="composer-actions">
          <button type="button" className="cta-secondary" onClick={onClose}>
            {m.library_cancel()}
          </button>
          <button
            type="button"
            className="cta-primary"
            onClick={onSubmit}
            disabled={busy}
          >
            {m.library_save()}
          </button>
        </div>
      </div>
    </div>
  );
}

function HighlightStyleGlyph({
  style,
  color,
}: {
  style: MarkStyle;
  color: string;
}) {
  if (style === "background") {
    return (
      <svg
        width="20"
        height="20"
        viewBox="0 0 20 20"
        fill="none"
        aria-hidden="true"
      >
        <rect
          x="2"
          y="3"
          width="16"
          height="14"
          rx="4"
          fill={color}
          fillOpacity="0.32"
        />
        <path
          d="M6.4 13.8L9.65 5.8H10.5L13.75 13.8M7.55 11.15H12.6"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  if (style === "underline") {
    return (
      <svg
        width="20"
        height="20"
        viewBox="0 0 20 20"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M6.4 12.6L9.65 4.8H10.5L13.75 12.6M7.55 10.05H12.6"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <line
          x1="3.5"
          y1="15.8"
          x2="16.5"
          y2="15.8"
          stroke={color}
          strokeWidth="2.1"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 20 20"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M6.4 12.4L9.65 4.6H10.5L13.75 12.4M7.55 9.85H12.6"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M3 15.8C4.1 14.5 5.2 14.5 6.3 15.8C7.4 17.1 8.5 17.1 9.6 15.8C10.7 14.5 11.8 14.5 12.9 15.8C14 17.1 15.1 17.1 16.2 15.8C16.6 15.3 17 15.1 17.3 15.1"
        stroke={color}
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
