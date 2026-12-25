import { X } from "lucide-react";
import { lazy, Suspense, useCallback, useEffect, useState } from "react";
import {
  LibraryPreferencesModal,
  SignOutConfirmModal,
  type PreferencesTab,
} from "./PreferencesModal";
import { errorMessage } from "../../lib/api";
import * as m from "../../paraglide/messages.js";
import {
  LibrarySignIn,
  LibraryLoadError,
  LibraryLoadingSkeleton,
} from "./page/LibraryStates";
import { useLibraryAccount } from "./page/useLibraryAccount";
import { useLibraryData } from "./page/useLibraryData";
import { useLibraryFilters } from "./page/useLibraryFilters";
import { LibraryArticles, useMasonryLayout } from "./page/LibraryArticles";
import {
  LibraryHeader,
  ActiveFilters,
  useLibraryHeader,
} from "./page/LibraryHeader";
import { LibraryAccountMenu } from "./page/LibraryAccountMenu";
import { useDismissibleMenu } from "./page/useDismissibleMenu";
import { useLibrarySidebar } from "./page/useLibrarySidebar";
import { LibrarySidebar } from "./page/LibrarySidebar";
import {
  LibraryTaxonomyDialog,
  useLibraryTaxonomy,
} from "./page/LibraryTaxonomy";
import { useBodyScrollLock } from "./useBodyScrollLock";

const LibraryReader = lazy(async () => ({
  default: (await import("./reader")).LibraryReader,
}));

export function LibraryPage({
  token,
  read,
  onRead,
}: {
  token: string | null;
  read?: string;
  onRead: (id: string | undefined) => void;
}) {
  const { email, planIsPaid, planLabel, planExpiresAt, logout } =
    useLibraryAccount(token);
  const {
    library,
    refresh,
    scheduleRefresh,
    isOnline,
    mutatingId,
    actionError,
    setActionError,
    handleToggleFlag,
  } = useLibraryData(token);
  const { index, articles, selected, prevArticle, nextArticle, filters } =
    useLibraryFilters(library.data, read);
  const {
    sort,
    updateSort,
    viewMode,
    updateViewMode,
    cardDisplay,
    updateCardDisplay,
  } = filters;
  const sidebar = useLibrarySidebar();
  const { sidebarOpen, setSidebarOpen, mobileDrawerOpen, setMobileDrawerOpen } =
    sidebar;
  const taxonomy = useLibraryTaxonomy(scheduleRefresh, sidebar.closeItemMenu);
  const { taxonomyModal, taxonomyBusy, taxonomyError, openTaxonomyDialog } =
    taxonomy;
  const [accountMenuOpen, setAccountMenuOpen] = useDismissibleMenu(
    "[data-account-menu-root]",
    false,
  );
  const [preferencesOpen, setPreferencesOpen] = useState(false);
  const [preferencesTab, setPreferencesTab] =
    useState<PreferencesTab>("general");
  const [signOutConfirmOpen, setSignOutConfirmOpen] = useState(false);
  useBodyScrollLock(
    mobileDrawerOpen ||
      preferencesOpen ||
      Boolean(taxonomyModal) ||
      signOutConfirmOpen,
  );

  const header = useLibraryHeader();
  const { searchInputRef } = header;
  const layout = useMasonryLayout(articles, viewMode === "grid" && !selected);
  const openPreferences = useCallback((nextTab: PreferencesTab = "general") => {
    setPreferencesTab(nextTab);
    setPreferencesOpen(true);
  }, []);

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
    searchInputRef,
    setMobileDrawerOpen,
    signOutConfirmOpen,
    taxonomyModal,
  ]);

  const localPreview = Boolean(import.meta.env.DEV && !token);
  if (!token && !localPreview) return <LibrarySignIn read={read} />;
  if (library.isPending) {
    return <LibraryLoadingSkeleton />;
  }

  if (library.error && !library.data) {
    return (
      <LibraryLoadError
        error={library.error}
        isOnline={isOnline}
        isFetching={library.isFetching}
        refresh={refresh}
      />
    );
  }

  // A background failure leaves a usable snapshot. Keep the reader and its draft mounted.
  const refreshNotice = library.isRefetchError && (
    <div className="library-banner-notice" role="alert">
      <span>{errorMessage(library.error)}</span>
      <button
        type="button"
        className="cta-secondary cta-sm"
        disabled={library.isFetching}
        onClick={refresh}
      >
        {m.account_reload()}
      </button>
    </div>
  );

  const preferencesModal = preferencesOpen && (
    <LibraryPreferencesModal
      initialTab={preferencesTab}
      email={email}
      planLabel={planLabel}
      planIsPaid={planIsPaid}
      planExpiresAt={planExpiresAt}
      viewMode={viewMode}
      sort={sort}
      cardDisplay={cardDisplay}
      onChangeViewMode={updateViewMode}
      onChangeSort={updateSort}
      onChangeCardDisplay={updateCardDisplay}
      onClose={() => setPreferencesOpen(false)}
    />
  );

  if (selected) {
    return (
      <>
        <Suspense fallback={<LibraryLoadingSkeleton />}>
          <LibraryReader
            key={selected.entry.id}
            article={selected}
            refreshNotice={refreshNotice}
            folders={index.articleFolders.get(selected.entry.id) ?? []}
            tags={index.articleTags.get(selected.entry.id) ?? []}
            allFolders={index.folders}
            allTags={index.tags}
            prevArticle={prevArticle}
            nextArticle={nextArticle}
            preferencesOpen={preferencesOpen}
            onOpenPreferences={openPreferences}
            onSelectArticle={onRead}
            onBack={() => onRead(undefined)}
            onChanged={scheduleRefresh}
          />
        </Suspense>
        {preferencesModal}
      </>
    );
  }

  const syncStatus = !isOnline
    ? "offline"
    : library.isFetching || mutatingId !== null || taxonomyBusy
      ? "syncing"
      : library.isError || actionError != null || taxonomyError != null
        ? "error"
        : "synced";

  return (
    <div className="library-shell">
      <LibrarySidebar
        sidebar={sidebar}
        index={index}
        filters={filters}
        openTaxonomyDialog={openTaxonomyDialog}
      >
        <LibraryAccountMenu
          email={email}
          planLabel={planLabel}
          planIsPaid={planIsPaid}
          accountMenuOpen={accountMenuOpen}
          setAccountMenuOpen={setAccountMenuOpen}
          onPreferences={() => {
            setMobileDrawerOpen(false);
            openPreferences("general");
          }}
          onSignOut={() => {
            setMobileDrawerOpen(false);
            logout.reset();
            setSignOutConfirmOpen(true);
          }}
          syncStatus={syncStatus}
          refresh={refresh}
        />
      </LibrarySidebar>
      <main className="library-main">
        <LibraryHeader
          header={header}
          filters={filters}
          count={articles.length}
          sidebarOpen={sidebarOpen}
          onOpenSidebar={() => setSidebarOpen(true)}
          onOpenDrawer={() => setMobileDrawerOpen(true)}
        />
        {refreshNotice}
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

        <ActiveFilters filters={filters} />
        <LibraryArticles
          articles={articles}
          index={index}
          filters={filters}
          layout={layout}
          mutatingId={mutatingId}
          handleToggleFlag={handleToggleFlag}
          onRead={onRead}
        />
      </main>

      <LibraryTaxonomyDialog
        taxonomy={taxonomy}
        folders={index.folders}
        filters={filters}
      />
      {preferencesModal}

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
