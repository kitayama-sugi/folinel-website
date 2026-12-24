import {
  memo,
  useLayoutEffect,
  useState,
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
  type RefObject,
} from "react";
import type { Mark, MarkColor, MarkStyle } from "../api";
import {
  buildWavyPath,
  collectRangeLineRects,
  type HighlightLineRect,
} from "../highlightGeometry";
import { rangeForAnchor } from "./domAnchors";
import { MARK_COLORS, MARK_STYLES } from "./highlightPreferences";
import type { ReaderBlockMedia } from "./markdown";
import {
  createDirectVideoResource,
  isReaderVideoAnimation,
  resolvePlatformEmbed,
  resolveVideoSourcesForResources,
  type ReaderMediaIndex,
} from "./media";
import { ReaderLivePhoto } from "./ReaderLivePhoto";
import { ReaderVideo } from "./ReaderVideo";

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
    const mediaNodes = [
      ...container.querySelectorAll<HTMLElement>("[data-reader-media]"),
    ];
    for (const node of mediaNodes) {
      resizeObserver?.observe(node);
    }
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

function renderInlineMediaBlock(
  media: ReaderBlockMedia | undefined,
  mediaIndex: ReaderMediaIndex | undefined,
  onOpenLightbox?: (url: string, meta?: { alt?: string }) => void,
): ReactNode | null {
  if (!media) return null;

  let matched = mediaIndex?.resourceFor(media.url);
  if (!matched && mediaIndex && media.sourceUrls) {
    for (const url of media.sourceUrls) {
      matched = mediaIndex.resourceFor(url);
      if (matched) break;
    }
  }

  if (matched && mediaIndex) {
    if (matched.kind === "livePhoto") {
      const liveData = mediaIndex.resolveLivePhoto(matched);
      if (liveData) {
        return (
          <ReaderLivePhoto
            data={liveData}
            alt={media.alt}
            onOpenLightbox={onOpenLightbox}
          />
        );
      }
      return null;
    }
    if (matched.kind === "video" || isReaderVideoAnimation(matched)) {
      const sources = mediaIndex.resolveVideoSources(matched);
      const embed =
        matched.kind === "video"
          ? resolvePlatformEmbed(mediaIndex.canonicalUrl, mediaIndex.platformId)
          : undefined;
      return (
        <ReaderVideo
          media={matched}
          sources={sources}
          posterUrl={media.poster ?? mediaIndex.resolvePosterUrl(matched)}
          embed={embed}
          canonicalUrl={mediaIndex.canonicalUrl}
          caption={media.caption ?? media.alt}
        />
      );
    }
    return null;
  }

  if (media.kindHint === "video") {
    const resource = createDirectVideoResource(media.url, media.poster);
    if (media.sourceUrls && media.sourceUrls.length > 1 && resource.variants[0]) {
      resource.variants[0].backupUrls = media.sourceUrls.filter(
        (url) => url !== media.url,
      );
    }
    const sources = resolveVideoSourcesForResources(resource, []);
    const canonicalUrl = mediaIndex?.canonicalUrl ?? media.url;
    const embed = resolvePlatformEmbed(media.url, mediaIndex?.platformId);
    return (
      <ReaderVideo
        media={resource}
        sources={sources}
        posterUrl={media.poster ?? mediaIndex?.coverUrl}
        embed={embed}
        canonicalUrl={canonicalUrl}
        caption={media.caption ?? media.alt}
      />
    );
  }

  return null;
}

export const ReaderMarkdown = memo(function ReaderMarkdown({
  markdownRef,
  blocks,
  marks,
  markdown,
  layoutKey,
  mediaIndex,
  onOpenLightbox,
}: {
  markdownRef: RefObject<HTMLDivElement | null>;
  blocks: readonly { html: string; media?: ReaderBlockMedia }[];
  marks: Mark[];
  markdown: string;
  layoutKey: string;
  mediaIndex?: ReaderMediaIndex;
  onOpenLightbox?: (url: string, meta?: { alt?: string }) => void;
}) {
  const highlightOverlays = useHighlightOverlays(
    markdownRef,
    marks,
    markdown,
    layoutKey,
  );

  const handleMarkdownClick = (event: ReactMouseEvent<HTMLDivElement>) => {
    if (!onOpenLightbox) return;
    const target = event.target as HTMLElement | null;
    if (!target || target.tagName !== "IMG") return;
    if (target.closest("[data-reader-media]")) return;
    const img = target as HTMLImageElement;
    const src = img.getAttribute("src") || img.currentSrc;
    if (!src) return;
    const anchor = img.closest("a");
    if (anchor) {
      const href = anchor.getAttribute("href");
      if (href && href !== src && href !== img.currentSrc) {
        return;
      }
      event.preventDefault();
    }
    event.stopPropagation();
    onOpenLightbox(img.currentSrc || src, { alt: img.alt || undefined });
  };

  return (
    <div
      className="reader-markdown"
      ref={markdownRef}
      onClick={handleMarkdownClick}
    >
      {highlightOverlays.length > 0 && (
        <div className="reader-highlight-layer is-bg" aria-hidden="true">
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
      {blocks.map((block, index) => {
        const inlineMedia = renderInlineMediaBlock(
          block.media,
          mediaIndex,
          onOpenLightbox,
        );
        if (inlineMedia) {
          return (
            <div
              className="reader-block"
              data-reader-block={index}
              key={index}
            >
              {inlineMedia}
            </div>
          );
        }
        return (
          <div
            className="reader-block"
            data-reader-block={index}
            key={index}
            dangerouslySetInnerHTML={{ __html: block.html }}
          />
        );
      })}
      {highlightOverlays.length > 0 && (
        <div className="reader-highlight-layer is-lines" aria-hidden="true">
          {highlightOverlays.map((overlay) => {
            const showUnderline =
              overlay.hasHighlight && overlay.style === "underline";
            const showWavy = overlay.hasHighlight && overlay.style === "wavy";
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
                {overlay.hasThought && <span className="reader-hl-thought" />}
              </div>
            ));
          })}
        </div>
      )}
    </div>
  );
});
