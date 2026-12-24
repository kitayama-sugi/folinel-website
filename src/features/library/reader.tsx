import {
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  CloudOff,
  Folder,
  Hash,
  PanelRight,
  RefreshCw,
  Sparkles,
  Type,
} from "lucide-react";
import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { errorMessage } from "../../lib/api";
import {
  removeHighlight,
  saveArticleNote,
  saveHighlight,
  saveThought,
  setEntryFlag,
  type Anchor,
  type LibraryArticle,
} from "./api";
import {
  articleHostname,
  estimateReadingStats,
  type NormalizedFolder,
  type NormalizedTag,
} from "./model";
import * as m from "../../paraglide/messages.js";
import { appearanceCssVars } from "./preferences";
import { useReadingAppearance } from "./ReadingAppearanceControls";
import type { PreferencesTab } from "./PreferencesModal";
import { findMarkAtPoint } from "./selection";
import { matchesAnnotation } from "./selection/marks";
import { AiAccount, AiPendingDialog } from "./ai/AiAccount";
import {
  useReaderSelection,
  type CustomSelectionPayload,
  type SelectionSource,
} from "./useReaderSelection";
import { ReaderPanel } from "./reader/ReaderPanel";
import { Composer } from "./reader/Composer";
import { collectInlineMediaUrls, tokenBlocks } from "./reader/markdown";
import {
  rangeForAnchor,
  selectedAnchors,
  selectionAnchorKey,
} from "./reader/domAnchors";
import { createReaderMediaIndex } from "./reader/media";
import {
  collectReaderLightboxItems,
  findLightboxItemIndex,
  ReaderImageLightbox,
  type ReaderLightboxItem,
} from "./reader/ReaderImageLightbox";
import { ReaderMarkdown } from "./reader/ReaderMarkdown";
import { ReaderMediaSection } from "./reader/ReaderMediaSection";
import { SelectionActions } from "./reader/SelectionActions";
import { useSelectionTranslation } from "./reader/useSelectionTranslation";
import { useReaderHighlights } from "./reader/useReaderHighlights";
import { ReaderMenus, type ReaderToolbarMenu } from "./reader/ReaderMenus";
import { useReadingProgress } from "./reader/useReadingProgress";
import { useArticleBody } from "./reader/useArticleBody";

export { rangeForAnchor, selectedAnchors };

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

export interface ReaderAdjacentArticle {
  id: string;
  title: string;
}

interface ReaderProps {
  article: LibraryArticle;
  refreshNotice?: ReactNode;
  folders?: NormalizedFolder[];
  tags?: NormalizedTag[];
  allFolders?: NormalizedFolder[];
  allTags?: NormalizedTag[];
  prevArticle?: ReaderAdjacentArticle;
  nextArticle?: ReaderAdjacentArticle;
  preferencesOpen?: boolean;
  onOpenPreferences?: (tab?: PreferencesTab) => void;
  onSelectArticle?: (entryId: string) => void;
  onBack: () => void;
  onChanged: () => void;
}

const ReaderAiWorkspace = lazy(async () => ({
  default: (await import("./ReaderAiWorkspace")).ReaderAiWorkspace,
}));

export function LibraryReader({
  article,
  refreshNotice,
  folders = [],
  tags = [],
  allFolders = [],
  allTags = [],
  prevArticle,
  nextArticle,
  preferencesOpen = false,
  onOpenPreferences,
  onSelectArticle,
  onBack,
  onChanged,
}: ReaderProps) {
  const contentRef = useRef<HTMLElement>(null);
  const markdownRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const selectionMenuRef = useRef<HTMLDivElement>(null);
  const { appearance, updateAppearance } = useReadingAppearance();
  const [openMenu, setOpenMenu] = useState<ReaderToolbarMenu>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedSelection, setCopiedSelection] = useState(false);
  const [panel, setPanel] = useState<"info" | "notes" | "outline" | null>(null);
  const [lastPanel, setLastPanel] = useState<"info" | "notes" | "outline">(
    "info",
  );
  const [selection, setSelection] = useState<CustomSelectionPayload>();
  const [composer, setComposer] = useState<"article" | "thought" | null>(null);
  const [aiOpen, setAiOpen] = useState(false);
  const [aiInitialQuote, setAiInitialQuote] = useState("");
  const [draft, setDraft] = useState("");
  const [lightbox, setLightbox] = useState<{
    items: readonly ReaderLightboxItem[];
    index: number;
  } | null>(null);
  const markedRead = useRef(false);
  const mounted = useRef(true);
  const writing = useRef(false);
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

  const body = useArticleBody(article);
  const mediaIndex = useMemo(
    () =>
      createReaderMediaIndex(
        article.metadata,
        article.entry.canonical_url,
        article.entry.cover_url,
      ),
    [article.entry.canonical_url, article.entry.cover_url, article.metadata],
  );
  const blocks = useMemo(
    () => tokenBlocks(body.markdown, mediaIndex.canonicalUrl),
    [body.markdown, mediaIndex.canonicalUrl],
  );
  const inlineMediaUrls = useMemo(
    () => collectInlineMediaUrls(blocks),
    [blocks],
  );
  const lightboxItems = useMemo(
    () => collectReaderLightboxItems(blocks, mediaIndex, inlineMediaUrls),
    [blocks, inlineMediaUrls, mediaIndex],
  );

  useEffect(() => {
    setLightbox(null);
  }, [article.entry.id]);

  const openLightbox = useCallback(
    (url: string, meta?: { alt?: string }) => {
      const index = findLightboxItemIndex(
        lightboxItems,
        url,
        mediaIndex.canonicalUrl,
      );
      if (index >= 0) {
        setLightbox({ items: lightboxItems, index });
        return;
      }
      setLightbox({
        items: [{ id: `ad-hoc-${url}`, src: url, alt: meta?.alt }],
        index: 0,
      });
    },
    [lightboxItems, mediaIndex.canonicalUrl],
  );

  const headings = useMemo(
    () =>
      blocks.flatMap((block, index) =>
        block.heading ? [{ ...block.heading, index }] : [],
      ),
    [blocks],
  );
  const highlightLayoutKey = `${appearance.font}:${appearance.size}:${appearance.lineHeight}:${appearance.width}:${panel ?? ""}:${aiOpen ? "ai" : "no"}`;
  useEffect(() => {
    if (!article.entry.is_read && !markedRead.current) {
      markedRead.current = true;
      void performWrite(() => setEntryFlag(article.entry.id, "is_read", true));
    }
  }, [article.entry.id, article.entry.is_read, performWrite]);

  const {
    scrollProgress,
    titleReveal,
    mobileDockVisible,
    setMobileDockVisible,
  } = useReadingProgress({
    entryId: article.entry.id,
    savedProgress: article.position?.progress,
    blocks,
    ready: body.isReady,
    scrollRef,
    markdownRef,
    mounted,
    setWriteError,
  });

  const selectionKey = useMemo(
    () => (selection ? selectionAnchorKey(selection.anchors) : ""),
    [selection],
  );
  const translator = useSelectionTranslation(
    selection,
    selectionKey,
    article.entry.title,
    writeClipboardText,
  );
  const { translation, closeTranslation } = translator;

  const {
    effectiveMarks,
    activeMark,
    activeThoughtText,
    activeHighlightColor,
    activeHighlightStyle,
    isSelectionHighlighted,
    selectHighlightStyle,
    clearOptimisticHighlight,
    toggleHighlightSelection,
    updateHighlightAppearance,
  } = useReaderHighlights({
    entryId: article.entry.id,
    marks: article.marks,
    selection,
    selectionKey,
    onChanged,
    setWriteError,
    clearSelectionRef,
    mounted,
  });

  const copySelectionText = useCallback((quote: string) => {
    void writeClipboardText(quote).then((ok) => {
      if (ok && mounted.current) setCopiedSelection(true);
    });
  }, []);

  const handleContentTap = useCallback(
    (clientX: number, clientY: number) => {
      const root = contentRef.current;
      if (!root || composer !== null || aiOpen || preferencesOpen || lightbox !== null)
        return false;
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
      if (selection && matchesAnnotation(hit, selection)) {
        clearSelectionRef.current();
        return true;
      }
      selectHighlightStyle(hit);
      return selectAnchorsRef.current(hit.anchors, "mark");
    },
    [
      aiOpen,
      composer,
      effectiveMarks,
      lightbox,
      preferencesOpen,
      selectHighlightStyle,
      selection,
    ],
  );

  const appearanceLayoutKey = `${appearance.font}:${appearance.size}:${appearance.lineHeight}:${appearance.width}:${panel ?? ""}:${isSelectionHighlighted ? "hl" : "raw"}:${activeThoughtText ? "th" : "no"}:${translation.open ? "tr" : "no"}`;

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
    disabled:
      !body.isReady ||
      composer !== null ||
      aiOpen ||
      preferencesOpen ||
      lightbox !== null,
    suppressSelectionPaint: isSelectionHighlighted,
    computeAnchors: selectedAnchors,
    onSelectionChange: (next) => {
      setSelection(next);
      if (!next) {
        setCopiedSelection(false);
        clearOptimisticHighlight();
        closeTranslation();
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

  function openThoughtComposer(prefill?: string) {
    if (!selection) return;
    closeTranslation();
    if (prefill !== undefined) {
      const existing = activeMark?.note?.trim() ?? "";
      setDraft(existing ? `${existing}\n\n${prefill}` : prefill);
    } else {
      setDraft(activeMark?.note ?? "");
    }
    setComposer("thought");
  }

  function openAiPanel(quote?: string) {
    setOpenMenu(null);
    closeTranslation();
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
  const { readingMinutes, wordCount } = useMemo(
    () => estimateReadingStats(body.markdown),
    [body.markdown],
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
          <ReaderMenus
            article={article}
            folders={folders}
            tags={tags}
            allFolders={allFolders}
            allTags={allTags}
            openMenu={openMenu}
            setOpenMenu={setOpenMenu}
            toggleToolbarMenu={toggleToolbarMenu}
            appearance={appearance}
            updateAppearance={updateAppearance}
            busy={busy}
            performWrite={performWrite}
            copiedLink={copiedLink}
            copyOriginalUrl={copyOriginalUrl}
          />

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

      {refreshNotice}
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
                "a, button, input, textarea, select, label, [data-reader-selection-ui], [data-reader-media], video, audio, iframe, img",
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
                {body.isReady && (
                  <span>
                    {m.reader_minutes({ minutes: String(readingMinutes) })}
                  </span>
                )}
              </div>
              {article.entry.summary && (
                <p className="reader-summary">{article.entry.summary}</p>
              )}
            </header>
            {body.isLoading ? (
              <div
                className="reader-body-skeleton"
                role="status"
                aria-label={m.reader_body_loading()}
              >
                <div className="skeleton-line" style={{ width: "92%", height: 14 }} />
                <div className="skeleton-line" style={{ width: "100%", height: 14 }} />
                <div className="skeleton-line" style={{ width: "86%", height: 14 }} />
                <div className="reader-body-skeleton-gap" />
                <div className="skeleton-line" style={{ width: "96%", height: 14 }} />
                <div className="skeleton-line" style={{ width: "89%", height: 14 }} />
                <div className="skeleton-line" style={{ width: "74%", height: 14 }} />
                <div className="reader-body-skeleton-gap" />
                <div className="skeleton-line" style={{ width: "94%", height: 14 }} />
                <div className="skeleton-line" style={{ width: "82%", height: 14 }} />
              </div>
            ) : body.error != null ? (
              <div className="reader-body-error" role="alert">
                <div className="reader-body-error-head">
                  <CloudOff size={16} aria-hidden="true" />
                  <span>{m.reader_body_load_failed()}</span>
                </div>
                <p className="reader-body-error-desc">
                  {errorMessage(body.error)}
                </p>
                <button
                  type="button"
                  className="cta-secondary cta-sm"
                  disabled={body.isFetching}
                  onClick={body.retry}
                >
                  <RefreshCw
                    size={14}
                    className={body.isFetching ? "is-spinning" : ""}
                    aria-hidden="true"
                  />
                  {m.account_reload()}
                </button>
              </div>
            ) : (
              <>
                <ReaderMarkdown
                  markdownRef={markdownRef}
                  blocks={blocks}
                  marks={effectiveMarks}
                  markdown={body.markdown}
                  layoutKey={highlightLayoutKey}
                  mediaIndex={mediaIndex}
                  onOpenLightbox={openLightbox}
                />
                <ReaderMediaSection
                  mediaIndex={mediaIndex}
                  inlineUrls={inlineMediaUrls}
                  entryKind={article.entry.kind}
                  onOpenLightbox={openLightbox}
                />
              </>
            )}
          </article>
          {selectionVisuals &&
            !composer &&
            !aiOpen &&
            !preferencesOpen &&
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
            !preferencesOpen &&
            !isSelecting &&
            selectionVisuals && (
              <SelectionActions
                selectionMenuRef={selectionMenuRef}
                floatingMenu={floatingMenu}
                quote={selection.quote}
                activeThoughtText={activeThoughtText}
                isSelectionHighlighted={isSelectionHighlighted}
                activeHighlightColor={activeHighlightColor}
                activeHighlightStyle={activeHighlightStyle}
                copiedSelection={copiedSelection}
                translator={translator}
                openThoughtComposer={openThoughtComposer}
                openAiPanel={openAiPanel}
                onOpenPreferences={onOpenPreferences}
                copySelectionText={copySelectionText}
                toggleHighlightSelection={toggleHighlightSelection}
                updateHighlightAppearance={updateHighlightAppearance}
              />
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
        <AiAccount onClose={() => setAiOpen(false)}>
          <Suspense
            fallback={
              <AiPendingDialog onClose={() => setAiOpen(false)}>
                <span role="status">{m.library_loading()}</span>
              </AiPendingDialog>
            }
          >
            <ReaderAiWorkspace
              articleId={article.entry.id}
              articleTitle={article.entry.title || hostname}
              articleMarkdown={body.markdown}
              initialQuote={aiInitialQuote}
              onCopyText={writeClipboardText}
              onClose={() => setAiOpen(false)}
            />
          </Suspense>
        </AiAccount>
      )}
      <ReaderImageLightbox
        items={lightbox?.items ?? []}
        activeIndex={lightbox ? lightbox.index : null}
        onChangeIndex={(nextIndex) =>
          setLightbox((current) =>
            current ? { ...current, index: nextIndex } : null,
          )
        }
        onClose={() => setLightbox(null)}
      />
    </div>
  );
}
