import { AudioLines, ExternalLink } from "lucide-react";
import { useMemo } from "react";
import * as m from "../../../paraglide/messages.js";
import {
  isReaderVideoAnimation,
  resolveAspectRatio,
  resolvePlatformEmbed,
  type ReaderMediaIndex,
  type ReaderMediaResource,
} from "./media";
import { ReaderLivePhoto } from "./ReaderLivePhoto";
import { ReaderVideo } from "./ReaderVideo";

interface ReaderMediaSectionProps {
  mediaIndex: ReaderMediaIndex;
  inlineUrls: ReadonlySet<string>;
  entryKind?: string;
  onOpenLightbox?: (url: string) => void;
}

type MediaSegment =
  | { kind: "gallery"; items: ReaderMediaResource[] }
  | { kind: "single"; item: ReaderMediaResource };

function isGalleryEligible(item: ReaderMediaResource): boolean {
  if (item.kind === "image" || item.kind === "livePhoto") return true;
  if (item.kind === "animation" && !isReaderVideoAnimation(item)) return true;
  return false;
}

function groupMediaSegments(items: readonly ReaderMediaResource[]): MediaSegment[] {
  const segments: MediaSegment[] = [];
  let pendingGallery: ReaderMediaResource[] = [];

  const flushGallery = () => {
    if (pendingGallery.length >= 2) {
      segments.push({ kind: "gallery", items: pendingGallery });
    } else if (pendingGallery.length === 1) {
      segments.push({ kind: "single", item: pendingGallery[0]! });
    }
    pendingGallery = [];
  };

  for (const item of items) {
    if (isGalleryEligible(item)) {
      pendingGallery.push(item);
    } else {
      flushGallery();
      segments.push({ kind: "single", item });
    }
  }
  flushGallery();
  return segments;
}

function ReaderStaticImage({
  media,
  compact = false,
  onOpenLightbox,
}: {
  media: ReaderMediaResource;
  compact?: boolean;
  onOpenLightbox?: (url: string) => void;
}) {
  const primary = media.variants[0];
  if (!primary) return null;
  const hasDimensions = Boolean(primary.width && primary.height);
  const aspectRatio = hasDimensions ? resolveAspectRatio(media, 4 / 3) : undefined;
  const clickable = Boolean(onOpenLightbox);
  return (
    <figure
      className={`reader-media-figure reader-media-image-figure ${compact ? "is-compact" : ""}`}
      data-reader-media="image"
    >
      <div
        className={`reader-media-image-frame ${clickable ? "is-clickable" : ""}`}
        style={aspectRatio ? { aspectRatio: String(aspectRatio) } : undefined}
        role={clickable ? "button" : undefined}
        tabIndex={clickable ? 0 : undefined}
        aria-label={clickable ? m.reader_media_lightbox_view() : undefined}
        onClick={clickable ? () => onOpenLightbox?.(primary.url) : undefined}
        onKeyDown={
          clickable
            ? (event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  onOpenLightbox?.(primary.url);
                }
              }
            : undefined
        }
      >
        <img
          src={primary.url}
          alt=""
          className="reader-media-image"
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
        />
      </div>
    </figure>
  );
}

function ReaderAudioCard({
  media,
  canonicalUrl,
}: {
  media: ReaderMediaResource;
  canonicalUrl: string;
}) {
  const primary = media.variants[0];
  if (!primary) return null;
  return (
    <div className="reader-audio-card" data-reader-media="audio">
      <div className="reader-audio-head">
        <span className="reader-audio-icon" aria-hidden="true">
          <AudioLines size={16} />
        </span>
        <audio
          className="reader-audio-player"
          controls
          preload="metadata"
          src={primary.url}
        />
        <a
          className="reader-media-origin-link"
          href={primary.url || canonicalUrl}
          target="_blank"
          rel="noopener noreferrer"
          title={m.reader_media_audio_open()}
          aria-label={m.reader_media_audio_open()}
        >
          <ExternalLink size={13} aria-hidden="true" />
        </a>
      </div>
    </div>
  );
}

export function ReaderMediaSection({
  mediaIndex,
  inlineUrls,
  entryKind,
  onOpenLightbox,
}: ReaderMediaSectionProps) {
  const trailing = useMemo(
    () => mediaIndex.trailingMedia(inlineUrls),
    [inlineUrls, mediaIndex],
  );
  const embed = useMemo(
    () => resolvePlatformEmbed(mediaIndex.canonicalUrl, mediaIndex.platformId),
    [mediaIndex.canonicalUrl, mediaIndex.platformId],
  );

  const segments = useMemo(() => groupMediaSegments(trailing), [trailing]);

  const isVideoArticle =
    entryKind?.toLowerCase() === "video" ||
    mediaIndex.articleKind?.toLowerCase() === "video";
  const hasAnyVideoResource = mediaIndex.resources.some(
    (item) =>
      item.kind === "video" ||
      isReaderVideoAnimation(item) ||
      item.companionVideo?.kind === "video",
  );
  const showFallbackEmbed =
    trailing.length === 0 && !hasAnyVideoResource && isVideoArticle && Boolean(embed);

  if (segments.length === 0 && !showFallbackEmbed) return null;

  const renderItem = (item: ReaderMediaResource, key: string, compact = false) => {
    if (item.kind === "livePhoto") {
      const liveData = mediaIndex.resolveLivePhoto(item);
      if (liveData) {
        return (
          <ReaderLivePhoto
            key={key}
            data={liveData}
            compact={compact}
            onOpenLightbox={onOpenLightbox}
          />
        );
      }
      return (
        <ReaderStaticImage
          key={key}
          media={item}
          compact={compact}
          onOpenLightbox={onOpenLightbox}
        />
      );
    }
    if (item.kind === "video" || isReaderVideoAnimation(item)) {
      const sources = mediaIndex.resolveVideoSources(item);
      return (
        <ReaderVideo
          key={key}
          media={item}
          sources={sources}
          posterUrl={mediaIndex.resolvePosterUrl(item)}
          embed={item.kind === "video" ? embed : undefined}
          canonicalUrl={mediaIndex.canonicalUrl}
        />
      );
    }
    if (item.kind === "audio") {
      return (
        <ReaderAudioCard
          key={key}
          media={item}
          canonicalUrl={mediaIndex.canonicalUrl}
        />
      );
    }
    return (
      <ReaderStaticImage
        key={key}
        media={item}
        compact={compact}
        onOpenLightbox={onOpenLightbox}
      />
    );
  };

  return (
    <section className="reader-media-section" data-reader-media="section">
      {segments.map((segment, segIndex) => {
        if (segment.kind === "gallery") {
          return (
            <div
              key={`gallery-${segIndex}`}
              className={`reader-media-gallery ${segment.items.length === 2 ? "is-pair" : ""}`}
            >
              {segment.items.map((item, itemIndex) =>
                renderItem(item, `g-${segIndex}-${itemIndex}`, true),
              )}
            </div>
          );
        }
        return renderItem(segment.item, `s-${segIndex}`, false);
      })}
      {showFallbackEmbed && embed && (
        <ReaderVideo
          sources={[]}
          posterUrl={mediaIndex.coverUrl}
          embed={embed}
          canonicalUrl={mediaIndex.canonicalUrl}
        />
      )}
    </section>
  );
}
