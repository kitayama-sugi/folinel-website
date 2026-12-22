import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Archive,
  ArrowUpDown,
  BookOpen,
  Check,
  ChevronDown,
  ChevronRight,
  CloudOff,
  Columns2,
  Folder,
  FolderOpen,
  FolderPlus,
  Hash,
  Inbox,
  Library as LibraryIcon,
  List as ListIcon,
  LogOut,
  PanelLeft,
  PanelLeftClose,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Settings,
  SlidersHorizontal,
  Star,
  Trash2,
  UserRound,
  WifiOff,
  X,
} from "lucide-react";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
  type TouchEvent as ReactTouchEvent,
} from "react";
import { BrandLogo } from "../components/BrandLogo";
import { LanguageSwitcher } from "../components/LanguageSwitcher";
import { ThemeToggle } from "../components/ThemeToggle";
import { currentMembership, getMemberships } from "../features/account/api";
import { signOut } from "../features/auth/api";
import { useNavAccount } from "../features/auth/hooks";
import { setSessionToken, useSessionToken } from "../features/auth/session";
import {
  createFolder,
  createTag,
  deleteFolder,
  deleteTag,
  loadLibrary,
  setEntryFlag,
  updateFolder,
  updateTag,
  watchLibraryEvents,
} from "../features/library/api";
import { LibraryItemCard } from "../features/library/LibraryItemCard";
import {
  buildLibraryIndex,
  computeMasonryColumnCount,
  descendantFolderIds,
  distributeMasonryColumns,
  estimateCardWeight,
  filterArticles,
  type LibraryFilter,
  type LibrarySort,
  type LibraryViewMode,
} from "../features/library/model";
import {
  LibraryPreferencesModal,
  SignOutConfirmModal,
} from "../features/library/PreferencesModal";
import {
  readStoredSort,
  readStoredViewMode,
  writeStoredSort,
  writeStoredViewMode,
} from "../features/library/preferences";
import { LibraryReader } from "../features/library/reader";
import {
  TaxonomyModal,
  type TaxonomyModalState,
} from "../features/library/TaxonomyModal";
import { ApiError, errorMessage } from "../lib/api";
import { buildSocialMeta } from "../lib/site";
import * as m from "../paraglide/messages.js";

type OpenMenuState = {
  kind: "folder" | "tag";
  id: string;
  openUp: boolean;
  alignLeft: boolean;
} | null;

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

function useMasonryColumnCount(): [(node: HTMLElement | null) => void, number] {
  const [element, setElement] = useState<HTMLElement | null>(null);
  const [columns, setColumns] = useState(2);
  useEffect(() => {
    if (typeof window === "undefined" || !element) return;

    const measure = (explicitWidth?: number) => {
      let width = explicitWidth;
      if (width == null) {
        const style = window.getComputedStyle(element);
        const padX =
          (parseFloat(style.paddingLeft) || 0) +
          (parseFloat(style.paddingRight) || 0);
        width = Math.max(0, element.clientWidth - padX);
      }
      const next = computeMasonryColumnCount(width);
      setColumns((current) => (current === next ? current : next));
    };

    measure();

    if (typeof ResizeObserver === "function") {
      const observer = new ResizeObserver((entries) => {
        const entry = entries[0];
        if (entry) {
          measure(entry.contentRect.width);
        } else {
          measure();
        }
      });
      observer.observe(element);
      return () => observer.disconnect();
    }

    const onResize = () => measure();
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [element]);
  return [setElement, columns];
}

function useOnlineStatus(): boolean {
  const [online, setOnline] = useState(true);
  useEffect(() => {
    if (typeof window === "undefined") return;
    setOnline(navigator.onLine !== false);
    const handleOnline = () => setOnline(true);
    const handleOffline = () => setOnline(false);
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);
  return online;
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
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);
  const [mutatingId, setMutatingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<unknown>();

  const [openMenu, setOpenMenu] = useState<OpenMenuState>(null);
  const [taxonomyModal, setTaxonomyModal] = useState<TaxonomyModalState | null>(
    null,
  );
  const [taxonomyBusy, setTaxonomyBusy] = useState(false);
  const [taxonomyError, setTaxonomyError] = useState<unknown>();
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [preferencesOpen, setPreferencesOpen] = useState(false);
  const [signOutConfirmOpen, setSignOutConfirmOpen] = useState(false);

  const searchInputRef = useRef<HTMLInputElement>(null);
  const mobileSearchInputRef = useRef<HTMLInputElement>(null);
  const longPressTimerRef = useRef<number | null>(null);
  const longPressOriginRef = useRef<{ x: number; y: number } | null>(null);
  const longPressTriggeredRef = useRef(false);
  const [setContentWrapEl, masonryColumnCount] = useMasonryColumnCount();
  const isOnline = useOnlineStatus();
  useEffect(() => {
    setViewMode(readStoredViewMode());
    setSort(readStoredSort());
  }, []);

  const updateViewMode = useCallback((next: LibraryViewMode) => {
    setViewMode(next);
    writeStoredViewMode(next);
  }, []);

  const updateSort = useCallback((next: LibrarySort) => {
    setSort(next);
    writeStoredSort(next);
  }, []);

  const memberships = useQuery({
    queryKey: ["account", "memberships"],
    queryFn: ({ signal }) => getMemberships(signal),
    enabled: Boolean(token),
    retry: false,
    staleTime: 30_000,
  });
  const membership = currentMembership(memberships.data);
  const planIsPaid = membership.label !== "Free";
  const planLabel = memberships.data
    ? planIsPaid
      ? membership.label
      : m.library_plan_free()
    : "—";

  const logout = useMutation({
    mutationFn: async () => {
      try {
        await signOut();
      } catch (error) {
        if (!(error instanceof ApiError && error.status === 401)) throw error;
      }
      await Promise.all([
        queryClient.cancelQueries({ queryKey: ["account"] }),
        queryClient.cancelQueries({ queryKey: ["library"] }),
      ]);
      queryClient.removeQueries({ queryKey: ["account"] });
      queryClient.removeQueries({ queryKey: ["library"] });
      setSessionToken(null);
    },
  });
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
    if (!token || typeof window === "undefined") return;
    const handleOnline = () => refresh();
    window.addEventListener("online", handleOnline);
    return () => window.removeEventListener("online", handleOnline);
  }, [refresh, token]);
  useEffect(() => {
    return () => {
      if (longPressTimerRef.current !== null) {
        window.clearTimeout(longPressTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!openMenu) return;
    const handlePointerDown = (event: globalThis.MouseEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest("[data-taxonomy-menu-root]")) return;
      setOpenMenu(null);
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpenMenu(null);
    };
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [openMenu]);

  useEffect(() => {
    if (!mobileFilterOpen) return;
    const handlePointerDown = (event: globalThis.MouseEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest("[data-mobile-filter-root]")) return;
      setMobileFilterOpen(false);
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMobileFilterOpen(false);
    };
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [mobileFilterOpen]);

  useEffect(() => {
    if (!accountMenuOpen) return;
    const handlePointerDown = (event: globalThis.MouseEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest("[data-account-menu-root]")) return;
      setAccountMenuOpen(false);
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setAccountMenuOpen(false);
    };
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [accountMenuOpen]);

  useEffect(() => {
    if (mobileSearchOpen) {
      mobileSearchInputRef.current?.focus();
    }
  }, [mobileSearchOpen]);

  useEffect(() => {
    const modalOpen =
      Boolean(taxonomyModal) || preferencesOpen || signOutConfirmOpen;
    const onKeyDown = (event: KeyboardEvent) => {
      if (
        event.key === "Escape" &&
        mobileDrawerOpen &&
        !modalOpen &&
        !accountMenuOpen
      ) {
        setMobileDrawerOpen(false);
        return;
      }
      if (
        event.key === "/" &&
        !read &&
        !modalOpen &&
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
  }, [
    accountMenuOpen,
    mobileDrawerOpen,
    preferencesOpen,
    read,
    signOutConfirmOpen,
    taxonomyModal,
  ]);
  const index = useMemo(() => buildLibraryIndex(library.data), [library.data]);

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

  const masonryColumns = useMemo(
    () =>
      distributeMasonryColumns(
        articles,
        masonryColumnCount,
        estimateCardWeight,
      ),
    [articles, masonryColumnCount],
  );

  const { prevArticle, nextArticle } = useMemo(() => {
    if (!selected) return { prevArticle: undefined, nextArticle: undefined };
    const list = articles.some((item) => item.entry.id === selected.entry.id)
      ? articles
      : (library.data?.articles ?? []);
    const idx = list.findIndex((item) => item.entry.id === selected.entry.id);
    if (idx < 0) return { prevArticle: undefined, nextArticle: undefined };
    const prev = idx > 0 ? list[idx - 1] : undefined;
    const next = idx < list.length - 1 ? list[idx + 1] : undefined;
    return {
      prevArticle: prev
        ? { id: prev.entry.id, title: prev.entry.title || m.library_untitled() }
        : undefined,
      nextArticle: next
        ? { id: next.entry.id, title: next.entry.title || m.library_untitled() }
        : undefined,
    };
  }, [articles, library.data?.articles, selected]);
  const handleToggleFlag = useCallback(
    async (
      entryId: string,
      field: "is_read" | "is_starred" | "is_archived",
      nextValue: boolean,
    ) => {
      if (mutatingId) return;
      setMutatingId(entryId);
      setActionError(undefined);
      try {
        await setEntryFlag(entryId, field, nextValue);
        refresh();
      } catch (failure) {
        setActionError(failure);
      } finally {
        setMutatingId(null);
      }
    },
    [mutatingId, refresh],
  );

  const openTaxonomyDialog = useCallback((next: TaxonomyModalState) => {
    setOpenMenu(null);
    setTaxonomyError(undefined);
    setTaxonomyModal(next);
  }, []);

  const runTaxonomyAction = useCallback(
    async (action: () => Promise<unknown>, after?: () => void) => {
      if (taxonomyBusy) return;
      setTaxonomyBusy(true);
      setTaxonomyError(undefined);
      try {
        await action();
        after?.();
        setTaxonomyModal(null);
        refresh();
      } catch (failure) {
        setTaxonomyError(failure);
      } finally {
        setTaxonomyBusy(false);
      }
    },
    [refresh, taxonomyBusy],
  );

  const openItemMenu = useCallback(
    (element: HTMLElement, kind: "folder" | "tag", id: string) => {
      const rect = element.getBoundingClientRect();
      const openUp = rect.bottom > window.innerHeight - 200;
      const alignLeft = kind === "tag" && rect.right < 185;
      setOpenMenu({ kind, id, openUp, alignLeft });
    },
    [],
  );

  const cancelLongPress = useCallback(() => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    longPressOriginRef.current = null;
  }, []);

  const startLongPress = useCallback(
    (
      event: ReactTouchEvent<HTMLElement>,
      kind: "folder" | "tag",
      id: string,
    ) => {
      if (event.touches.length !== 1) {
        cancelLongPress();
        return;
      }
      const touch = event.touches[0]!;
      const target = event.currentTarget;
      cancelLongPress();
      longPressTriggeredRef.current = false;
      longPressOriginRef.current = { x: touch.clientX, y: touch.clientY };
      longPressTimerRef.current = window.setTimeout(() => {
        longPressTimerRef.current = null;
        longPressOriginRef.current = null;
        longPressTriggeredRef.current = true;
        openItemMenu(target, kind, id);
        try {
          navigator.vibrate?.(10);
        } catch {
          // ignore unsupported vibration errors
        }
      }, 450);
    },
    [cancelLongPress, openItemMenu],
  );

  const moveLongPress = useCallback(
    (event: ReactTouchEvent<HTMLElement>) => {
      const origin = longPressOriginRef.current;
      const touch = event.touches[0];
      if (!origin || !touch) return;
      if (
        Math.abs(touch.clientX - origin.x) > 10 ||
        Math.abs(touch.clientY - origin.y) > 10
      ) {
        cancelLongPress();
      }
    },
    [cancelLongPress],
  );

  const handleTaxonomyKeyDown = useCallback(
    (
      event: ReactKeyboardEvent<HTMLElement>,
      kind: "folder" | "tag",
      id: string,
    ) => {
      if (
        event.key === "ContextMenu" ||
        (event.shiftKey && event.key === "F10")
      ) {
        event.preventDefault();
        openItemMenu(event.currentTarget, kind, id);
      }
    },
    [openItemMenu],
  );
  const handleSidebarToggleClose = useCallback(() => {
    setOpenMenu(null);
    if (mobileDrawerOpen) {
      setMobileDrawerOpen(false);
    } else {
      setSidebarOpen(false);
    }
  }, [mobileDrawerOpen]);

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
          <section className="library-state-card">
            <div className="library-state-icon" aria-hidden="true">
              <BookOpen size={20} />
            </div>
            <h1>{m.library_sign_in_required()}</h1>
            <p className="library-state-desc">
              {m.library_sign_in_description()}
            </p>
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
          </section>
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
          <section className="library-state-card" role="alert">
            <div className="library-state-icon" aria-hidden="true">
              {isOnline ? <CloudOff size={20} /> : <WifiOff size={20} />}
            </div>
            <h1>{m.library_error_title()}</h1>
            <p className="library-state-desc">{errorMessage(library.error)}</p>
            <div className="library-state-actions">
              <button
                className="cta-primary"
                onClick={refresh}
                disabled={library.isFetching}
                type="button"
              >
                <RefreshCw
                  size={15}
                  className={library.isFetching ? "is-spinning" : ""}
                  aria-hidden="true"
                />
                {m.account_reload()}
              </button>
              <Link className="cta-secondary" to="/">
                {m.library_back_home()}
              </Link>
            </div>
          </section>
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
        allFolders={index.folders}
        allTags={index.tags}
        prevArticle={prevArticle}
        nextArticle={nextArticle}
        onSelectArticle={(entryId) =>
          void navigate({ to: "/library", search: { read: entryId } })
        }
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
  const syncStatus: "synced" | "syncing" | "offline" | "error" = !isOnline
    ? "offline"
    : library.isFetching || mutatingId !== null || taxonomyBusy
      ? "syncing"
      : library.isError || actionError != null || taxonomyError != null
        ? "error"
        : "synced";
  const syncLabel =
    syncStatus === "offline"
      ? m.library_sync_offline()
      : syncStatus === "syncing"
        ? m.library_sync_syncing()
        : syncStatus === "error"
          ? m.library_sync_error()
          : m.library_sync_synced();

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
                        onContextMenu={(event) => {
                          event.preventDefault();
                          event.stopPropagation();
                          cancelLongPress();
                          openItemMenu(event.currentTarget, "folder", item.id);
                        }}
                        onTouchStart={(event) =>
                          startLongPress(event, "folder", item.id)
                        }
                        onTouchMove={moveLongPress}
                        onTouchEnd={cancelLongPress}
                        onTouchCancel={cancelLongPress}
                        onKeyDown={(event) =>
                          handleTaxonomyKeyDown(event, "folder", item.id)
                        }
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
                            if (longPressTriggeredRef.current) {
                              longPressTriggeredRef.current = false;
                              return;
                            }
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
                        onContextMenu={(event) => {
                          event.preventDefault();
                          event.stopPropagation();
                          cancelLongPress();
                          openItemMenu(event.currentTarget, "tag", item.id);
                        }}
                        onTouchStart={(event) =>
                          startLongPress(event, "tag", item.id)
                        }
                        onTouchMove={moveLongPress}
                        onTouchEnd={cancelLongPress}
                        onTouchCancel={cancelLongPress}
                        onKeyDown={(event) =>
                          handleTaxonomyKeyDown(event, "tag", item.id)
                        }
                      >
                        <button
                          type="button"
                          className="library-tag-pill-select"
                          aria-pressed={isActive}
                          onClick={() => {
                            if (longPressTriggeredRef.current) {
                              longPressTriggeredRef.current = false;
                              return;
                            }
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

        <div className="library-sidebar-foot" data-account-menu-root>
          {accountMenuOpen && (
            <div
              className="library-account-menu"
              role="menu"
              aria-label={m.library_account_menu_aria()}
            >
              <div className="library-account-menu-head">
                <span
                  className="library-account-menu-email"
                  title={email ?? m.nav_account()}
                >
                  {email ?? m.nav_account()}
                </span>
                <span
                  className={`library-plan-badge ${planIsPaid ? "is-paid" : ""}`}
                >
                  {planLabel}
                </span>
              </div>
              <div className="library-account-menu-divider" role="separator" />
              <button
                type="button"
                role="menuitem"
                className="library-account-menu-item"
                onClick={() => {
                  setAccountMenuOpen(false);
                  setMobileDrawerOpen(false);
                  setPreferencesOpen(true);
                }}
              >
                <Settings size={15} aria-hidden="true" />
                <span>{m.library_preferences()}</span>
              </button>
              <button
                type="button"
                role="menuitem"
                className="library-account-menu-item is-danger"
                onClick={() => {
                  setAccountMenuOpen(false);
                  setMobileDrawerOpen(false);
                  logout.reset();
                  setSignOutConfirmOpen(true);
                }}
              >
                <LogOut size={15} aria-hidden="true" />
                <span>{m.account_logout()}</span>
              </button>
            </div>
          )}
          <div className="library-account-row">
            <button
              type="button"
              className={`library-account-card ${accountMenuOpen ? "is-open" : ""}`}
              title={email ?? m.nav_account()}
              aria-haspopup="menu"
              aria-expanded={accountMenuOpen}
              onClick={() => setAccountMenuOpen((open) => !open)}
            >
              <span className="library-account-avatar" aria-hidden="true">
                {email ? accountInitial : <UserRound size={13} />}
              </span>
              <span className="library-account-email">
                {email ?? m.nav_account()}
              </span>
            </button>
            <button
              type="button"
              className={`library-sync-pill is-${syncStatus}`}
              onClick={refresh}
              disabled={syncStatus === "syncing"}
              title={m.library_refresh()}
              aria-label={`${syncLabel} · ${m.library_refresh()}`}
            >
              <span className="library-sync-dot" aria-hidden="true" />
              <span>{syncLabel}</span>
            </button>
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
              title={m.library_open_sidebar()}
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

        <section className="library-content-wrap" ref={setContentWrapEl}>
          {articles.length > 0 ? (
            viewMode === "grid" ? (
              <div className="library-masonry">
                {masonryColumns.map((column, colIndex) => (
                  <div className="library-masonry-col" key={colIndex}>
                    {column.map((article) => (
                      <LibraryItemCard
                        key={article.entry.id}
                        article={article}
                        viewMode={viewMode}
                        folders={
                          index.articleFolders.get(article.entry.id) ?? []
                        }
                        tags={index.articleTags.get(article.entry.id) ?? []}
                        busy={mutatingId === article.entry.id}
                        onOpen={() =>
                          void navigate({
                            to: "/library",
                            search: { read: article.entry.id },
                          })
                        }
                        onToggleFlag={(field, nextValue) =>
                          void handleToggleFlag(
                            article.entry.id,
                            field,
                            nextValue,
                          )
                        }
                        onSelectFolder={(folderId) => setFolder(folderId)}
                        onSelectTag={(tagId) => setTag(tagId)}
                      />
                    ))}
                  </div>
                ))}
              </div>
            ) : (
              <div className="library-list">
                {articles.map((article) => (
                  <LibraryItemCard
                    key={article.entry.id}
                    article={article}
                    viewMode={viewMode}
                    folders={index.articleFolders.get(article.entry.id) ?? []}
                    tags={index.articleTags.get(article.entry.id) ?? []}
                    busy={mutatingId === article.entry.id}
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
            )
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

      {taxonomyModal && (
        <TaxonomyModal
          key={`${taxonomyModal.kind}-${"folder" in taxonomyModal ? taxonomyModal.folder.id : "tag" in taxonomyModal ? taxonomyModal.tag.id : taxonomyModal.kind === "folder-create" ? (taxonomyModal.parentId ?? "root") : "new"}`}
          modal={taxonomyModal}
          folders={index.folders}
          busy={taxonomyBusy}
          error={taxonomyError}
          onClose={() => {
            if (!taxonomyBusy) {
              setTaxonomyModal(null);
              setTaxonomyError(undefined);
            }
          }}
          onSubmitFolderCreate={(name, parentId) =>
            void runTaxonomyAction(() => createFolder(name, parentId))
          }
          onSubmitFolderEdit={(id, name, parentId) =>
            void runTaxonomyAction(() => updateFolder(id, name, parentId))
          }
          onSubmitFolderDelete={(id) => {
            const removedIds = descendantFolderIds(index.folders, id);
            void runTaxonomyAction(
              () => deleteFolder(id),
              () => {
                if (folder && removedIds.has(folder)) {
                  setFolder(undefined);
                }
              },
            );
          }}
          onSubmitTagCreate={(name) =>
            void runTaxonomyAction(() => createTag(name))
          }
          onSubmitTagEdit={(id, name) =>
            void runTaxonomyAction(() => updateTag(id, name))
          }
          onSubmitTagDelete={(id) =>
            void runTaxonomyAction(
              () => deleteTag(id),
              () => {
                if (tag === id) setTag(undefined);
              },
            )
          }
        />
      )}
      {preferencesOpen && (
        <LibraryPreferencesModal
          email={email}
          planLabel={planLabel}
          planIsPaid={planIsPaid}
          planExpiresAt={membership.expiresAt}
          viewMode={viewMode}
          sort={sort}
          onChangeViewMode={updateViewMode}
          onChangeSort={updateSort}
          onClose={() => setPreferencesOpen(false)}
        />
      )}

      {signOutConfirmOpen && (
        <SignOutConfirmModal
          busy={logout.isPending}
          error={logout.error}
          onClose={() => {
            if (!logout.isPending) setSignOutConfirmOpen(false);
          }}
          onConfirm={() => logout.mutate()}
        />
      )}
    </div>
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
          <div className="library-masonry">
            {[0, 1].map((colIdx) => (
              <div className="library-masonry-col" key={colIdx}>
                {[0, 1, 2].map((cardIdx) => {
                  const showCover = (colIdx + cardIdx) % 2 === 0;
                  return (
                    <div
                      className="library-skeleton-card"
                      key={`${colIdx}-${cardIdx}`}
                    >
                      {showCover && <div className="library-skeleton-cover" />}
                      <div className="library-skeleton-body">
                        <div
                          className="skeleton-line"
                          style={{ width: "44%" }}
                        />
                        <div
                          className="skeleton-line"
                          style={{ width: "92%", height: 15 }}
                        />
                        <div
                          className="skeleton-line"
                          style={{ width: "74%", height: 15 }}
                        />
                        <div
                          className="skeleton-line"
                          style={{ width: "58%" }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
