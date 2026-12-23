import { ReadingAppearanceControls } from "../ReadingAppearanceControls";
import {
  Archive,
  Check,
  ExternalLink,
  Folder,
  FolderInput,
  Hash,
  Link2,
  Monitor,
  Moon,
  MoreHorizontal,
  RotateCcw,
  Star,
  Sun,
  Tag,
  Type,
} from "lucide-react";
import { useMemo } from "react";
import {
  setThemePreference,
  useThemePreference,
  type ThemePreference,
} from "../../../lib/theme";
import {
  setEntryFolder,
  setEntryFlag,
  setEntryTag,
  type LibraryArticle,
} from "../api";
import type { NormalizedFolder, NormalizedTag } from "../model";
import {
  DEFAULT_APPEARANCE,
  isDefaultReaderAppearance,
  type ReaderAppearance,
} from "../preferences";
import * as m from "../../../paraglide/messages.js";

export type ReaderToolbarMenu =
  "folder" | "tags" | "appearance" | "more" | null;

type UpdateAppearance = (
  updater: (prev: ReaderAppearance) => ReaderAppearance,
) => void;

export function ReaderMenus({
  article,
  folders,
  tags,
  allFolders,
  allTags,
  openMenu,
  setOpenMenu,
  toggleToolbarMenu,
  appearance,
  updateAppearance,
  busy,
  performWrite,
  copiedLink,
  copyOriginalUrl,
}: {
  article: LibraryArticle;
  folders: NormalizedFolder[];
  tags: NormalizedTag[];
  allFolders: NormalizedFolder[];
  allTags: NormalizedTag[];
  openMenu: ReaderToolbarMenu;
  setOpenMenu: (menu: ReaderToolbarMenu) => void;
  toggleToolbarMenu: (menu: NonNullable<ReaderToolbarMenu>) => void;
  appearance: ReaderAppearance;
  updateAppearance: UpdateAppearance;
  busy: boolean;
  performWrite: (operation: () => Promise<unknown>) => Promise<boolean>;
  copiedLink: boolean;
  copyOriginalUrl: () => Promise<void>;
}) {
  const themePreference = useThemePreference();
  const assignedFolderIds = useMemo(
    () => new Set(folders.map((item) => item.id)),
    [folders],
  );
  const assignedTagIds = useMemo(
    () => new Set(tags.map((item) => item.id)),
    [tags],
  );
  return (
    <>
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
                          style={item.color ? { color: item.color } : undefined}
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
                <p className="reader-popover-empty">{m.library_tags_empty()}</p>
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
          <AppearanceMenu
            themePreference={themePreference}
            appearance={appearance}
            updateAppearance={updateAppearance}
          />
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
                <span className="reader-menu-item-meta">{folders[0].name}</span>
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
    </>
  );
}

function AppearanceMenu({
  themePreference,
  appearance,
  updateAppearance,
}: {
  themePreference: ThemePreference;
  appearance: ReaderAppearance;
  updateAppearance: UpdateAppearance;
}) {
  const isDefaultAppearance = isDefaultReaderAppearance(appearance);
  return (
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

      <ReadingAppearanceControls
        appearance={appearance}
        updateAppearance={updateAppearance}
      />
      <div className="reader-appearance-row">
        <span className="reader-appearance-label">{m.reader_theme()}</span>
        <div className="reader-segmented" role="group">
          {(
            [
              ["light", m.reader_theme_light(), Sun],
              ["dark", m.reader_theme_dark(), Moon],
              ["system", m.reader_theme_system(), Monitor],
            ] as ReadonlyArray<readonly [ThemePreference, string, typeof Sun]>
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
  );
}
