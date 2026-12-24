import {
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  RotateCcw,
  RotateCw,
  Volume2,
  VolumeX,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type WheelEvent as ReactWheelEvent,
} from "react";
import { createPortal } from "react-dom";
import * as m from "../../../paraglide/messages.js";
import { useBodyScrollLock } from "../useBodyScrollLock";
import {
  isHlsSource,
  isReaderVideoAnimation,
  normalizeMediaUrl,
  type ReaderLivePhotoData,
  type ReaderMediaIndex,
} from "./media";
import type { ReaderBlockMedia, ReaderInlineImage } from "./markdown";
import { useLiveAutoplay } from "./mediaPreferences";
import { LivePhotoIcon, LiveTriangleIcon } from "./ReaderLivePhoto";

export interface ReaderLightboxItem {
  id: string;
  src: string;
  backupUrls?: string[];
  alt?: string;
  caption?: string;
  livePhoto?: ReaderLivePhotoData;
}

function extractHtmlImgAttr(tag: string, name: string): string | undefined {
  const pattern =
    "\\b" + name + "\\s*=\\s*(?:\"([^\"]*)\"|'([^']*)'|([^\\s\"'=<>]+))";
  const match = tag.match(new RegExp(pattern, "i"));
  const raw = match?.[1] ?? match?.[2] ?? match?.[3];
  if (!raw) return undefined;
  return raw
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .trim();
}

export function collectReaderLightboxItems(
  blocks: readonly {
    html: string;
    media?: ReaderBlockMedia;
    inlineImages?: readonly ReaderInlineImage[];
  }[],
  mediaIndex: ReaderMediaIndex,
  inlineUrls: ReadonlySet<string>,
): ReaderLightboxItem[] {
  const items: ReaderLightboxItem[] = [];
  const seenByUrl = new Map<string, number>();

  const addItem = (candidate: ReaderLightboxItem) => {
    const key =
      normalizeMediaUrl(candidate.src, mediaIndex.canonicalUrl) ?? candidate.src;
    if (!key) return;
    const existingIndex = seenByUrl.get(key);
    if (existingIndex !== undefined) {
      const existing = items[existingIndex]!;
      if (!existing.livePhoto && candidate.livePhoto) {
        items[existingIndex] = { ...existing, livePhoto: candidate.livePhoto };
      }
      return;
    }
    seenByUrl.set(key, items.length);
    for (const backup of candidate.backupUrls ?? []) {
      const normalizedBackup = normalizeMediaUrl(backup, mediaIndex.canonicalUrl);
      if (normalizedBackup && !seenByUrl.has(normalizedBackup)) {
        seenByUrl.set(normalizedBackup, items.length);
      }
    }
    items.push(candidate);
  };

  blocks.forEach((block, blockIndex) => {
    if (block.media) {
      const matched = mediaIndex.resourceFor(block.media.url);
      if (matched?.kind === "livePhoto") {
        const liveData = mediaIndex.resolveLivePhoto(matched);
        if (liveData) {
          addItem({
            id: `block-${blockIndex}-live`,
            src: liveData.stillUrl,
            backupUrls: liveData.stillBackupUrls,
            alt: block.media.alt,
            caption: block.media.caption,
            livePhoto: liveData,
          });
          return;
        }
      }
      if (
        matched?.kind === "video" ||
        (matched && isReaderVideoAnimation(matched)) ||
        block.media.kindHint === "video"
      ) {
        return;
      }
      addItem({
        id: `block-${blockIndex}-img`,
        src: block.media.url,
        backupUrls: matched?.variants[0]?.backupUrls,
        alt: block.media.alt,
        caption: block.media.caption,
      });
      return;
    }

    if (block.inlineImages && block.inlineImages.length > 0) {
      block.inlineImages.forEach((img, imgIndex) => {
        const matched = mediaIndex.resourceFor(img.url);
        if (
          matched?.kind === "video" ||
          (matched && isReaderVideoAnimation(matched))
        ) {
          return;
        }
        const liveData =
          matched?.kind === "livePhoto"
            ? mediaIndex.resolveLivePhoto(matched)
            : undefined;
        addItem({
          id: `block-${blockIndex}-inline-${imgIndex}`,
          src: liveData?.stillUrl ?? img.url,
          backupUrls:
            liveData?.stillBackupUrls ?? matched?.variants[0]?.backupUrls,
          alt: img.alt,
          caption: img.title,
          livePhoto: liveData,
        });
      });
      return;
    }

    if (!block.html) return;
    let imgIndex = 0;
    for (const match of block.html.matchAll(/<img\b[^>]*>/gi)) {
      const tag = match[0];
      const rawSrc = extractHtmlImgAttr(tag, "src");
      const resolved = normalizeMediaUrl(rawSrc, mediaIndex.canonicalUrl);
      if (!resolved) continue;
      const matched = mediaIndex.resourceFor(resolved);
      const liveData =
        matched?.kind === "livePhoto"
          ? mediaIndex.resolveLivePhoto(matched)
          : undefined;
      addItem({
        id: `block-${blockIndex}-html-${imgIndex++}`,
        src: liveData?.stillUrl ?? resolved,
        backupUrls:
          liveData?.stillBackupUrls ?? matched?.variants[0]?.backupUrls,
        alt: extractHtmlImgAttr(tag, "alt"),
        caption: extractHtmlImgAttr(tag, "title"),
        livePhoto: liveData,
      });
    }
  });

  const trailing = mediaIndex.trailingMedia(inlineUrls);
  trailing.forEach((resource, index) => {
    if (resource.kind === "livePhoto") {
      const liveData = mediaIndex.resolveLivePhoto(resource);
      if (liveData) {
        addItem({
          id: `trailing-${index}-live`,
          src: liveData.stillUrl,
          backupUrls: liveData.stillBackupUrls,
          livePhoto: liveData,
        });
        return;
      }
    }
    if (
      resource.kind === "image" ||
      (resource.kind === "animation" && !isReaderVideoAnimation(resource))
    ) {
      const primary = resource.variants[0];
      if (primary?.url) {
        addItem({
          id: `trailing-${index}-img`,
          src: primary.url,
          backupUrls: primary.backupUrls,
        });
      }
    }
  });

  return items;
}

export function findLightboxItemIndex(
  items: readonly ReaderLightboxItem[],
  targetUrl: string,
  baseUrl?: string,
): number {
  const normalizedTarget = normalizeMediaUrl(targetUrl, baseUrl) ?? targetUrl;
  return items.findIndex((item) => {
    const normalizedSrc = normalizeMediaUrl(item.src, baseUrl) ?? item.src;
    if (normalizedSrc === normalizedTarget || item.src === targetUrl) {
      return true;
    }
    return (item.backupUrls ?? []).some((backup) => {
      const normalizedBackup = normalizeMediaUrl(backup, baseUrl) ?? backup;
      return normalizedBackup === normalizedTarget || backup === targetUrl;
    });
  });
}

interface ReaderImageLightboxProps {
  items: readonly ReaderLightboxItem[];
  activeIndex: number | null;
  onChangeIndex: (index: number) => void;
  onClose: () => void;
}

const MIN_SCALE = 0.5;
const MAX_SCALE = 4;

function clampScale(value: number): number {
  return Math.min(MAX_SCALE, Math.max(MIN_SCALE, Math.round(value * 100) / 100));
}

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || !window.matchMedia) return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function inferDownloadName(src: string): string {
  if (src.startsWith("data:image/")) {
    const extMatch = src.match(/^data:image\/([a-z0-9+.-]+);/i);
    const ext = extMatch?.[1]?.replace("svg+xml", "svg") ?? "png";
    return `lateron-image.${ext}`;
  }
  try {
    const parsed = new URL(src);
    const segment = parsed.pathname.split("/").filter(Boolean).pop();
    if (segment && /\.[a-z0-9]{2,5}$/i.test(segment)) {
      return decodeURIComponent(segment);
    }
  } catch {
    // Ignore URL parse error.
  }
  return "lateron-image.jpg";
}

async function triggerImageDownload(src: string): Promise<void> {
  const filename = inferDownloadName(src);
  if (src.startsWith("data:") || src.startsWith("blob:")) {
    const link = document.createElement("a");
    link.href = src;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    return;
  }

  try {
    const response = await fetch(src, { mode: "cors", credentials: "omit" });
    if (response.ok) {
      const blob = await response.blob();
      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = objectUrl;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);
      return;
    }
  } catch {
    // Cross-origin without CORS headers: fall back to direct link/open.
  }

  const link = document.createElement("a");
  link.href = src;
  link.download = filename;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export function ReaderImageLightbox({
  items,
  activeIndex,
  onChangeIndex,
  onClose,
}: ReaderImageLightboxProps) {
  const open =
    activeIndex !== null && activeIndex >= 0 && activeIndex < items.length;
  const item = open ? items[activeIndex] : undefined;

  useBodyScrollLock(open);

  const [liveAutoplay, setLiveAutoplay] = useLiveAutoplay();
  const [scale, setScale] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const [stillIndex, setStillIndex] = useState(0);

  // Live Photo playback state inside lightbox
  const [videoIndex, setVideoIndex] = useState(0);
  const [livePlaying, setLivePlaying] = useState(false);
  const [livePlayToken, setLivePlayToken] = useState(0);
  const [liveVideoReady, setLiveVideoReady] = useState(false);
  const [liveMuted, setLiveMuted] = useState(true);
  const [liveMenuOpen, setLiveMenuOpen] = useState(false);
  const [liveUnavailable, setLiveUnavailable] = useState(false);

  const videoRef = useRef<HTMLVideoElement>(null);
  const hlsRef = useRef<{ destroy(): void } | null>(null);
  const liveMenuAnchorRef = useRef<HTMLDivElement>(null);
  const dragStateRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
    moved: boolean;
    mode: "pan" | "swipe";
  } | null>(null);
  const suppressBackdropCloseRef = useRef(false);

  const stillUrls = useMemo(() => {
    if (!item) return [];
    const seen = new Set<string>();
    const out: string[] = [];
    for (const url of [item.src, ...(item.backupUrls ?? [])]) {
      if (url && !seen.has(url)) {
        seen.add(url);
        out.push(url);
      }
    }
    return out;
  }, [item]);

  const availableLiveVideos = useMemo(
    () =>
      (item?.livePhoto?.videoSources ?? []).filter((source) => !source.isExpired),
    [item?.livePhoto?.videoSources],
  );

  const activeStillUrl = stillUrls[stillIndex] ?? item?.src ?? "";
  const activeLiveVideo = availableLiveVideos[videoIndex];
  const activeLiveVideoUrl = activeLiveVideo?.url;
  const activeLiveIsHls = Boolean(
    activeLiveVideo && isHlsSource(activeLiveVideo),
  );
  const hasPlayableLive = Boolean(
    item?.livePhoto && activeLiveVideoUrl && !liveUnavailable,
  );

  const stopLive = useCallback(() => {
    setLivePlaying(false);
    setLiveVideoReady(false);
    const video = videoRef.current;
    if (video) {
      video.pause();
      try {
        video.currentTime = 0;
      } catch {
        // Ignore seek error before metadata.
      }
    }
  }, []);

  const triggerLivePlay = useCallback(() => {
    setLivePlaying(true);
    setLivePlayToken((token) => token + 1);
  }, []);

  const resetTransform = useCallback(() => {
    setScale(1);
    setRotation(0);
    setOffset({ x: 0, y: 0 });
  }, []);

  // Reset transform & Live Photo state when opening or changing slides.
  useEffect(() => {
    if (!open || !item) {
      stopLive();
      setLiveMenuOpen(false);
      return;
    }
    setScale(1);
    setRotation(0);
    setOffset({ x: 0, y: 0 });
    setStillIndex(0);
    setVideoIndex(0);
    setLiveMenuOpen(false);
    setLiveVideoReady(false);
    const hasVideo = availableLiveVideos.length > 0;
    setLiveUnavailable(!hasVideo);
    if (hasVideo && liveAutoplay && !prefersReducedMotion()) {
      setLivePlaying(true);
      setLivePlayToken((token) => token + 1);
    } else {
      setLivePlaying(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, activeIndex, item?.id]);

  const handleLiveVideoError = useCallback(() => {
    if (videoIndex + 1 < availableLiveVideos.length) {
      setVideoIndex((current) => current + 1);
      return;
    }
    setLiveUnavailable(true);
    setLivePlaying(false);
    setLiveVideoReady(false);
  }, [availableLiveVideos.length, videoIndex]);

  // Attach & play Live Photo companion video inside lightbox.
  useEffect(() => {
    if (!open || !livePlaying || livePlayToken === 0 || !activeLiveVideoUrl) {
      return;
    }
    const video = videoRef.current;
    if (!video) return;
    let cancelled = false;

    const beginPlay = () => {
      if (cancelled) return;
      video.muted = liveMuted;
      try {
        video.currentTime = 0;
      } catch {
        // Ignore initial seek error.
      }
      const promise = video.play();
      if (promise && typeof promise.catch === "function") {
        promise.catch(() => {
          if (!cancelled && !video.muted) {
            video.muted = true;
            setLiveMuted(true);
            void video.play().catch(() => {
              if (!cancelled) handleLiveVideoError();
            });
          }
        });
      }
    };

    const attach = async () => {
      if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
      }

      if (activeLiveIsHls) {
        const canNativeHls =
          video.canPlayType("application/vnd.apple.mpegurl") !== "" ||
          video.canPlayType("application/x-mpegurl") !== "";
        if (canNativeHls) {
          if (video.src !== activeLiveVideoUrl) {
            video.src = activeLiveVideoUrl;
          }
          beginPlay();
          return;
        }
        try {
          const mod = await import("hls.js");
          if (cancelled) return;
          const Hls = mod.default;
          if (Hls && Hls.isSupported()) {
            const hls = new Hls({ enableWorker: true });
            hlsRef.current = hls;
            hls.on(Hls.Events.ERROR, (_event, info) => {
              if (info.fatal && !cancelled) {
                hls.destroy();
                hlsRef.current = null;
                handleLiveVideoError();
              }
            });
            hls.loadSource(activeLiveVideoUrl);
            hls.attachMedia(video);
            hls.on(Hls.Events.MANIFEST_PARSED, beginPlay);
            return;
          }
        } catch {
          if (!cancelled) handleLiveVideoError();
          return;
        }
        handleLiveVideoError();
        return;
      }

      if (video.getAttribute("src") !== activeLiveVideoUrl) {
        video.src = activeLiveVideoUrl;
      }
      beginPlay();
    };

    void attach();

    return () => {
      cancelled = true;
      if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
      }
    };
  }, [
    activeLiveIsHls,
    activeLiveVideoUrl,
    handleLiveVideoError,
    livePlayToken,
    livePlaying,
    open,
  ]);

  useEffect(() => {
    const video = videoRef.current;
    if (video) video.muted = liveMuted;
  }, [liveMuted]);

  const canPrev = open && activeIndex > 0;
  const canNext = open && activeIndex < items.length - 1;

  const goPrev = useCallback(() => {
    if (activeIndex !== null && activeIndex > 0) {
      onChangeIndex(activeIndex - 1);
    }
  }, [activeIndex, onChangeIndex]);

  const goNext = useCallback(() => {
    if (activeIndex !== null && activeIndex < items.length - 1) {
      onChangeIndex(activeIndex + 1);
    }
  }, [activeIndex, items.length, onChangeIndex]);

  const zoomBy = useCallback((delta: number) => {
    setScale((current) => {
      const next = clampScale(current + delta);
      if (next <= 1) setOffset({ x: 0, y: 0 });
      return next;
    });
  }, []);

  const rotateRight = useCallback(() => {
    setRotation((current) => (current + 90) % 360);
  }, []);

  // Keyboard navigation & shortcuts.
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        if (liveMenuOpen) {
          setLiveMenuOpen(false);
        } else {
          onClose();
        }
        return;
      }
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        goPrev();
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        goNext();
      } else if (event.key === "+" || event.key === "=") {
        event.preventDefault();
        zoomBy(0.5);
      } else if (event.key === "-") {
        event.preventDefault();
        zoomBy(-0.5);
      } else if (event.key === "0") {
        event.preventDefault();
        resetTransform();
      } else if (event.key === "r" || event.key === "R") {
        event.preventDefault();
        rotateRight();
      }
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [
    goNext,
    goPrev,
    liveMenuOpen,
    onClose,
    open,
    resetTransform,
    rotateRight,
    zoomBy,
  ]);

  // Close LIVE menu on outside pointerdown inside lightbox.
  useEffect(() => {
    if (!liveMenuOpen) return;
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (target && liveMenuAnchorRef.current?.contains(target)) return;
      setLiveMenuOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [liveMenuOpen]);

  if (!open || !item || typeof document === "undefined") return null;

  const handleWheel = (event: ReactWheelEvent<HTMLDivElement>) => {
    event.preventDefault();
    const step = event.deltaY < 0 ? 0.25 : -0.25;
    zoomBy(step);
  };

  const handleStagePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 && event.pointerType === "mouse") return;
    const target = event.target as HTMLElement | null;
    if (target?.closest("button, a, [data-lightbox-chrome]")) return;

    if (scale > 1) {
      dragStateRef.current = {
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        originX: offset.x,
        originY: offset.y,
        moved: false,
        mode: "pan",
      };
      setDragging(true);
      event.currentTarget.setPointerCapture(event.pointerId);
    } else if (items.length > 1 && event.pointerType !== "mouse") {
      dragStateRef.current = {
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        originX: 0,
        originY: 0,
        moved: false,
        mode: "swipe",
      };
      event.currentTarget.setPointerCapture(event.pointerId);
    }
  };

  const handleStagePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const state = dragStateRef.current;
    if (!state || state.pointerId !== event.pointerId) return;
    const dx = event.clientX - state.startX;
    const dy = event.clientY - state.startY;
    if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
      state.moved = true;
    }
    if (state.mode === "pan") {
      setOffset({ x: state.originX + dx, y: state.originY + dy });
    }
  };

  const handleStagePointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    const state = dragStateRef.current;
    if (!state || state.pointerId !== event.pointerId) return;
    dragStateRef.current = null;
    setDragging(false);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    if (state.moved) {
      suppressBackdropCloseRef.current = true;
      window.setTimeout(() => {
        suppressBackdropCloseRef.current = false;
      }, 60);
    }
    if (state.mode === "swipe") {
      const dx = event.clientX - state.startX;
      const dy = event.clientY - state.startY;
      if (Math.abs(dx) > 56 && Math.abs(dx) > Math.abs(dy) * 1.2) {
        if (dx < 0) goNext();
        else goPrev();
      }
    }
  };

  const handleMediaDoubleClick = () => {
    if (scale > 1) {
      setScale(1);
      setOffset({ x: 0, y: 0 });
    } else {
      setScale(2);
    }
  };

  const handleToggleAutoplay = () => {
    const next = !liveAutoplay;
    setLiveAutoplay(next);
    setLiveMenuOpen(false);
    if (!next) {
      stopLive();
    } else if (hasPlayableLive) {
      triggerLivePlay();
    }
  };

  const handleReplay = () => {
    setLiveMenuOpen(false);
    if (!hasPlayableLive) return;
    triggerLivePlay();
  };

  const liveVideoVisible = livePlaying && liveVideoReady && hasPlayableLive;
  const captionText = item.caption || item.alt;
  const zoomPercent = Math.round(scale * 100);
  const canReset = scale !== 1 || rotation !== 0 || offset.x !== 0 || offset.y !== 0;

  return createPortal(
    <div
      className="reader-lightbox"
      role="dialog"
      aria-modal="true"
      aria-label={m.reader_media_lightbox_view()}
      data-reader-media="lightbox"
    >
      <div className="reader-lightbox-topbar" data-lightbox-chrome>
        <div className="reader-lightbox-topbar-left">
          {items.length > 1 && (
            <span className="reader-lightbox-counter">
              {activeIndex + 1} / {items.length}
            </span>
          )}

          {item.livePhoto && (
            <div className="reader-live-badge-anchor" ref={liveMenuAnchorRef}>
              <button
                type="button"
                className={`reader-live-badge ${livePlaying ? "is-active" : ""} ${!liveAutoplay ? "is-autoplay-off" : ""} ${liveMenuOpen ? "is-menu-open" : ""} ${!hasPlayableLive ? "is-disabled" : ""}`}
                disabled={!hasPlayableLive}
                aria-haspopup="menu"
                aria-expanded={liveMenuOpen}
                aria-label={
                  hasPlayableLive
                    ? m.reader_media_live_menu_aria()
                    : m.reader_media_live_unavailable()
                }
                title={
                  hasPlayableLive
                    ? m.reader_media_live_menu_aria()
                    : m.reader_media_live_unavailable()
                }
                onClick={(event) => {
                  event.stopPropagation();
                  if (!hasPlayableLive) return;
                  setLiveMenuOpen((prev) => !prev);
                }}
              >
                <LivePhotoIcon enabled={liveAutoplay} />
                <span>{m.reader_media_live_badge()}</span>
                {hasPlayableLive && <LiveTriangleIcon open={liveMenuOpen} />}
              </button>

              {liveMenuOpen && hasPlayableLive && (
                <div
                  className="reader-live-menu"
                  role="menu"
                  aria-label={m.reader_media_live_menu_aria()}
                >
                  <button
                    type="button"
                    role="menuitem"
                    className="reader-live-menu-item"
                    onClick={handleToggleAutoplay}
                  >
                    <LivePhotoIcon enabled={!liveAutoplay} />
                    <span>
                      {liveAutoplay
                        ? m.reader_media_live_autoplay_off()
                        : m.reader_media_live_autoplay_on()}
                    </span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    className="reader-live-menu-item"
                    onClick={handleReplay}
                  >
                    <RotateCcw size={14} aria-hidden="true" />
                    <span>{m.reader_media_live_replay()}</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {hasPlayableLive && (
            <button
              type="button"
              className="reader-lightbox-icon-btn is-compact"
              onClick={() => setLiveMuted((prev) => !prev)}
              aria-label={
                liveMuted ? m.reader_media_unmute() : m.reader_media_mute()
              }
              title={
                liveMuted ? m.reader_media_unmute() : m.reader_media_mute()
              }
            >
              {liveMuted ? (
                <VolumeX size={16} aria-hidden="true" />
              ) : (
                <Volume2 size={16} aria-hidden="true" />
              )}
            </button>
          )}
        </div>

        <button
          type="button"
          className="reader-lightbox-icon-btn is-close"
          onClick={onClose}
          aria-label={m.reader_media_lightbox_close()}
          title={m.reader_media_lightbox_close()}
        >
          <X size={20} aria-hidden="true" />
        </button>
      </div>

      <div
        className={`reader-lightbox-stage ${scale > 1 ? "is-zoomed" : ""} ${dragging ? "is-dragging" : ""}`}
        onWheel={handleWheel}
        onPointerDown={handleStagePointerDown}
        onPointerMove={handleStagePointerMove}
        onPointerUp={handleStagePointerUp}
        onPointerCancel={handleStagePointerUp}
        onClick={(event) => {
          if (suppressBackdropCloseRef.current) return;
          if (liveMenuOpen) {
            setLiveMenuOpen(false);
            return;
          }
          if (event.target === event.currentTarget) {
            onClose();
          }
        }}
      >
        {items.length > 1 && (
          <button
            type="button"
            className="reader-lightbox-nav is-prev"
            data-lightbox-chrome
            disabled={!canPrev}
            onClick={(event) => {
              event.stopPropagation();
              goPrev();
            }}
            aria-label={m.reader_media_lightbox_prev()}
            title={m.reader_media_lightbox_prev()}
          >
            <ChevronLeft size={24} aria-hidden="true" />
          </button>
        )}

        <div
          className="reader-lightbox-media-wrap"
          style={{
            transform: `translate3d(${offset.x}px, ${offset.y}px, 0) scale(${scale}) rotate(${rotation}deg)`,
          }}
          onDoubleClick={(event) => {
            event.stopPropagation();
            handleMediaDoubleClick();
          }}
        >
          <img
            src={activeStillUrl}
            alt={item.alt ?? ""}
            className={`reader-lightbox-img ${liveVideoVisible ? "is-hidden" : ""}`}
            draggable={false}
            referrerPolicy="no-referrer"
            onError={() => {
              if (stillIndex + 1 < stillUrls.length) {
                setStillIndex((current) => current + 1);
              }
            }}
          />
          {hasPlayableLive && (
            <video
              ref={videoRef}
              className={`reader-lightbox-live-video ${liveVideoVisible ? "is-visible" : ""}`}
              playsInline
              muted={liveMuted}
              preload="auto"
              onPlaying={() => setLiveVideoReady(true)}
              onCanPlay={() => {
                if (livePlaying) setLiveVideoReady(true);
              }}
              onEnded={() => {
                setLivePlaying(false);
                setLiveVideoReady(false);
              }}
              onError={handleLiveVideoError}
            />
          )}
        </div>

        {items.length > 1 && (
          <button
            type="button"
            className="reader-lightbox-nav is-next"
            data-lightbox-chrome
            disabled={!canNext}
            onClick={(event) => {
              event.stopPropagation();
              goNext();
            }}
            aria-label={m.reader_media_lightbox_next()}
            title={m.reader_media_lightbox_next()}
          >
            <ChevronRight size={24} aria-hidden="true" />
          </button>
        )}
      </div>

      <div className="reader-lightbox-bottom" data-lightbox-chrome>
        {captionText && (
          <p className="reader-lightbox-caption">{captionText}</p>
        )}
        <div className="reader-lightbox-toolbar" role="toolbar">
          <button
            type="button"
            className="reader-lightbox-tool-btn"
            disabled={scale <= MIN_SCALE}
            onClick={() => zoomBy(-0.5)}
            aria-label={m.reader_media_lightbox_zoom_out()}
            title={m.reader_media_lightbox_zoom_out()}
          >
            <ZoomOut size={17} aria-hidden="true" />
          </button>

          <button
            type="button"
            className="reader-lightbox-zoom-pill"
            disabled={!canReset}
            onClick={resetTransform}
            aria-label={m.reader_media_lightbox_reset()}
            title={m.reader_media_lightbox_reset()}
          >
            {zoomPercent}%
          </button>

          <button
            type="button"
            className="reader-lightbox-tool-btn"
            disabled={scale >= MAX_SCALE}
            onClick={() => zoomBy(0.5)}
            aria-label={m.reader_media_lightbox_zoom_in()}
            title={m.reader_media_lightbox_zoom_in()}
          >
            <ZoomIn size={17} aria-hidden="true" />
          </button>

          <span className="reader-lightbox-sep" aria-hidden="true" />

          <button
            type="button"
            className="reader-lightbox-tool-btn"
            onClick={rotateRight}
            aria-label={m.reader_media_lightbox_rotate()}
            title={m.reader_media_lightbox_rotate()}
          >
            <RotateCw size={17} aria-hidden="true" />
          </button>

          <button
            type="button"
            className="reader-lightbox-tool-btn"
            onClick={() => void triggerImageDownload(activeStillUrl)}
            aria-label={m.reader_media_lightbox_download()}
            title={m.reader_media_lightbox_download()}
          >
            <Download size={17} aria-hidden="true" />
          </button>

          {!activeStillUrl.startsWith("data:") && (
            <a
              className="reader-lightbox-tool-btn"
              href={activeStillUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={m.reader_media_lightbox_open_original()}
              title={m.reader_media_lightbox_open_original()}
            >
              <ExternalLink size={17} aria-hidden="true" />
            </a>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
