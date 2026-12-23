import {
  Archive,
  ArchiveRestore,
  CheckCircle2,
  Circle,
  Clock,
  FileText,
  Folder,
  Hash,
  Highlighter,
  Star,
} from "lucide-react";
import { useMemo, useState, type MouseEvent } from "react";
import type { LibraryArticle } from "./api";
import {
  articleHostname,
  domainToneIndex,
  estimateReadingMinutes,
  type LibraryViewMode,
  type NormalizedFolder,
  type NormalizedTag,
} from "./model";
import * as m from "../../paraglide/messages.js";

export interface LibraryItemCardProps {
  article: LibraryArticle;
  viewMode: LibraryViewMode;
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

function clampProgress(raw?: number): number {
  if (typeof raw !== "number" || !Number.isFinite(raw)) return 0;
  return Math.max(0, Math.min(1, raw));
}

export function LibraryItemCard({
  article,
  viewMode,
  folders,
  tags,
  busy,
  onOpen,
  onToggleFlag,
  onSelectFolder,
  onSelectTag,
}: LibraryItemCardProps) {
  const [coverFailed, setCoverFailed] = useState(false);
  const entry = article.entry;
  const source = articleHostname(entry.canonical_url);
  const readingMinutes = useMemo(
    () => estimateReadingMinutes(article.markdown),
    [article.markdown],
  );
  const progress = clampProgress(article.position?.progress);
  const progressPercent = Math.round(progress * 100);
  const isUnread = !entry.is_read && !entry.is_archived;
  const hasCover = Boolean(entry.cover_url && !coverFailed);
  const tone = domainToneIndex(source || entry.title);
  const titleText = entry.title || m.library_untitled();
  const summaryText = entry.summary.trim();
  const excerpt = summaryText || (viewMode === "list" ? entry.author || source : "");
  const hasNote = Boolean(article.note?.body?.trim());
  const visibleFolders = folders.slice(0, 1);
  const visibleTags = tags.slice(0, 2);
  const overflowCount =
    Math.max(0, folders.length - visibleFolders.length) +
    Math.max(0, tags.length - visibleTags.length);

  function stopAndRun(event: MouseEvent, action: () => void) {
    event.stopPropagation();
    action();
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

  const taxonomyRow =
    visibleFolders.length > 0 || visibleTags.length > 0 ? (
      <div
        className="library-card-taxonomy"
        onClick={(event) => event.stopPropagation()}
      >
        {visibleFolders.map((item) => (
          <button
            key={`f-${item.id}`}
            type="button"
            className="library-chip library-chip-folder"
            onClick={(event) =>
              stopAndRun(event, () => onSelectFolder(item.id))
            }
          >
            <Folder
              size={11}
              style={item.color ? { color: item.color } : undefined}
              aria-hidden="true"
            />
            <span>{item.name}</span>
          </button>
        ))}
        {visibleTags.map((item) => (
          <button
            key={`t-${item.id}`}
            type="button"
            className="library-chip library-chip-tag"
            onClick={(event) => stopAndRun(event, () => onSelectTag(item.id))}
          >
            <Hash
              size={11}
              style={item.color ? { color: item.color } : undefined}
              aria-hidden="true"
            />
            <span>{item.name}</span>
          </button>
        ))}
        {overflowCount > 0 && (
          <span className="library-chip-more">+{overflowCount}</span>
        )}
      </div>
    ) : null;

  if (viewMode === "list") {
    return (
      <article
        className={`library-list-row ${entry.is_read ? "is-read" : ""} ${entry.is_archived ? "is-archived" : ""}`}
        onClick={onOpen}
      >
        <div className="library-list-main">
          <div className="library-card-source">
            <span className="library-source-group">
              {isUnread && (
                <span className="library-unread-dot" aria-hidden="true" />
              )}
              <span className="library-source-host">{source || "Lateron"}</span>
              {entry.author && (
                <>
                  <span className="library-meta-sep" aria-hidden="true">
                    ·
                  </span>
                  <span className="library-source-author">{entry.author}</span>
                </>
              )}
            </span>
            <span className="library-source-right">
              <span className="library-reading-time">
                <Clock size={11} aria-hidden="true" />
                {m.library_reading_minutes_short({
                  minutes: String(readingMinutes),
                })}
              </span>
              {entry.is_starred && (
                <Star
                  size={12}
                  className="library-star-mark"
                  fill="currentColor"
                  aria-hidden="true"
                />
              )}
            </span>
          </div>

          <button
            type="button"
            className="library-item-title-btn"
            onClick={(event) => stopAndRun(event, onOpen)}
          >
            <h2>{titleText}</h2>
          </button>

          {excerpt && <p className="library-card-excerpt">{excerpt}</p>}

          <div className="library-list-foot">
            <div className="library-card-meta-left">
              <span>{formatSavedDate(entry.saved_at)}</span>
              {article.marks.length > 0 && (
                <span className="library-meta-badge">
                  <Highlighter size={11} aria-hidden="true" />
                  {article.marks.length}
                </span>
              )}
              {hasNote && (
                <span className="library-meta-badge">
                  <FileText size={11} aria-hidden="true" />
                  {m.library_note_badge()}
                </span>
              )}
              {progressPercent >= 5 && progressPercent < 98 && (
                <span className="library-meta-progress">
                  {m.library_reading_progress({
                    percent: String(progressPercent),
                  })}
                </span>
              )}
            </div>
            {taxonomyRow}
          </div>
        </div>

        <div className="library-list-aside">
          {hasCover && (
            <div className="library-list-thumb">
              <img
                src={entry.cover_url!}
                alt=""
                loading="lazy"
                onError={() => setCoverFailed(true)}
              />
              {progressPercent >= 5 && (
                <span className="library-progress-track" aria-hidden="true">
                  <span
                    className="library-progress-fill"
                    style={{ width: `${progressPercent}%` }}
                  />
                </span>
              )}
            </div>
          )}
          {quickActions}
        </div>
      </article>
    );
  }

  return (
    <article
      className={`library-card ${hasCover ? "has-cover" : "is-text-only"} tone-${tone} ${entry.is_read ? "is-read" : ""} ${entry.is_archived ? "is-archived" : ""}`}
      onClick={onOpen}
    >
      {hasCover ? (
        <div className="library-card-media">
          <img
            className="library-card-cover"
            src={entry.cover_url!}
            alt=""
            loading="lazy"
            onError={() => setCoverFailed(true)}
          />
          {quickActions}
          {progressPercent >= 5 && (
            <span className="library-progress-track" aria-hidden="true">
              <span
                className="library-progress-fill"
                style={{ width: `${progressPercent}%` }}
              />
            </span>
          )}
        </div>
      ) : (
        progressPercent >= 5 && (
          <span
            className="library-progress-track library-progress-track-top"
            aria-hidden="true"
          >
            <span
              className="library-progress-fill"
              style={{ width: `${progressPercent}%` }}
            />
          </span>
        )
      )}

      <div className="library-card-body">
        <div className="library-card-source">
          <span className="library-source-group">
            {isUnread && (
              <span className="library-unread-dot" aria-hidden="true" />
            )}
            <span className="library-source-host">{source || "Lateron"}</span>
            {entry.author && (
              <>
                <span className="library-meta-sep" aria-hidden="true">
                  ·
                </span>
                <span className="library-source-author">{entry.author}</span>
              </>
            )}
          </span>
          <span className="library-source-right">
            <span className="library-reading-time">
              {m.library_reading_minutes_short({
                minutes: String(readingMinutes),
              })}
            </span>
            {entry.is_starred && (
              <Star
                size={12}
                className="library-star-mark"
                fill="currentColor"
                aria-hidden="true"
              />
            )}
          </span>
        </div>

        <button
          type="button"
          className="library-item-title-btn"
          onClick={(event) => stopAndRun(event, onOpen)}
        >
          <h2>{titleText}</h2>
        </button>

        {excerpt && <p className="library-card-excerpt">{excerpt}</p>}

        {taxonomyRow}

        <div className="library-card-meta">
          <span className="library-card-meta-left">
            <span>{formatSavedDate(entry.saved_at)}</span>
            {article.marks.length > 0 && (
              <span className="library-meta-badge">
                <Highlighter size={11} aria-hidden="true" />
                {article.marks.length}
              </span>
            )}
            {hasNote && (
              <span className="library-meta-badge">
                <FileText size={11} aria-hidden="true" />
              </span>
            )}
            {progressPercent >= 5 && progressPercent < 98 && (
              <span className="library-meta-progress">
                {m.library_reading_progress({
                  percent: String(progressPercent),
                })}
              </span>
            )}
          </span>
          {!hasCover && (
            <span className="library-card-meta-actions">{quickActions}</span>
          )}
        </div>
      </div>
    </article>
  );
}
