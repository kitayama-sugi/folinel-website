import {
  Archive,
  ArchiveRestore,
  CheckCircle2,
  Circle,
  Folder,
  Hash,
  Highlighter,
  MessageSquareText,
  NotebookPen,
  Play,
  Star,
} from "lucide-react";
import { useMemo, useState, type MouseEvent, type SyntheticEvent } from "react";
import type { LibraryArticle } from "./api";
import {
  resolveArticleSite,
  resolveCardMedia,
  resolveCardPreview,
  type LibraryViewMode,
  type NormalizedFolder,
  type NormalizedTag,
} from "./model";
import { DEFAULT_CARD_DISPLAY, type LibraryCardDisplay } from "./preferences";
import * as m from "../../paraglide/messages.js";

export interface LibraryItemCardProps {
  article: LibraryArticle;
  viewMode: LibraryViewMode;
  cardDisplay?: LibraryCardDisplay;
  folders: NormalizedFolder[];
  tags: NormalizedTag[];
  busy: boolean;
  onOpen: () => void;
  onToggleFlag: (
    field: "is_read" | "is_starred" | "is_archived",
    nextValue: boolean,
  ) => void;
  onSelectFolder: (folderId: string) => void;
  onSelectTag: (tagId: string) => void;
}

function formatSavedDate(timestampSeconds: number): string {
  const date = new Date(timestampSeconds * 1000);
  if (Number.isNaN(date.getTime())) return "";
  const now = new Date();
  const sameYear = date.getFullYear() === now.getFullYear();
  try {
    return date.toLocaleDateString(undefined, {
      year: sameYear ? undefined : "numeric",
      month: "short",
      day: "numeric",
    });
  } catch {
    return date.toLocaleDateString();
  }
}

function toIsoDate(timestampSeconds: number): string | undefined {
  const date = new Date(timestampSeconds * 1000);
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
}

function clampProgress(raw?: number): number {
  if (typeof raw !== "number" || !Number.isFinite(raw)) return 0;
  return Math.max(0, Math.min(1, raw));
}

function extractVideoDuration(
  metadata?: Record<string, unknown>,
): string | undefined {
  if (!metadata) return undefined;
  for (const key of ["videoDuration", "video_duration", "duration"]) {
    const value = metadata[key];
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return undefined;
}

export function LibraryItemCard({
  article,
  viewMode,
  cardDisplay = DEFAULT_CARD_DISPLAY,
  folders,
  tags,
  busy,
  onOpen,
  onToggleFlag,
  onSelectFolder,
  onSelectTag,
}: LibraryItemCardProps) {
  const entry = article.entry;
  const media = useMemo(() => resolveCardMedia(article), [article]);
  const site = useMemo(() => resolveArticleSite(article), [article]);
  const preview = useMemo(() => resolveCardPreview(article, 150), [article]);

  const [failedMediaUrl, setFailedMediaUrl] = useState<string | null>(null);
  const [failedSiteIconUrl, setFailedSiteIconUrl] = useState<string | null>(
    null,
  );

  const hasMedia = Boolean(media && failedMediaUrl !== media.url);
  const showSiteIcon = Boolean(
    site.iconUrl && failedSiteIconUrl !== site.iconUrl,
  );
  const progress = clampProgress(article.position?.progress);
  const progressPercent = Math.round(progress * 100);
  const isRead = Boolean(entry.is_read);
  const readStatusLabel = isRead
    ? m.reader_status_read()
    : m.reader_status_unread();
  const titleText = entry.title || m.library_untitled();
  const savedDateLabel = formatSavedDate(entry.saved_at);
  const savedIso = toIsoDate(entry.saved_at);
  const videoDuration =
    media?.kind === "video" ? extractVideoDuration(article.metadata) : undefined;

  const primaryFolder = folders[0];
  const extraFolderCount = Math.max(0, folders.length - 1);
  const visibleTags = tags.slice(0, 3);
  const overflowTagCount = Math.max(0, tags.length - visibleTags.length);

  function stopAndRun(event: MouseEvent, action: () => void) {
    event.stopPropagation();
    action();
  }

  function handleMediaLoad(event: SyntheticEvent<HTMLImageElement>) {
    if (!media) return;
    const { naturalWidth, naturalHeight } = event.currentTarget;
    if (!naturalWidth || !naturalHeight) return;
    const tooSmall = naturalWidth < 96 || naturalHeight < 96;
    const tinySquareIcon =
      naturalWidth <= 128 &&
      naturalHeight <= 128 &&
      Math.abs(naturalWidth - naturalHeight) <= 4;
    if (tooSmall || tinySquareIcon) {
      setFailedMediaUrl(media.url);
    }
  }

  const quickActions = (
    <div
      className="library-card-actions"
      role="group"
      aria-label={titleText}
      onClick={(event) => event.stopPropagation()}
    >
      <button
        type="button"
        className={`library-quick-btn ${entry.is_starred ? "is-starred" : ""}`}
        disabled={busy}
        title={entry.is_starred ? m.library_unstar() : m.library_star()}
        aria-label={entry.is_starred ? m.library_unstar() : m.library_star()}
        aria-pressed={Boolean(entry.is_starred)}
        onClick={(event) =>
          stopAndRun(event, () =>
            onToggleFlag("is_starred", !Boolean(entry.is_starred)),
          )
        }
      >
        <Star
          size={14}
          fill={entry.is_starred ? "currentColor" : "none"}
          aria-hidden="true"
        />
      </button>
      <button
        type="button"
        className={`library-quick-btn ${entry.is_read ? "is-active" : ""}`}
        disabled={busy}
        title={entry.is_read ? m.library_mark_unread() : m.library_mark_read()}
        aria-label={
          entry.is_read ? m.library_mark_unread() : m.library_mark_read()
        }
        aria-pressed={Boolean(entry.is_read)}
        onClick={(event) =>
          stopAndRun(event, () =>
            onToggleFlag("is_read", !Boolean(entry.is_read)),
          )
        }
      >
        {entry.is_read ? (
          <CheckCircle2 size={14} aria-hidden="true" />
        ) : (
          <Circle size={14} aria-hidden="true" />
        )}
      </button>
      <button
        type="button"
        className={`library-quick-btn ${entry.is_archived ? "is-active" : ""}`}
        disabled={busy}
        title={entry.is_archived ? m.library_unarchive() : m.library_archive()}
        aria-label={
          entry.is_archived ? m.library_unarchive() : m.library_archive()
        }
        aria-pressed={Boolean(entry.is_archived)}
        onClick={(event) =>
          stopAndRun(event, () =>
            onToggleFlag("is_archived", !Boolean(entry.is_archived)),
          )
        }
      >
        {entry.is_archived ? (
          <ArchiveRestore size={14} aria-hidden="true" />
        ) : (
          <Archive size={14} aria-hidden="true" />
        )}
      </button>
    </div>
  );

  const titleBlock = (
    <button
      type="button"
      className="library-item-title-btn"
      onClick={(event) => stopAndRun(event, onOpen)}
    >
      <span className="library-title-row">
        <span
          className={`library-read-dot ${isRead ? "is-read" : "is-unread"}`}
          title={readStatusLabel}
          aria-label={readStatusLabel}
        />
        <h2>{titleText}</h2>
      </span>
    </button>
  );
  const previewBlock = preview ? (
    preview.kind === "highlight" ? (
      <div
        className={`library-card-preview is-highlight is-hl-${preview.color}`}
      >
        <p className="library-card-preview-text">
          {preview.before}
          <mark
            className={`library-card-mark ${
              preview.hasHighlight
                ? `is-style-${preview.style}`
                : "is-style-thought"
            }`}
          >
            {preview.highlight}
          </mark>
          {preview.after}
        </p>
        {preview.note && (
          <p className="library-card-mark-note" title={preview.note}>
            <MessageSquareText size={11} aria-hidden="true" />
            <span>{preview.note}</span>
          </p>
        )}
      </div>
    ) : preview.kind === "note" ? (
      <div className="library-card-preview is-note">
        <p className="library-card-preview-text">
          <NotebookPen
            size={11}
            className="library-card-note-icon"
            aria-hidden="true"
          />
          <span>{preview.text}</span>
        </p>
      </div>
    ) : (
      <p className="library-card-excerpt">{preview.text}</p>
    )
  ) : null;

  const tagsRow =
    cardDisplay.showTags && visibleTags.length > 0 ? (
      <div
        className="library-card-tags"
        onClick={(event) => event.stopPropagation()}
      >
        {visibleTags.map((item) => (
          <button
            key={`t-${item.id}`}
            type="button"
            className="library-chip library-chip-tag"
            onClick={(event) => stopAndRun(event, () => onSelectTag(item.id))}
          >
            <Hash
              size={10}
              style={item.color ? { color: item.color } : undefined}
              aria-hidden="true"
            />
            <span>{item.name}</span>
          </button>
        ))}
        {overflowTagCount > 0 && (
          <span className="library-chip-more">+{overflowTagCount}</span>
        )}
      </div>
    ) : null;

  const footerBar = (
    <div className="library-card-footer">
      <div className="library-card-footer-left">
        <span className="library-site-badge" title={site.name}>
          {showSiteIcon ? (
            <img
              className="library-site-logo"
              src={site.iconUrl!}
              alt=""
              width={16}
              height={16}
              loading="lazy"
              onError={() => setFailedSiteIconUrl(site.iconUrl ?? null)}
            />
          ) : (
            <span
              className={`library-site-monogram tone-${site.tone}`}
              aria-hidden="true"
            >
              {site.monogram}
            </span>
          )}
          <span className="library-site-name">{site.name}</span>
        </span>
        {cardDisplay.showFolder && primaryFolder && (
          <>
            <span className="library-footer-sep" aria-hidden="true">
              ·
            </span>
            <button
              type="button"
              className="library-footer-folder"
              title={primaryFolder.name}
              onClick={(event) =>
                stopAndRun(event, () => onSelectFolder(primaryFolder.id))
              }
            >
              <Folder
                size={11}
                style={
                  primaryFolder.color
                    ? { color: primaryFolder.color }
                    : undefined
                }
                aria-hidden="true"
              />
              <span className="library-footer-folder-name">
                {primaryFolder.name}
              </span>
              {extraFolderCount > 0 && (
                <span className="library-footer-folder-more">
                  +{extraFolderCount}
                </span>
              )}
            </button>
          </>
        )}
      </div>

      <div className="library-card-footer-right">
        {cardDisplay.showHighlights && article.marks.length > 0 && (
          <span
            className="library-footer-highlights"
            title={`${article.marks.length} ${m.library_annotations()}`}
          >
            <Highlighter size={11} aria-hidden="true" />
            <span>{article.marks.length}</span>
          </span>
        )}
        {savedDateLabel && (
          <time className="library-footer-time" dateTime={savedIso}>
            {savedDateLabel}
          </time>
        )}
      </div>
    </div>
  );

  if (viewMode === "list") {
    return (
      <article
        className={`library-list-row ${hasMedia ? "has-media" : "is-text-only"} ${isRead ? "is-read" : "is-unread"} ${entry.is_archived ? "is-archived" : ""}`}
        onClick={onOpen}
      >
        <div className="library-list-main">
          {titleBlock}
          {previewBlock}
          {tagsRow}
          {footerBar}
        </div>

        {(hasMedia || cardDisplay.showFloatingActions) && (
          <div className="library-list-aside">
            {hasMedia && media && (
              <div className="library-list-thumb">
                <img
                  src={media.url}
                  alt=""
                  loading="lazy"
                  onLoad={handleMediaLoad}
                  onError={() => setFailedMediaUrl(media.url)}
                />
                {media.kind === "video" && (
                  <span
                    className="library-media-video-badge is-compact"
                    aria-hidden="true"
                  >
                    <Play size={10} fill="currentColor" />
                  </span>
                )}
                {cardDisplay.showProgress && progressPercent >= 5 && (
                  <span className="library-progress-track" aria-hidden="true">
                    <span
                      className="library-progress-fill"
                      style={{ width: `${progressPercent}%` }}
                    />
                  </span>
                )}
              </div>
            )}
            {cardDisplay.showFloatingActions && quickActions}
          </div>
        )}
      </article>
    );
  }

  return (
    <article
      className={`library-card ${hasMedia ? "has-cover" : "is-text-only"} tone-${site.tone} ${isRead ? "is-read" : "is-unread"} ${entry.is_archived ? "is-archived" : ""}`}
      onClick={onOpen}
    >
      {hasMedia && media ? (
        <div className="library-card-media">
          <img
            className="library-card-cover"
            src={media.url}
            alt=""
            loading="lazy"
            onLoad={handleMediaLoad}
            onError={() => setFailedMediaUrl(media.url)}
          />
          {media.kind === "video" && (
            <span className="library-media-video-badge" aria-hidden="true">
              <Play size={11} fill="currentColor" />
              {videoDuration && <span>{videoDuration}</span>}
            </span>
          )}
          {cardDisplay.showFloatingActions && quickActions}
          {cardDisplay.showProgress && progressPercent >= 5 && (
            <span className="library-progress-track" aria-hidden="true">
              <span
                className="library-progress-fill"
                style={{ width: `${progressPercent}%` }}
              />
            </span>
          )}
        </div>
      ) : (
        <>
          <div className={`library-card-text-accent tone-${site.tone}`} aria-hidden="true" />
          {cardDisplay.showProgress && progressPercent >= 5 && (
            <span
              className="library-progress-track library-progress-track-top"
              aria-hidden="true"
            >
              <span
                className="library-progress-fill"
                style={{ width: `${progressPercent}%` }}
              />
            </span>
          )}
          {cardDisplay.showFloatingActions && quickActions}
        </>
      )}

      <div className="library-card-body">
        {titleBlock}

        {!hasMedia && previewBlock}

        {tagsRow}

        {footerBar}
      </div>
    </article>
  );
}
