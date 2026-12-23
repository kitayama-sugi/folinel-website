import {
  Archive,
  Check,
  Copy,
  ExternalLink,
  FileText,
  Folder,
  Hash,
  Info,
  List,
  NotebookPen,
  Star,
  X,
} from "lucide-react";
import type { LibraryArticle, Mark, MarkColor } from "../api";
import type { NormalizedFolder, NormalizedTag } from "../model";
import * as m from "../../../paraglide/messages.js";

export function ReaderPanel({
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
