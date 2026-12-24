import { RotateCcw, Volume2, VolumeX } from "lucide-react";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import * as m from "../../../paraglide/messages.js";
import { isHlsSource, type ReaderLivePhotoData } from "./media";
import { useLiveAutoplay } from "./mediaPreferences";

interface ReaderLivePhotoProps {
  data: ReaderLivePhotoData;
  alt?: string;
  compact?: boolean;
  onOpenLightbox?: (url: string) => void;
}

const LONG_PRESS_MS = 220;

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || !window.matchMedia) return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function LivePhotoIcon({ enabled = true }: { enabled?: boolean }) {
  return (
    <svg
      className={`reader-live-icon ${enabled ? "is-on" : "is-off"}`}
      width="14"
      height="14"
      viewBox="0 0 18 18"
      fill="none"
      aria-hidden="true"
    >
      <circle
        cx="9"
        cy="9"
        r="7.2"
        stroke="currentColor"
        strokeWidth="1.35"
        strokeDasharray="1.8 1.9"
        strokeLinecap="round"
        opacity={enabled ? 1 : 0.6}
      />
      <circle
        cx="9"
        cy="9"
        r="4.3"
        stroke="currentColor"
        strokeWidth="1.35"
        opacity={enabled ? 1 : 0.65}
      />
      <circle
        cx="9"
        cy="9"
        r="1.7"
        fill="currentColor"
        opacity={enabled ? 1 : 0.65}
      />
      {!enabled && (
        <line
          x1="3"
          y1="3"
          x2="15"
          y2="15"
          stroke="currentColor"
          strokeWidth="1.65"
          strokeLinecap="round"
        />
      )}
    </svg>
  );
}

export function LiveTriangleIcon({ open = false }: { open?: boolean }) {
  return (
    <svg
      className={`reader-live-caret ${open ? "is-open" : ""}`}
      width="8"
      height="8"
      viewBox="0 0 10 10"
      fill="none"
      aria-hidden="true"
    >
      <path d="M1.6 3.1L5 7.4L8.4 3.1Z" fill="currentColor" />
    </svg>
  );
}

export function ReaderLivePhoto({
  data,
  alt = "",
  compact = false,
  onOpenLightbox,
}: ReaderLivePhotoProps) {
  const [liveAutoplay, setLiveAutoplay] = useLiveAutoplay();

  const stillUrls = useMemo(
    () => [data.stillUrl, ...data.stillBackupUrls],
    [data.stillBackupUrls, data.stillUrl],
  );
  const availableVideos = useMemo(
    () => data.videoSources.filter((source) => !source.isExpired),
    [data.videoSources],
  );

  const frameRef = useRef<HTMLDivElement>(null);
  const menuAnchorRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const holdTimerRef = useRef<number | null>(null);
  const holdActiveRef = useRef(false);
  const suppressClickRef = useRef(false);
  const inViewRef = useRef(false);
  const autoPlayedThisViewRef = useRef(false);
  const hlsRef = useRef<{ destroy(): void } | null>(null);

  const [stillIndex, setStillIndex] = useState(0);
  const [videoIndex, setVideoIndex] = useState(0);
  const [aspectRatio, setAspectRatio] = useState(data.aspectRatio);
  const [playing, setPlaying] = useState(false);
  const [playToken, setPlayToken] = useState(0);
  const [videoReady, setVideoReady] = useState(false);
  const [muted, setMuted] = useState(true);
  const [menuOpen, setMenuOpen] = useState(false);
  const [videoUnavailable, setVideoUnavailable] = useState(
    availableVideos.length === 0,
  );

  const activeStillUrl = stillUrls[stillIndex] ?? data.stillUrl;
  const activeVideo = availableVideos[videoIndex];
  const activeVideoUrl = activeVideo?.url;
  const activeVideoIsHls = Boolean(activeVideo && isHlsSource(activeVideo));
  const hasPlayableVideo = Boolean(activeVideoUrl && !videoUnavailable);

  useEffect(() => {
    setStillIndex(0);
    setVideoIndex(0);
    setAspectRatio(data.aspectRatio);
    setPlaying(false);
    setPlayToken(0);
    setVideoReady(false);
    setMenuOpen(false);
    setVideoUnavailable(availableVideos.length === 0);
    autoPlayedThisViewRef.current = false;
  }, [availableVideos.length, data.aspectRatio, data.stillUrl]);

  const stopLive = useCallback(() => {
    setPlaying(false);
    setVideoReady(false);
    const video = videoRef.current;
    if (video) {
      video.pause();
      try {
        video.currentTime = 0;
      } catch {
        // Ignore seek before metadata loaded.
      }
    }
  }, []);

  const clearHoldTimer = useCallback(() => {
    if (holdTimerRef.current !== null) {
      window.clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
  }, []);

  const handleVideoError = useCallback(() => {
    if (videoIndex + 1 < availableVideos.length) {
      setVideoIndex((current) => current + 1);
      return;
    }
    setVideoUnavailable(true);
    setPlaying(false);
    setVideoReady(false);
  }, [availableVideos.length, videoIndex]);

  const triggerPlay = useCallback(() => {
    if (!hasPlayableVideo) return;
    setPlaying(true);
    setPlayToken((token) => token + 1);
  }, [hasPlayableVideo]);

  // Load & play companion video when active or replayed.
  useEffect(() => {
    if (!playing || playToken === 0 || !activeVideoUrl) return;
    const video = videoRef.current;
    if (!video) return;
    let cancelled = false;

    const beginPlay = () => {
      if (cancelled) return;
      video.muted = muted;
      try {
        video.currentTime = 0;
      } catch {
        // Ignore initial seek error.
      }
      const promise = video.play();
      if (promise && typeof promise.catch === "function") {
        promise.catch(() => {
          // If unmuted autoplay was blocked, retry muted.
          if (!cancelled && !video.muted) {
            video.muted = true;
            setMuted(true);
            void video.play().catch(() => {
              if (!cancelled) handleVideoError();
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

      if (activeVideoIsHls) {
        const canNativeHls =
          video.canPlayType("application/vnd.apple.mpegurl") !== "" ||
          video.canPlayType("application/x-mpegurl") !== "";
        if (canNativeHls) {
          if (video.src !== activeVideoUrl) {
            video.src = activeVideoUrl;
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
                handleVideoError();
              }
            });
            hls.loadSource(activeVideoUrl);
            hls.attachMedia(video);
            hls.on(Hls.Events.MANIFEST_PARSED, beginPlay);
            return;
          }
        } catch {
          if (!cancelled) handleVideoError();
          return;
        }
        handleVideoError();
        return;
      }

      if (video.getAttribute("src") !== activeVideoUrl) {
        video.src = activeVideoUrl;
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
  }, [activeVideoIsHls, activeVideoUrl, handleVideoError, playToken, playing]);

  // Keep muted state synchronized without restarting playback.
  useEffect(() => {
    const video = videoRef.current;
    if (video) video.muted = muted;
  }, [muted]);

  // Auto-play once when scrolled into view (if enabled), pause & reset when scrolled out.
  useEffect(() => {
    const frame = frameRef.current;
    if (!frame || !hasPlayableVideo) return;

    let observer: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== "undefined") {
      observer = new IntersectionObserver(
        (entries) => {
          const entry = entries[0];
          if (!entry) return;
          const viewportH =
            typeof window !== "undefined" ? window.innerHeight || 800 : 800;
          const visibleEnough =
            entry.isIntersecting &&
            (entry.intersectionRatio >= 0.4 ||
              entry.boundingClientRect.height > viewportH * 0.75);
          if (visibleEnough) {
            inViewRef.current = true;
            if (
              liveAutoplay &&
              !prefersReducedMotion() &&
              !autoPlayedThisViewRef.current &&
              (typeof document === "undefined" || !document.hidden)
            ) {
              autoPlayedThisViewRef.current = true;
              triggerPlay();
            }
          } else if (!entry.isIntersecting || entry.intersectionRatio < 0.05) {
            inViewRef.current = false;
            autoPlayedThisViewRef.current = false;
            stopLive();
          }
        },
        { threshold: [0, 0.05, 0.4, 0.6] },
      );
      observer.observe(frame);
    }

    const onVisibility = () => {
      if (document.hidden) {
        stopLive();
      }
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      observer?.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [hasPlayableVideo, liveAutoplay, stopLive, triggerPlay]);

  // Close LIVE dropdown on outside click or Escape.
  useEffect(() => {
    if (!menuOpen) return;
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (target && menuAnchorRef.current?.contains(target)) return;
      setMenuOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        setMenuOpen(false);
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [menuOpen]);

  useEffect(() => {
    return () => {
      clearHoldTimer();
      if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
      }
    };
  }, [clearHoldTimer]);

  const handleFramePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!hasPlayableVideo || menuOpen) return;
    if (event.button !== 0 && event.pointerType === "mouse") return;
    const target = event.target as HTMLElement | null;
    if (target?.closest("[data-reader-live-control]")) return;

    clearHoldTimer();
    holdActiveRef.current = false;
    holdTimerRef.current = window.setTimeout(() => {
      holdActiveRef.current = true;
      suppressClickRef.current = true;
      triggerPlay();
    }, LONG_PRESS_MS);
  };

  const endHold = () => {
    clearHoldTimer();
    if (holdActiveRef.current) {
      holdActiveRef.current = false;
      stopLive();
      window.setTimeout(() => {
        suppressClickRef.current = false;
      }, 60);
    }
  };

  const handleFrameClick = (event: ReactMouseEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement | null;
    if (target?.closest("[data-reader-live-control]")) return;
    if (menuOpen) {
      setMenuOpen(false);
      return;
    }
    if (suppressClickRef.current) {
      suppressClickRef.current = false;
      return;
    }
    if (onOpenLightbox) {
      onOpenLightbox(activeStillUrl);
      return;
    }
    if (hasPlayableVideo) {
      if (playing) {
        stopLive();
      } else {
        triggerPlay();
      }
    }
  };

  const handleToggleAutoplay = () => {
    const next = !liveAutoplay;
    setLiveAutoplay(next);
    setMenuOpen(false);
    if (!next) {
      stopLive();
    } else if (hasPlayableVideo && inViewRef.current) {
      autoPlayedThisViewRef.current = true;
      triggerPlay();
    }
  };

  const handleReplay = () => {
    setMenuOpen(false);
    if (!hasPlayableVideo) return;
    autoPlayedThisViewRef.current = true;
    triggerPlay();
  };

  const videoVisible = playing && videoReady && hasPlayableVideo;

  return (
    <figure
      className={`reader-media-figure reader-live-photo-figure ${compact ? "is-compact" : ""}`}
      data-reader-media="live-photo"
    >
      <div
        ref={frameRef}
        className={`reader-live-photo-frame ${playing ? "is-playing" : ""} ${menuOpen ? "is-menu-open" : ""} ${!hasPlayableVideo && !onOpenLightbox ? "is-static" : ""}`}
        style={{ aspectRatio: String(aspectRatio) }}
        onPointerDown={handleFramePointerDown}
        onPointerUp={endHold}
        onPointerCancel={endHold}
        onPointerLeave={endHold}
        onClick={handleFrameClick}
        onContextMenu={(event) => {
          if (hasPlayableVideo) event.preventDefault();
        }}
      >
        <div className="reader-live-photo-media">
          <img
            src={activeStillUrl}
            alt={alt}
            className={`reader-live-photo-still ${videoVisible ? "is-hidden" : ""}`}
            loading="lazy"
            decoding="async"
            draggable={false}
            referrerPolicy="no-referrer"
            onLoad={(event) => {
              const img = event.currentTarget;
              if (img.naturalWidth > 0 && img.naturalHeight > 0) {
                const ratio = Math.min(
                  2.4,
                  Math.max(0.5, img.naturalWidth / img.naturalHeight),
                );
                setAspectRatio(ratio);
              }
            }}
            onError={() => {
              if (stillIndex + 1 < stillUrls.length) {
                setStillIndex((current) => current + 1);
              }
            }}
          />

          {hasPlayableVideo && (
            <video
              ref={videoRef}
              className={`reader-live-photo-video ${videoVisible ? "is-visible" : ""}`}
              playsInline
              muted={muted}
              preload="metadata"
              onPlaying={() => setVideoReady(true)}
              onCanPlay={() => {
                if (playing) setVideoReady(true);
              }}
              onEnded={() => {
                setPlaying(false);
                setVideoReady(false);
              }}
              onError={handleVideoError}
            />
          )}
        </div>

        <div className="reader-live-photo-chrome">
          <div
            className="reader-live-badge-anchor"
            ref={menuAnchorRef}
            data-reader-live-control
          >
            <button
              type="button"
              className={`reader-live-badge ${playing ? "is-active" : ""} ${!liveAutoplay ? "is-autoplay-off" : ""} ${menuOpen ? "is-menu-open" : ""} ${!hasPlayableVideo ? "is-disabled" : ""}`}
              disabled={!hasPlayableVideo}
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              aria-label={
                hasPlayableVideo
                  ? m.reader_media_live_menu_aria()
                  : m.reader_media_live_unavailable()
              }
              title={
                hasPlayableVideo
                  ? m.reader_media_live_menu_aria()
                  : m.reader_media_live_unavailable()
              }
              onClick={(event) => {
                event.stopPropagation();
                if (!hasPlayableVideo) return;
                setMenuOpen((prev) => !prev);
              }}
            >
              <LivePhotoIcon enabled={liveAutoplay} />
              <span>{m.reader_media_live_badge()}</span>
              {hasPlayableVideo && <LiveTriangleIcon open={menuOpen} />}
            </button>

            {menuOpen && hasPlayableVideo && (
              <div
                className="reader-live-menu"
                role="menu"
                aria-label={m.reader_media_live_menu_aria()}
                onClick={(event) => event.stopPropagation()}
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

          {hasPlayableVideo && (
            <button
              type="button"
              data-reader-live-control
              className={`reader-live-mute-btn ${playing ? "is-visible" : ""}`}
              aria-label={muted ? m.reader_media_unmute() : m.reader_media_mute()}
              title={muted ? m.reader_media_unmute() : m.reader_media_mute()}
              onClick={(event) => {
                event.stopPropagation();
                setMuted((prev) => !prev);
              }}
            >
              {muted ? (
                <VolumeX size={13} aria-hidden="true" />
              ) : (
                <Volume2 size={13} aria-hidden="true" />
              )}
            </button>
          )}
        </div>
      </div>
      {alt && !compact && (
        <figcaption className="reader-media-caption is-standalone">
          {alt}
        </figcaption>
      )}
    </figure>
  );
}
