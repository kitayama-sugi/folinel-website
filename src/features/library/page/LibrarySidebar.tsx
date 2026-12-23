import {
  Archive,
  ChevronDown,
  ChevronRight,
  Folder,
  FolderOpen,
  FolderPlus,
  Hash,
  Inbox,
  Library as LibraryIcon,
  PanelLeftClose,
  Pencil,
  Plus,
  Star,
  Trash2,
} from "lucide-react";
import type { ReactNode } from "react";
import { BrandLogo } from "../../../components/BrandLogo";
import type { TaxonomyModalState } from "../TaxonomyModal";
import * as m from "../../../paraglide/messages.js";
import type { LibraryFilters } from "./useLibraryFilters";
import type { useLibrarySidebar } from "./useLibrarySidebar";
import type { LibraryIndex } from "../model";

export function LibrarySidebar({
  sidebar,
  filters,
  index,
  openTaxonomyDialog,
  children,
}: {
  sidebar: ReturnType<typeof useLibrarySidebar>;
  filters: Pick<
    LibraryFilters,
    | "filter"
    | "setFilter"
    | "activeFolder"
    | "activeTag"
    | "setFolder"
    | "setTag"
  >;
  index: LibraryIndex;
  openTaxonomyDialog: (next: TaxonomyModalState) => void;
  children: ReactNode;
}) {
  const { filter, setFilter, activeFolder, activeTag, setFolder, setTag } =
    filters;
  const {
    sidebarOpen,
    mobileDrawerOpen,
    setMobileDrawerOpen,
    foldersOpen,
    setFoldersOpen,
    tagsOpen,
    setTagsOpen,
    openMenu,
    handleSidebarToggleClose,
    itemMenuHandlers,
    consumeLongPress,
  } = sidebar;
  return (
    <>
      {mobileDrawerOpen && (
        <div
          className="library-mobile-backdrop"
          aria-hidden="true"
          onClick={() => setMobileDrawerOpen(false)}
        />
      )}

      <aside
        className={`library-sidebar ${sidebarOpen ? "" : "is-collapsed"} ${mobileDrawerOpen ? "is-mobile-open" : ""}`}
        aria-label={m.library_views()}
      >
        <div className="library-sidebar-head">
          <BrandLogo size="footer" />
          <button
            className="icon-button library-sidebar-panel-btn"
            type="button"
            onClick={handleSidebarToggleClose}
            title={m.library_collapse()}
            aria-label={m.library_collapse()}
          >
            <PanelLeftClose size={17} aria-hidden="true" />
          </button>
        </div>

        <nav className="library-nav">
          <div className="library-nav-group">
            <span className="library-section-heading">{m.library_views()}</span>
            <SidebarItem
              icon={<LibraryIcon size={16} aria-hidden="true" />}
              label={m.library_all()}
              count={index.counts.all}
              active={filter === "all" && !activeFolder && !activeTag}
              onClick={() => {
                setFilter("all");
                setFolder(undefined);
                setTag(undefined);
                setMobileDrawerOpen(false);
              }}
            />
            <SidebarItem
              icon={<Inbox size={16} aria-hidden="true" />}
              label={m.library_unread()}
              count={index.counts.unread}
              active={filter === "unread"}
              onClick={() => {
                setFilter("unread");
                setMobileDrawerOpen(false);
              }}
            />
            <SidebarItem
              icon={<Star size={16} aria-hidden="true" />}
              label={m.library_starred()}
              count={index.counts.starred}
              active={filter === "starred"}
              onClick={() => {
                setFilter("starred");
                setMobileDrawerOpen(false);
              }}
            />
            <SidebarItem
              icon={<Archive size={16} aria-hidden="true" />}
              label={m.library_archived()}
              count={index.counts.archived}
              active={filter === "archived"}
              onClick={() => {
                setFilter("archived");
                setMobileDrawerOpen(false);
              }}
            />
          </div>

          <div className="library-sidebar-divider" aria-hidden="true" />

          <section className="library-sidebar-section">
            <div className="library-section-bar">
              <button
                type="button"
                className="library-section-toggle"
                aria-expanded={foldersOpen}
                onClick={() => setFoldersOpen((open) => !open)}
              >
                <span className="library-section-toggle-left">
                  {foldersOpen ? (
                    <ChevronDown size={13} aria-hidden="true" />
                  ) : (
                    <ChevronRight size={13} aria-hidden="true" />
                  )}
                  <span>{m.library_folders()}</span>
                </span>
              </button>
              <button
                type="button"
                className="library-section-add"
                onClick={() =>
                  openTaxonomyDialog({ kind: "folder-create", parentId: null })
                }
                title={m.library_folder_new()}
                aria-label={m.library_folder_new()}
              >
                <Plus size={14} aria-hidden="true" />
              </button>
            </div>

            {foldersOpen && (
              <div className="library-section-list">
                {index.folders.length > 0 ? (
                  index.folders.map((item) => {
                    const isActive = activeFolder?.id === item.id;
                    const menuOpen =
                      openMenu?.kind === "folder" && openMenu.id === item.id;
                    return (
                      <div
                        key={item.id}
                        className={`library-folder-row ${isActive ? "is-active" : ""} ${menuOpen ? "has-menu-open" : ""}`}
                        data-taxonomy-menu-root=""
                        {...itemMenuHandlers("folder", item.id)}
                      >
                        <button
                          className="library-folder-select"
                          type="button"
                          aria-current={isActive ? "page" : undefined}
                          style={
                            item.depth > 0
                              ? { paddingLeft: `${10 + item.depth * 14}px` }
                              : undefined
                          }
                          onClick={() => {
                            if (consumeLongPress()) return;
                            setFolder(isActive ? undefined : item.id);
                            setMobileDrawerOpen(false);
                          }}
                        >
                          <span className="library-nav-icon">
                            {isActive ? (
                              <FolderOpen
                                size={15}
                                style={
                                  item.color ? { color: item.color } : undefined
                                }
                                aria-hidden="true"
                              />
                            ) : (
                              <Folder
                                size={15}
                                style={
                                  item.color ? { color: item.color } : undefined
                                }
                                aria-hidden="true"
                              />
                            )}
                          </span>
                          <span className="library-nav-label">{item.name}</span>
                        </button>
                        {menuOpen && (
                          <div
                            className={`library-item-menu ${openMenu.openUp ? "is-up" : ""}`}
                            role="menu"
                          >
                            <button
                              type="button"
                              role="menuitem"
                              onClick={() =>
                                openTaxonomyDialog({
                                  kind: "folder-create",
                                  parentId: item.id,
                                })
                              }
                            >
                              <FolderPlus size={14} aria-hidden="true" />
                              <span>{m.library_subfolder_new()}</span>
                            </button>
                            <button
                              type="button"
                              role="menuitem"
                              onClick={() =>
                                openTaxonomyDialog({
                                  kind: "folder-edit",
                                  folder: item,
                                })
                              }
                            >
                              <Pencil size={14} aria-hidden="true" />
                              <span>{m.library_folder_edit()}</span>
                            </button>
                            <button
                              type="button"
                              role="menuitem"
                              className="is-danger"
                              onClick={() =>
                                openTaxonomyDialog({
                                  kind: "folder-delete",
                                  folder: item,
                                })
                              }
                            >
                              <Trash2 size={14} aria-hidden="true" />
                              <span>{m.library_folder_delete()}</span>
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })
                ) : (
                  <p className="library-sidebar-empty">
                    {m.library_folders_empty()}
                  </p>
                )}
              </div>
            )}
          </section>

          <section className="library-sidebar-section">
            <div className="library-section-bar">
              <button
                type="button"
                className="library-section-toggle"
                aria-expanded={tagsOpen}
                onClick={() => setTagsOpen((open) => !open)}
              >
                <span className="library-section-toggle-left">
                  {tagsOpen ? (
                    <ChevronDown size={13} aria-hidden="true" />
                  ) : (
                    <ChevronRight size={13} aria-hidden="true" />
                  )}
                  <span>{m.library_tags()}</span>
                </span>
              </button>
              <button
                type="button"
                className="library-section-add"
                onClick={() => openTaxonomyDialog({ kind: "tag-create" })}
                title={m.library_tag_new()}
                aria-label={m.library_tag_new()}
              >
                <Plus size={14} aria-hidden="true" />
              </button>
            </div>

            {tagsOpen && (
              <div className="library-tag-cloud">
                {index.tags.length > 0 ? (
                  index.tags.map((item) => {
                    const isActive = activeTag?.id === item.id;
                    const menuOpen =
                      openMenu?.kind === "tag" && openMenu.id === item.id;
                    return (
                      <div
                        key={item.id}
                        className={`library-tag-item ${isActive ? "is-active" : ""} ${menuOpen ? "has-menu-open" : ""}`}
                        data-taxonomy-menu-root=""
                        {...itemMenuHandlers("tag", item.id)}
                      >
                        <button
                          type="button"
                          className="library-tag-pill-select"
                          aria-pressed={isActive}
                          onClick={() => {
                            if (consumeLongPress()) return;
                            setTag(isActive ? undefined : item.id);
                            setMobileDrawerOpen(false);
                          }}
                        >
                          <Hash
                            size={12}
                            className="library-tag-hash"
                            style={
                              !isActive && item.color
                                ? { color: item.color }
                                : undefined
                            }
                            aria-hidden="true"
                          />
                          <span className="library-tag-name">{item.name}</span>
                        </button>
                        {menuOpen && (
                          <div
                            className={`library-item-menu ${openMenu.openUp ? "is-up" : ""} ${openMenu.alignLeft ? "is-align-left" : ""}`}
                            role="menu"
                          >
                            <button
                              type="button"
                              role="menuitem"
                              onClick={() =>
                                openTaxonomyDialog({
                                  kind: "tag-edit",
                                  tag: item,
                                })
                              }
                            >
                              <Pencil size={14} aria-hidden="true" />
                              <span>{m.library_tag_edit()}</span>
                            </button>
                            <button
                              type="button"
                              role="menuitem"
                              className="is-danger"
                              onClick={() =>
                                openTaxonomyDialog({
                                  kind: "tag-delete",
                                  tag: item,
                                })
                              }
                            >
                              <Trash2 size={14} aria-hidden="true" />
                              <span>{m.library_tag_delete()}</span>
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })
                ) : (
                  <p className="library-sidebar-empty">
                    {m.library_tags_empty()}
                  </p>
                )}
              </div>
            )}
          </section>
        </nav>

        {children}
      </aside>
    </>
  );
}

function SidebarItem({
  icon,
  label,
  count,
  active,
  onClick,
}: {
  icon: ReactNode;
  label: string;
  count?: number;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      className={`library-nav-item ${active ? "is-active" : ""}`}
      type="button"
      aria-current={active ? "page" : undefined}
      onClick={onClick}
    >
      <span className="library-nav-icon">{icon}</span>
      <span className="library-nav-label">{label}</span>
      {typeof count === "number" && (
        <span className="library-nav-count">{count}</span>
      )}
    </button>
  );
}
