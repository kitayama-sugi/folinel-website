import DOMPurify from "dompurify";
import { marked, type Token } from "marked";
import {
  Archive,
  Check,
  ChevronLeft,
  Copy,
  FileText,
  Highlighter,
  Info,
  List,
  MessageSquareText,
  NotebookPen,
  X,
} from "lucide-react";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type RefObject,
} from "react";
import { errorMessage } from "../../lib/api";
import { getSessionToken } from "../auth/session";
import {
  saveArticleNote,
  saveHighlight,
  saveReadingPosition,
  saveThought,
  setEntryFlag,
  type Anchor,
  type LibraryArticle,
  type Mark,
} from "./api";
import * as m from "../../paraglide/messages.js";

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
  return (element.textContent ?? "").replace(/\s+/g, " ");
}

function boundaryText(root: Element, container: Node, offset: number) {
  const range = document.createRange();
  range.setStart(root, 0);
  range.setEnd(container, offset);
  return range.toString().replace(/\s+/g, " ");
}

export function selectedAnchors(
  root: HTMLElement,
  range: Range,
): Anchor[] | undefined {
  const blocks = [...root.querySelectorAll<HTMLElement>("[data-reader-block]")];
  const anchors: Anchor[] = [];
  for (const [index, block] of blocks.entries()) {
    if (!range.intersectsNode(block)) continue;
    const intersection = document.createRange();
    intersection.selectNodeContents(block);
    if (intersection.compareBoundaryPoints(Range.START_TO_START, range) < 0)
      intersection.setStart(range.startContainer, range.startOffset);
    if (intersection.compareBoundaryPoints(Range.END_TO_END, range) > 0)
      intersection.setEnd(range.endContainer, range.endOffset);
    const text = normalizedText(block);
    const start = Math.min(
      text.length,
      boundaryText(block, intersection.startContainer, intersection.startOffset)
        .length,
    );
    const end = Math.min(
      text.length,
      boundaryText(block, intersection.endContainer, intersection.endOffset)
        .length,
    );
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

function useHighlightPaint(
  rootRef: RefObject<HTMLElement | null>,
  marks: Mark[],
  markdown: string,
) {
  useEffect(() => {
    const root = rootRef.current;
    if (
      !root ||
      typeof CSS === "undefined" ||
      !("highlights" in CSS) ||
      typeof Highlight === "undefined"
    )
      return;
    const ranges = new Map<string, Range[]>();
    const blocks = [
      ...root.querySelectorAll<HTMLElement>("[data-reader-block]"),
    ];
    for (const mark of marks) {
      for (const anchor of mark.anchors) {
        const range = rangeForAnchor(blocks[anchor.block]!, anchor);
        if (range) ranges.set(mark.id, [...(ranges.get(mark.id) ?? []), range]);
      }
    }
    const highlights = new Map<string, Highlight>();
    for (const mark of marks) {
      const rangesForMark = ranges.get(mark.id) ?? [];
      if (!rangesForMark.length) continue;
      const name = `lateron-${mark.color}`;
      const current = highlights.get(name) ?? new Highlight();
      if (mark.has_highlight)
        rangesForMark.forEach((range) => current.add(range));
      if (mark.note) {
        const thoughts = highlights.get("lateron-thought") ?? new Highlight();
        rangesForMark.forEach((range) => thoughts.add(range));
        highlights.set("lateron-thought", thoughts);
      }
      highlights.set(name, current);
    }
    if ("highlights" in CSS) {
      for (const name of [
        "pink",
        "purple",
        "blue",
        "green",
        "yellow",
        "thought",
      ]) {
        CSS.highlights.delete(`lateron-${name}`);
      }
      highlights.forEach((highlight, name) =>
        CSS.highlights.set(name, highlight),
      );
    }
    return () => {
      if ("highlights" in CSS) {
        highlights.forEach((_, name) => CSS.highlights.delete(name));
      }
    };
  }, [rootRef, marks, markdown]);
}

interface ReaderProps {
  article: LibraryArticle;
  onBack: () => void;
  onChanged: () => void;
}

export function LibraryReader({ article, onBack, onChanged }: ReaderProps) {
  const contentRef = useRef<HTMLElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const [panel, setPanel] = useState<"info" | "notes" | "outline" | null>(null);
  const [selection, setSelection] = useState<{
    quote: string;
    anchors: Anchor[];
  }>();
  const [composer, setComposer] = useState<"article" | "thought" | null>(null);
  const [draft, setDraft] = useState("");
  const markedRead = useRef(false);
  const restored = useRef(false);
  const mounted = useRef(true);
  const writing = useRef(false);
  const [busy, setBusy] = useState(false);
  const [writeError, setWriteError] = useState<unknown>();
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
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
  const blocks = useMemo(
    () => tokenBlocks(article.markdown),
    [article.markdown],
  );
  const headings = blocks.flatMap((block, index) =>
    block.heading ? [{ ...block.heading, index }] : [],
  );
  useHighlightPaint(contentRef, article.marks, article.markdown);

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
    const token = getSessionToken();
    let timer: number | undefined;
    const onScroll = () => {
      const progress =
        scroll.scrollHeight <= scroll.clientHeight
          ? 1
          : scroll.scrollTop / (scroll.scrollHeight - scroll.clientHeight);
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

  function handleSelection() {
    const current = window.getSelection();
    if (
      !current ||
      current.isCollapsed ||
      !current.rangeCount ||
      !contentRef.current
    )
      return;
    const range = current.getRangeAt(0);
    if (!contentRef.current.contains(range.commonAncestorContainer)) return;
    const anchors = selectedAnchors(contentRef.current, range);
    if (!anchors) return;
    setSelection({
      quote: anchors
        .map((anchor) => anchor.text.slice(anchor.start, anchor.end))
        .join(""),
      anchors,
    });
  }

  async function writeMark(kind: "highlight" | "thought") {
    if (!selection) return;
    if (kind === "highlight") {
      if (
        await performWrite(() =>
          saveHighlight(article.entry.id, selection.quote, selection.anchors),
        )
      )
        setSelection(undefined);
    } else {
      setDraft("");
      setComposer("thought");
    }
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
      setSelection(undefined);
    }
  }

  const source = new URL(article.entry.canonical_url);
  const published = article.metadata.publishedAt;
  const date =
    typeof published === "string"
      ? published
      : new Date(article.entry.saved_at * 1000).toLocaleDateString();

  return (
    <div className="library-reader">
      <header className="reader-toolbar">
        <button
          className="icon-button"
          type="button"
          onClick={onBack}
          aria-label={m.library_back()}
        >
          <ChevronLeft size={19} />
        </button>
        <div className="reader-toolbar-title">
          <strong>{article.entry.title || m.library_untitled()}</strong>
          <span>{source.hostname}</span>
        </div>
        <div className="reader-toolbar-actions">
          <button
            className="icon-button"
            type="button"
            onClick={() => setPanel(panel === "outline" ? null : "outline")}
            aria-label={m.reader_outline()}
          >
            <List size={17} />
          </button>
          <button
            className="icon-button"
            type="button"
            onClick={() => setPanel(panel === "notes" ? null : "notes")}
            aria-label={m.reader_notes()}
          >
            <NotebookPen size={17} />
          </button>
          <button
            className={`icon-button ${article.entry.is_read ? "is-active" : ""}`}
            type="button"
            disabled={busy}
            onClick={() =>
              void performWrite(() =>
                setEntryFlag(
                  article.entry.id,
                  "is_read",
                  !article.entry.is_read,
                ),
              )
            }
            aria-label={m.library_mark_read()}
          >
            <Check size={17} />
          </button>
          <button
            className={`icon-button ${article.entry.is_archived ? "is-active" : ""}`}
            type="button"
            disabled={busy}
            onClick={() =>
              void performWrite(() =>
                setEntryFlag(
                  article.entry.id,
                  "is_archived",
                  !article.entry.is_archived,
                ),
              )
            }
            aria-label={m.library_archive()}
          >
            <Archive size={17} />
          </button>
          <button
            className="icon-button"
            type="button"
            onClick={() => {
              setDraft(article.note?.body ?? "");
              setComposer("article");
            }}
            aria-label={m.reader_article_note()}
          >
            <FileText size={17} />
          </button>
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
          onMouseUp={handleSelection}
        >
          <article className="reader-article" ref={contentRef}>
            <header className="reader-article-header">
              <h1>{article.entry.title}</h1>
              <div className="reader-byline">
                <span>{article.entry.author || source.hostname}</span>
                <span>{date}</span>
              </div>
              {article.entry.summary && (
                <p className="reader-summary">{article.entry.summary}</p>
              )}
            </header>
            <div className="reader-markdown">
              {blocks.map((block, index) => (
                <div
                  className="reader-block"
                  data-reader-block={index}
                  key={index}
                  dangerouslySetInnerHTML={{ __html: block.html }}
                />
              ))}
            </div>
          </article>
          {selection && (
            <div className="selection-actions" role="toolbar">
              <button
                type="button"
                disabled={busy}
                onClick={() => void writeMark("highlight")}
              >
                <Highlighter size={15} />
                {m.reader_highlight()}
              </button>
              <button type="button" onClick={() => void writeMark("thought")}>
                <MessageSquareText size={15} />
                {m.reader_write_thought()}
              </button>
              <button
                type="button"
                onClick={() =>
                  void navigator.clipboard
                    ?.writeText(selection.quote)
                    .catch(setWriteError)
                }
              >
                <Copy size={15} />
                {m.reader_copy()}
              </button>
            </div>
          )}
        </div>
        {panel && (
          <ReaderPanel
            article={article}
            panel={panel}
            onPanel={setPanel}
            headings={headings}
            onClose={() => setPanel(null)}
            onLocate={(index) => {
              contentRef.current
                ?.querySelector(`[data-reader-block="${index}"]`)
                ?.scrollIntoView({ behavior: "smooth", block: "center" });
            }}
            onArticleNote={() => {
              setDraft(article.note?.body ?? "");
              setComposer("article");
            }}
          />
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
    </div>
  );
}

function ReaderPanel({
  article,
  panel,
  onPanel,
  headings,
  onClose,
  onLocate,
  onArticleNote,
}: {
  article: LibraryArticle;
  panel: "info" | "notes" | "outline";
  onPanel: (panel: "info" | "notes" | "outline") => void;
  headings: Array<{ level: number; title: string; index: number }>;
  onClose: () => void;
  onLocate: (index: number) => void;
  onArticleNote: () => void;
}) {
  const notes = article.marks.filter((mark) => mark.has_highlight || mark.note);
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
        <div className="reader-panel-body">
          <h2>{m.reader_information()}</h2>
          <dl>
            <dt>{m.reader_source()}</dt>
            <dd>{new URL(article.entry.canonical_url).hostname}</dd>
            <dt>{m.reader_reading_time()}</dt>
            <dd>
              {m.reader_minutes({
                minutes: String(
                  Math.max(1, Math.ceil(article.markdown.length / 500)),
                ),
              })}
            </dd>
            <dt>{m.reader_highlights_count()}</dt>
            <dd>{notes.length}</dd>
          </dl>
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
              <button
                type="button"
                className="reader-note-card"
                key={note.id}
                onClick={() => onLocate(note.anchors[0]?.block ?? 0)}
              >
                <span className={`note-swatch note-swatch-${note.color}`} />{" "}
                <span>
                  <strong>{note.quote}</strong>
                  {note.note && <small>{note.note}</small>}
                </span>
              </button>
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
