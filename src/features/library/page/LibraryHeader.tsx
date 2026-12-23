import {
  ArrowUpDown,
  Check,
  Columns2,
  Folder,
  Hash,
  List as ListIcon,
  PanelLeft,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { LibrarySort } from "../model";
import * as m from "../../../paraglide/messages.js";
import type { LibraryFilters } from "./useLibraryFilters";
import { useDismissibleMenu } from "./useDismissibleMenu";

export function useLibraryHeader() {
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [mobileFilterOpen, setMobileFilterOpen] = useDismissibleMenu(
    "[data-mobile-filter-root]",
    false,
  );
  const searchInputRef = useRef<HTMLInputElement>(null);
  const mobileSearchInputRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (mobileSearchOpen) {
      mobileSearchInputRef.current?.focus();
    }
  }, [mobileSearchOpen]);

  return {
    searchInputRef,
    mobileSearchInputRef,
    mobileFilterOpen,
    setMobileFilterOpen,
    mobileSearchOpen,
    setMobileSearchOpen,
  };
}

export function LibraryHeader({
  filters,
  header,
  count,
  sidebarOpen,
  onOpenSidebar,
  onOpenDrawer,
}: {
  filters: LibraryFilters;
  header: ReturnType<typeof useLibraryHeader>;
  count: number;
  sidebarOpen: boolean;
  onOpenSidebar: () => void;
  onOpenDrawer: () => void;
}) {
  const {
    searchInputRef,
    mobileSearchInputRef,
    mobileSearchOpen,
    setMobileSearchOpen,
    mobileFilterOpen,
    setMobileFilterOpen,
  } = header;
  const {
    filter,
    setFilter,
    search,
    setSearch,
    sort,
    updateSort,
    viewMode,
    updateViewMode,
    clearAllFilters,
    headingTitle,
    hasActiveFilters,
  } = filters;
  return (
    <>
      <header className="library-header">
        <div className="library-header-left">
          {!sidebarOpen && (
            <button
              className="icon-button library-desktop-open"
              onClick={onOpenSidebar}
              type="button"
              title={m.library_open_sidebar()}
              aria-label={m.library_open_sidebar()}
            >
              <PanelLeft size={17} aria-hidden="true" />
            </button>
          )}
          <button
            className="icon-button library-mobile-open"
            onClick={onOpenDrawer}
            type="button"
            title={m.library_open_sidebar()}
            aria-label={m.library_open_sidebar()}
          >
            <PanelLeft size={17} aria-hidden="true" />
          </button>
          <div className="library-header-title">
            <h1>{headingTitle}</h1>
            <span className="library-count-pill">
              {m.library_count_items({ count: String(count) })}
            </span>
          </div>
        </div>

        <div className="library-header-actions">
          <label className="library-search">
            <Search size={15} aria-hidden="true" />
            <input
              ref={searchInputRef}
              aria-label={m.library_search_placeholder()}
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder={m.library_search_placeholder()}
            />
            {search ? (
              <button
                type="button"
                className="library-search-clear"
                onClick={() => setSearch("")}
                aria-label={m.library_clear_search()}
              >
                <X size={13} aria-hidden="true" />
              </button>
            ) : (
              <kbd className="library-search-kbd" aria-hidden="true">
                /
              </kbd>
            )}
          </label>

          <div className="library-sort-wrap">
            <ArrowUpDown size={13} aria-hidden="true" />
            <select
              className="library-sort"
              value={sort}
              onChange={(event) =>
                updateSort(event.target.value as LibrarySort)
              }
              aria-label={m.library_sort()}
            >
              <option value="newest">{m.library_sort_newest()}</option>
              <option value="oldest">{m.library_sort_oldest()}</option>
              <option value="title">{m.library_sort_title()}</option>
            </select>
          </div>

          <div
            className="library-view-toggle"
            role="group"
            aria-label={m.library_view_grid()}
          >
            <button
              type="button"
              className={viewMode === "grid" ? "is-active" : ""}
              onClick={() => updateViewMode("grid")}
              title={m.library_view_grid()}
              aria-label={m.library_view_grid()}
              aria-pressed={viewMode === "grid"}
            >
              <Columns2 size={15} aria-hidden="true" />
            </button>
            <button
              type="button"
              className={viewMode === "list" ? "is-active" : ""}
              onClick={() => updateViewMode("list")}
              title={m.library_view_list()}
              aria-label={m.library_view_list()}
              aria-pressed={viewMode === "list"}
            >
              <ListIcon size={15} aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="library-mobile-actions">
          <button
            type="button"
            className={`icon-button library-mobile-action-btn ${mobileSearchOpen || search.trim() ? "is-active" : ""}`}
            onClick={() => {
              setMobileFilterOpen(false);
              setMobileSearchOpen((open) => !open);
            }}
            aria-expanded={mobileSearchOpen}
            title={m.library_search_action()}
            aria-label={m.library_search_action()}
          >
            <Search size={17} aria-hidden="true" />
            {search.trim() && (
              <span className="library-action-dot" aria-hidden="true" />
            )}
          </button>

          <div
            className="library-mobile-filter-wrap"
            data-mobile-filter-root=""
          >
            <button
              type="button"
              className={`icon-button library-mobile-action-btn ${mobileFilterOpen || filter !== "all" || sort !== "newest" ? "is-active" : ""}`}
              onClick={() => {
                setMobileSearchOpen(false);
                setMobileFilterOpen((open) => !open);
              }}
              aria-haspopup="menu"
              aria-expanded={mobileFilterOpen}
              title={m.library_filter_action()}
              aria-label={m.library_filter_action()}
            >
              <SlidersHorizontal size={17} aria-hidden="true" />
              {(filter !== "all" || sort !== "newest") && (
                <span className="library-action-dot" aria-hidden="true" />
              )}
            </button>

            {mobileFilterOpen && (
              <div className="library-filter-popover" role="menu">
                <div className="library-popover-section">
                  <span className="library-popover-label">
                    {m.library_filter_section()}
                  </span>
                  <div className="library-popover-list">
                    {(
                      [
                        { id: "all", label: m.library_all() },
                        { id: "unread", label: m.library_unread() },
                        { id: "starred", label: m.library_starred() },
                        { id: "archived", label: m.library_archived() },
                      ] as const
                    ).map((option) => (
                      <button
                        key={option.id}
                        type="button"
                        role="menuitemradio"
                        aria-checked={filter === option.id}
                        className={`library-popover-option ${filter === option.id ? "is-selected" : ""}`}
                        onClick={() => {
                          setFilter(option.id);
                          setMobileFilterOpen(false);
                        }}
                      >
                        <span>{option.label}</span>
                        {filter === option.id && (
                          <Check size={14} aria-hidden="true" />
                        )}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="library-popover-divider" />

                <div className="library-popover-section">
                  <span className="library-popover-label">
                    {m.library_sort()}
                  </span>
                  <div className="library-popover-list">
                    {(
                      [
                        { id: "newest", label: m.library_sort_newest() },
                        { id: "oldest", label: m.library_sort_oldest() },
                        { id: "title", label: m.library_sort_title() },
                      ] as const
                    ).map((option) => (
                      <button
                        key={option.id}
                        type="button"
                        role="menuitemradio"
                        aria-checked={sort === option.id}
                        className={`library-popover-option ${sort === option.id ? "is-selected" : ""}`}
                        onClick={() => {
                          updateSort(option.id);
                          setMobileFilterOpen(false);
                        }}
                      >
                        <span>{option.label}</span>
                        {sort === option.id && (
                          <Check size={14} aria-hidden="true" />
                        )}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="library-popover-divider" />

                <div className="library-popover-section">
                  <span className="library-popover-label">
                    {m.library_view_section()}
                  </span>
                  <div className="library-popover-segmented">
                    <button
                      type="button"
                      className={viewMode === "grid" ? "is-active" : ""}
                      onClick={() => {
                        updateViewMode("grid");
                        setMobileFilterOpen(false);
                      }}
                    >
                      <Columns2 size={14} aria-hidden="true" />
                      <span>{m.library_view_grid()}</span>
                    </button>
                    <button
                      type="button"
                      className={viewMode === "list" ? "is-active" : ""}
                      onClick={() => {
                        updateViewMode("list");
                        setMobileFilterOpen(false);
                      }}
                    >
                      <ListIcon size={14} aria-hidden="true" />
                      <span>{m.library_view_list()}</span>
                    </button>
                  </div>
                </div>

                {(hasActiveFilters || sort !== "newest") && (
                  <>
                    <div className="library-popover-divider" />
                    <button
                      type="button"
                      className="library-popover-reset"
                      onClick={() => {
                        clearAllFilters();
                        updateSort("newest");
                        setMobileFilterOpen(false);
                      }}
                    >
                      {m.library_clear_filters()}
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      </header>

      {mobileSearchOpen && (
        <div className="library-mobile-search-bar">
          <label className="library-search library-mobile-search-field">
            <Search size={15} aria-hidden="true" />
            <input
              ref={mobileSearchInputRef}
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder={m.library_search_placeholder()}
            />
            {search && (
              <button
                type="button"
                className="library-search-clear"
                onClick={() => setSearch("")}
                aria-label={m.library_clear_search()}
              >
                <X size={13} aria-hidden="true" />
              </button>
            )}
          </label>
          <button
            type="button"
            className="library-mobile-search-cancel"
            onClick={() => setMobileSearchOpen(false)}
          >
            {m.library_cancel()}
          </button>
        </div>
      )}
    </>
  );
}

export function ActiveFilters({ filters }: { filters: LibraryFilters }) {
  const {
    filter,
    setFilter,
    setFolder,
    setTag,
    search,
    setSearch,
    activeFolder,
    activeTag,
    clearAllFilters,
    filterLabel,
    hasActiveFilters,
  } = filters;
  if (!hasActiveFilters) return null;
  return (
    <div className="library-active-filters">
      {filter !== "all" && (
        <button
          type="button"
          className="library-filter-chip"
          onClick={() => setFilter("all")}
        >
          <span>{filterLabel}</span>
          <X size={12} aria-hidden="true" />
        </button>
      )}
      {activeFolder && (
        <button
          type="button"
          className="library-filter-chip"
          onClick={() => setFolder(undefined)}
        >
          <Folder
            size={12}
            style={
              activeFolder.color ? { color: activeFolder.color } : undefined
            }
            aria-hidden="true"
          />
          <span>{activeFolder.name}</span>
          <X size={12} aria-hidden="true" />
        </button>
      )}
      {activeTag && (
        <button
          type="button"
          className="library-filter-chip"
          onClick={() => setTag(undefined)}
        >
          <Hash
            size={12}
            style={activeTag.color ? { color: activeTag.color } : undefined}
            aria-hidden="true"
          />
          <span>{activeTag.name}</span>
          <X size={12} aria-hidden="true" />
        </button>
      )}
      {search.trim() && (
        <button
          type="button"
          className="library-filter-chip"
          onClick={() => setSearch("")}
        >
          <Search size={11} aria-hidden="true" />
          <span>{m.library_filter_search_chip({ query: search.trim() })}</span>
          <X size={12} aria-hidden="true" />
        </button>
      )}
      <button
        type="button"
        className="library-clear-filters-btn"
        onClick={clearAllFilters}
      >
        {m.library_clear_filters()}
      </button>
    </div>
  );
}
