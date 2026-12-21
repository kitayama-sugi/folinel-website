import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Archive,
  ArrowUpDown,
  BookOpen,
  ChevronDown,
  ChevronRight,
  Folder,
  FolderOpen,
  Hash,
  Inbox,
  LayoutGrid,
  Library as LibraryIcon,
  List as ListIcon,
  PanelLeft,
  PanelLeftClose,
  RefreshCw,
  Search,
  Star,
  UserRound,
  X,
} from "lucide-react";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { BrandLogo } from "../components/BrandLogo";
import { LanguageSwitcher } from "../components/LanguageSwitcher";
import { ThemeToggle } from "../components/ThemeToggle";
import { useNavAccount } from "../features/auth/hooks";
import { useSessionToken } from "../features/auth/session";
import {
  loadLibrary,
  setEntryFlag,
  watchLibraryEvents,
} from "../features/library/api";
import { LibraryItemCard } from "../features/library/LibraryItemCard";
import {
  buildLibraryIndex,
  filterArticles,
  type LibraryFilter,
  type LibrarySort,
  type LibraryViewMode,
} from "../features/library/model";
import { LibraryReader } from "../features/library/reader";
import { errorMessage } from "../lib/api";
import { buildSocialMeta } from "../lib/site";
import * as m from "../paraglide/messages.js";

const VIEW_MODE_KEY = "lateron.library.view-mode.v1";

export const Route = createFileRoute("/library")({
  validateSearch: (search: Record<string, unknown>) => ({
    read:
      typeof search.read === "string" && search.read.length <= 128
        ? search.read
        : undefined,
  }),
  head: () => ({
    meta: buildSocialMeta({
      title: m.library_title(),
      description: m.library_description(),
      pathname: "/library",
      noIndex: true,
    }),
  }),
  component: LibraryRoute,
});

function readStoredViewMode(): LibraryViewMode {
  if (typeof window === "undefined") return "grid";
  try {
    return window.localStorage.getItem(VIEW_MODE_KEY) === "list"
      ? "list"
      : "grid";
  } catch {
    return "grid";
  }
}

function LibraryRoute() {
  const token = useSessionToken();
  return <LibraryPage key={token ?? ""} token={token} />;
}

function LibraryPage({ token }: { token: string | null }) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { read } = Route.useSearch();
  const { email } = useNavAccount();

  const [filter, setFilter] = useState<LibraryFilter>("all");
  const [search, setSearch] = useState("");
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [sort, setSort] = useState<LibrarySort>("newest");
  const [viewMode, setViewMode] = useState<LibraryViewMode>("grid");
  const [folder, setFolder] = useState<string>();
  const [tag, setTag] = useState<string>();
  const [foldersOpen, setFoldersOpen] = useState(true);
  const [tagsOpen, setTagsOpen] = useState(true);
  const [mutatingId, setMutatingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<unknown>();

  const searchInputRef = useRef<HTMLInputElement>(null);
  const mutationRunning = useRef(false);

  useEffect(() => {
    setViewMode(readStoredViewMode());
  }, []);

  const updateViewMode = useCallback((next: LibraryViewMode) => {
    setViewMode(next);
    try {
      window.localStorage.setItem(VIEW_MODE_KEY, next);
    } catch {
      // ignore storage errors
    }
  }, []);

  const library = useQuery({
    queryKey: ["library", token],
    queryFn: ({ signal }) => loadLibrary(signal),
    enabled: Boolean(token),
    refetchInterval: 30_000,
    retry: false,
  });

  const refresh = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: ["library", token] });
  }, [queryClient, token]);

  useEffect(() => {
    if (!token) return;
    return watchLibraryEvents(refresh);
  }, [refresh, token]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && mobileDrawerOpen) {
        setMobileDrawerOpen(false);
        return;
      }
      if (
        event.key === "/" &&
        !read &&
        !event.metaKey &&
        !event.ctrlKey &&
        !event.altKey
      ) {
        const target = event.target as HTMLElement | null;
        if (
          target &&
          (target.tagName === "INPUT" ||
            target.tagName === "TEXTAREA" ||
            target.tagName === "SELECT" ||
            target.isContentEditable)
        ) {
          return;
        }
        event.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileDrawerOpen, read]);

  const index = useMemo(() => buildLibraryIndex(library.data), [library.data]);

  // If a previously selected folder or tag disappears after sync, reset cleanly.
  const activeFolder = folder ? index.folderById.get(folder) : undefined;
  const activeTag = tag ? index.tagById.get(tag) : undefined;

  const selected = useMemo(
    () => library.data?.articles.find((article) => article.entry.id === read),
    [library.data?.articles, read],
  );

  const articles = useMemo(
    () =>
      filterArticles(library.data?.articles ?? [], index, {
        filter,
        folder: activeFolder?.id,
        tag: activeTag?.id,
        search,
        sort,
      }),
    [
      library.data?.articles,
      index,
      filter,
      activeFolder?.id,
      activeTag?.id,
      search,
      sort,
    ],
  );

  const handleToggleFlag = useCallback(
    async (
      entryId: string,
      field: "is_read" | "is_starred" | "is_archived",
      nextValue: boolean,
    ) => {
      if (mutationRunning.current) return;
      mutationRunning.current = true;
      setMutatingId(entryId);
      setActionError(undefined);
      try {
        await setEntryFlag(entryId, field, nextValue);
        refresh();
      } catch (failure) {
        setActionError(failure);
      } finally {
        mutationRunning.current = false;
        setMutatingId(null);
      }
    },
    [refresh],
  );

  const clearAllFilters = useCallback(() => {
    setFilter("all");
    setFolder(undefined);
    setTag(undefined);
    setSearch("");
  }, []);

  if (!token) {
    return (
      <div className="library-state-shell">
        <header className="library-state-topbar">
          <BrandLogo />
          <div className="library-state-controls">
            <ThemeToggle />
            <LanguageSwitcher />
          </div>
        </header>
        <main className="library-state-main">
          <div className="library-state-card">
            <div className="library-state-icon">
              <BookOpen size={24} aria-hidden="true" />
            </div>
            <h1>{m.library_sign_in_required()}</h1>
            <p>{m.library_sign_in_description()}</p>
            <div className="library-state-actions">
              <Link
                className="cta-primary"
                to="/login"
                search={{ library: read ?? "" }}
              >
                {m.nav_login()}
              </Link>
              <Link className="cta-secondary" to="/">
                {m.library_back_home()}
              </Link>
            </div>
          </div>
        </main>
      </div>
    );
  }

  if (library.isPending) {
    return <LibraryLoadingSkeleton />;
  }

  if (library.error) {
    return (
      <div className="library-state-shell">
        <header className="library-state-topbar">
          <BrandLogo />
          <div className="library-state-controls">
            <ThemeToggle />
            <LanguageSwitcher />
          </div>
        </header>
        <main className="library-state-main">
          <div className="library-state-card">
            <div className="library-state-icon">
              <LibraryIcon size={24} aria-hidden="true" />
            </div>
            <h1>{m.library_error_title()}</h1>
            <p>{errorMessage(library.error)}</p>
            <div className="library-state-actions">
              <button className="cta-primary" onClick={refresh} type="button">
                <RefreshCw size={15} aria-hidden="true" />
                {m.account_reload()}
              </button>
              <Link className="cta-secondary" to="/account">
                {m.nav_account()}
              </Link>
            </div>
          </div>
        </main>
      </div>
    );
  }

  if (selected) {
    return (
      <LibraryReader
        key={selected.entry.id}
        article={selected}
        folders={index.articleFolders.get(selected.entry.id) ?? []}
        tags={index.articleTags.get(selected.entry.id) ?? []}
        onBack={() =>
          void navigate({ to: "/library", search: { read: undefined } })
        }
        onChanged={refresh}
      />
    );
  }

  const filterLabel =
    filter === "all"
      ? m.library_all()
      : filter === "unread"
        ? m.library_unread()
        : filter === "starred"
          ? m.library_starred()
          : m.library_archived();

  const headingTitle = activeFolder
    ? activeFolder.name
    : activeTag
      ? `#${activeTag.name}`
      : filterLabel;

  const hasActiveFilters = Boolean(
    filter !== "all" || activeFolder || activeTag || search.trim(),
  );

  const accountInitial = (email?.trim()[0] ?? "L").toUpperCase();

  return (
    <div className="library-shell">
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
            className="icon-button library-desktop-collapse"
            type="button"
            onClick={() => setSidebarOpen(false)}
            title={m.library_collapse()}
            aria-label={m.library_collapse()}
          >
            <PanelLeftClose size={16} aria-hidden="true" />
          </button>
          <button
            className="icon-button library-mobile-close"
            type="button"
            onClick={() => setMobileDrawerOpen(false)}
            aria-label={m.library_close()}
          >
            <X size={16} aria-hidden="true" />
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
              <span className="library-section-count">
                {index.folders.length}
              </span>
            </button>

            {foldersOpen && (
              <div className="library-section-list">
                {index.folders.length > 0 ? (
                  index.folders.map((item) => {
                    const isActive = activeFolder?.id === item.id;
                    return (
                      <SidebarItem
                        key={item.id}
                        icon={
                          isActive ? (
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
                          )
                        }
                        label={item.name}
                        count={item.count}
                        depth={item.depth}
                        active={isActive}
                        onClick={() => {
                          setFolder(isActive ? undefined : item.id);
                          setMobileDrawerOpen(false);
                        }}
                      />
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
              <span className="library-section-count">{index.tags.length}</span>
            </button>

            {tagsOpen && (
              <div className="library-tag-cloud">
                {index.tags.length > 0 ? (
                  index.tags.map((item) => {
                    const isActive = activeTag?.id === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        className={`library-tag-pill ${isActive ? "is-active" : ""}`}
                        aria-pressed={isActive}
                        onClick={() => {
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
                        <span className="library-tag-count">{item.count}</span>
                      </button>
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

        <div className="library-sidebar-foot">
          <Link to="/account" className="library-account-card">
            <span className="library-account-avatar" aria-hidden="true">
              {email ? accountInitial : <UserRound size={13} />}
            </span>
            <span className="library-account-copy">
              <strong>{m.nav_account()}</strong>
              {email && <small>{email}</small>}
            </span>
          </Link>
          <div className="library-sidebar-tools">
            <ThemeToggle />
            <LanguageSwitcher />
          </div>
        </div>
      </aside>

      <main className="library-main">
        <header className="library-header">
          <div className="library-header-left">
            {!sidebarOpen && (
              <button
                className="icon-button library-desktop-open"
                onClick={() => setSidebarOpen(true)}
                type="button"
                title={m.library_open_sidebar()}
                aria-label={m.library_open_sidebar()}
              >
                <PanelLeft size={17} aria-hidden="true" />
              </button>
            )}
            <button
              className="icon-button library-mobile-open"
              onClick={() => setMobileDrawerOpen(true)}
              type="button"
              aria-label={m.library_open_sidebar()}
            >
              <PanelLeft size={17} aria-hidden="true" />
            </button>
            <div className="library-header-title">
              <h1>{headingTitle}</h1>
              <span className="library-count-pill">
                {m.library_count_items({ count: String(articles.length) })}
              </span>
            </div>
          </div>

          <div className="library-header-actions">
            <label className="library-search">
              <Search size={15} aria-hidden="true" />
              <input
                ref={searchInputRef}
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
                onChange={(event) => setSort(event.target.value as LibrarySort)}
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
                <LayoutGrid size={15} aria-hidden="true" />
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

            <button
              className="icon-button"
              type="button"
              onClick={refresh}
              title={m.library_refresh()}
              aria-label={m.library_refresh()}
            >
              <RefreshCw
                size={15}
                className={library.isFetching ? "spin" : ""}
                aria-hidden="true"
              />
            </button>
          </div>
        </header>

        {actionError != null && (
          <div className="library-banner-notice" role="alert">
            <span>{errorMessage(actionError)}</span>
            <button
              type="button"
              className="icon-button"
              onClick={() => setActionError(undefined)}
              aria-label={m.library_close()}
            >
              <X size={14} aria-hidden="true" />
            </button>
          </div>
        )}

        {hasActiveFilters && (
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
                    activeFolder.color
                      ? { color: activeFolder.color }
                      : undefined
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
                  style={
                    activeTag.color ? { color: activeTag.color } : undefined
                  }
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
                <span>
                  {m.library_filter_search_chip({ query: search.trim() })}
                </span>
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
        )}

        <section className="library-content-wrap">
          {articles.length > 0 ? (
            <div
              className={viewMode === "grid" ? "library-grid" : "library-list"}
            >
              {articles.map((article) => (
                <LibraryItemCard
                  key={article.entry.id}
                  article={article}
                  viewMode={viewMode}
                  folders={index.articleFolders.get(article.entry.id) ?? []}
                  tags={index.articleTags.get(article.entry.id) ?? []}
                  busy={mutatingId !== null}
                  onOpen={() =>
                    void navigate({
                      to: "/library",
                      search: { read: article.entry.id },
                    })
                  }
                  onToggleFlag={(field, nextValue) =>
                    void handleToggleFlag(article.entry.id, field, nextValue)
                  }
                  onSelectFolder={(folderId) => setFolder(folderId)}
                  onSelectTag={(tagId) => setTag(tagId)}
                />
              ))}
            </div>
          ) : (
            <div className="library-empty">
              <div className="library-empty-icon">
                <LibraryIcon size={24} aria-hidden="true" />
              </div>
              <h2>
                {hasActiveFilters
                  ? m.library_filtered_empty_title()
                  : m.library_empty_title()}
              </h2>
              <p>
                {hasActiveFilters
                  ? m.library_filtered_empty_description()
                  : m.library_empty_description()}
              </p>
              {hasActiveFilters && (
                <button
                  type="button"
                  className="cta-secondary cta-sm"
                  onClick={clearAllFilters}
                >
                  {m.library_clear_filters()}
                </button>
              )}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}

function SidebarItem({
  icon,
  label,
  count,
  depth = 0,
  active,
  onClick,
}: {
  icon: ReactNode;
  label: string;
  count?: number;
  depth?: number;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      className={`library-nav-item ${active ? "is-active" : ""}`}
      type="button"
      aria-current={active ? "page" : undefined}
      style={depth > 0 ? { paddingLeft: `${12 + depth * 14}px` } : undefined}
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

function LibraryLoadingSkeleton() {
  return (
    <div
      className="library-shell library-skeleton-shell"
      role="status"
      aria-label={m.library_loading()}
    >
      <aside className="library-sidebar" aria-hidden="true">
        <div className="library-sidebar-head">
          <div className="skeleton-pill" style={{ width: 108, height: 26 }} />
        </div>
        <div className="library-nav">
          <div className="skeleton-line" style={{ width: "42%", height: 10 }} />
          <div className="skeleton-row" />
          <div className="skeleton-row" />
          <div className="skeleton-row" />
          <div className="skeleton-row" />
          <div className="library-sidebar-divider" />
          <div className="skeleton-line" style={{ width: "36%", height: 10 }} />
          <div className="skeleton-row" />
          <div className="skeleton-row" />
          <div className="library-sidebar-divider" />
          <div className="skeleton-line" style={{ width: "32%", height: 10 }} />
          <div className="skeleton-tags">
            <span className="skeleton-pill" style={{ width: 64, height: 26 }} />
            <span className="skeleton-pill" style={{ width: 78, height: 26 }} />
            <span className="skeleton-pill" style={{ width: 54, height: 26 }} />
          </div>
        </div>
      </aside>
      <main className="library-main" aria-hidden="true">
        <header className="library-header">
          <div className="skeleton-pill" style={{ width: 140, height: 24 }} />
          <div className="library-header-actions">
            <div className="skeleton-pill" style={{ width: 220, height: 36 }} />
            <div className="skeleton-pill" style={{ width: 96, height: 36 }} />
          </div>
        </header>
        <section className="library-content-wrap">
          <div className="library-grid">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div className="library-skeleton-card" key={idx}>
                <div className="library-skeleton-cover" />
                <div className="library-skeleton-body">
                  <div className="skeleton-line" style={{ width: "44%" }} />
                  <div
                    className="skeleton-line"
                    style={{ width: "92%", height: 15 }}
                  />
                  <div
                    className="skeleton-line"
                    style={{ width: "74%", height: 15 }}
                  />
                  <div className="skeleton-line" style={{ width: "58%" }} />
                </div>
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
