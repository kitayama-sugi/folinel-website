import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Archive,
  ChevronDown,
  CircleUserRound,
  Inbox,
  Library as LibraryIcon,
  Search,
  Settings,
  Star,
  X,
} from "lucide-react";
import { useCallback, useMemo, useState, type ReactNode } from "react";
import { useSessionToken } from "../features/auth/session";
import { loadLibrary, type LibraryArticle } from "../features/library/api";
import { LibraryReader } from "../features/library/reader";
import { errorMessage } from "../lib/api";
import { buildSocialMeta } from "../lib/site";
import * as m from "../paraglide/messages.js";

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

type Filter = "all" | "unread" | "starred" | "archived";

function LibraryRoute() {
  const token = useSessionToken();
  return <LibraryPage key={token ?? ""} token={token} />;
}

function LibraryPage({ token }: { token: string | null }) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { read } = Route.useSearch();
  const [filter, setFilter] = useState<Filter>("all");
  const [search, setSearch] = useState("");
  const [sidebar, setSidebar] = useState(true);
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
  const selected = library.data?.articles.find(
    (article) => article.entry.id === read,
  );
  const articles = useMemo(() => {
    const all = library.data?.articles ?? [];
    const text = search.trim().toLowerCase();
    return all
      .filter((article) => {
        const entry = article.entry;
        if (filter === "unread" && (entry.is_read || entry.is_archived))
          return false;
        if (filter === "starred" && !entry.is_starred) return false;
        if (filter === "archived" && !entry.is_archived) return false;
        return (
          !text ||
          `${entry.title} ${entry.author} ${entry.summary} ${article.markdown} ${article.note?.body ?? ""} ${article.marks.map((mark) => mark.note ?? "").join(" ")}`
            .toLowerCase()
            .includes(text)
        );
      })
      .sort((a, b) => b.entry.saved_at - a.entry.saved_at);
  }, [library.data?.articles, filter, search]);
  if (!token)
    return (
      <main className="library-loading">
        <p>{m.library_sign_in_required()}</p>
        <Link
          className="cta-primary"
          to="/login"
          search={{ library: read ?? "" }}
        >
          {m.nav_login()}
        </Link>
      </main>
    );
  if (library.isPending)
    return <main className="library-loading">{m.library_loading()}</main>;
  if (library.error)
    return (
      <main className="library-loading">
        <p>{errorMessage(library.error)}</p>
        <button className="cta-secondary" onClick={refresh} type="button">
          {m.account_reload()}
        </button>
      </main>
    );
  if (selected)
    return (
      <LibraryReader
        key={selected.entry.id}
        article={selected}
        onBack={() =>
          void navigate({ to: "/library", search: { read: undefined } })
        }
        onChanged={refresh}
      />
    );
  return (
    <div className="library-shell">
      <aside className={`library-sidebar ${sidebar ? "" : "is-collapsed"}`}>
        <div className="library-brand">
          <img src="/images/lateron-mark.svg" alt="" />
          <strong>Lateron</strong>
          <button
            className="icon-button"
            type="button"
            onClick={() => setSidebar(false)}
            aria-label={m.library_collapse()}
          >
            <ChevronDown size={17} />
          </button>
        </div>
        <nav className="library-nav">
          <SidebarItem
            icon={<LibraryIcon size={17} />}
            label={m.library_all()}
            active={filter === "all"}
            onClick={() => setFilter("all")}
          />
          <SidebarItem
            icon={<Inbox size={17} />}
            label={m.library_unread()}
            active={filter === "unread"}
            onClick={() => setFilter("unread")}
          />
          <SidebarItem
            icon={<Star size={17} />}
            label={m.library_starred()}
            active={filter === "starred"}
            onClick={() => setFilter("starred")}
          />
          <SidebarItem
            icon={<Archive size={17} />}
            label={m.library_archived()}
            active={filter === "archived"}
            onClick={() => setFilter("archived")}
          />
        </nav>
        <div className="library-sidebar-foot">
          <Link to="/account" className="library-nav-item">
            <Settings size={17} />
            {m.library_settings()}
          </Link>
          <Link to="/account" className="library-nav-item">
            <CircleUserRound size={17} />
            {m.nav_account()}
          </Link>
        </div>
      </aside>
      <main className="library-main">
        <header className="library-header">
          <button
            className={`icon-button ${sidebar ? "mobile-only" : ""}`}
            onClick={() => setSidebar(true)}
            type="button"
            aria-label={m.library_open_sidebar()}
          >
            <LibraryIcon size={18} />
          </button>
          <h1>
            {filter === "all"
              ? m.library_all()
              : filter === "unread"
                ? m.library_unread()
                : filter === "starred"
                  ? m.library_starred()
                  : m.library_archived()}
          </h1>
          <div className="library-header-actions">
            <label className="library-search">
              <Search size={16} />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder={m.library_search_placeholder()}
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  aria-label={m.library_clear_search()}
                >
                  <X size={14} />
                </button>
              )}
            </label>
            <button
              className="icon-button"
              type="button"
              onClick={refresh}
              aria-label={m.library_refresh()}
            >
              <span className={library.isFetching ? "spin" : ""}>↻</span>
            </button>
          </div>
        </header>
        <section className="library-grid-wrap">
          {articles.length ? (
            <div className="library-grid">
              {articles.map((article) => (
                <LibraryCard
                  key={article.entry.id}
                  article={article}
                  onOpen={() =>
                    void navigate({
                      to: "/library",
                      search: { read: article.entry.id },
                    })
                  }
                />
              ))}
            </div>
          ) : (
            <div className="library-empty">
              <LibraryIcon size={30} />
              <h2>{m.library_empty_title()}</h2>
              <p>{m.library_empty_description()}</p>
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
  active,
  onClick,
}: {
  icon: ReactNode;
  label: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      className={`library-nav-item ${active ? "is-active" : ""}`}
      type="button"
      onClick={onClick}
    >
      {icon}
      <span>{label}</span>
    </button>
  );
}

function LibraryCard({
  article,
  onOpen,
}: {
  article: LibraryArticle;
  onOpen: () => void;
}) {
  const entry = article.entry;
  const source = new URL(entry.canonical_url).hostname.replace(/^www\./, "");
  return (
    <button
      type="button"
      className={`library-card ${entry.is_read ? "is-read" : ""}`}
      onClick={onOpen}
    >
      {entry.cover_url ? (
        <img
          className="library-card-cover"
          src={entry.cover_url}
          alt=""
          loading="lazy"
        />
      ) : (
        <div className="library-card-cover library-card-cover-empty">
          <span>{source[0]?.toUpperCase() ?? "L"}</span>
        </div>
      )}
      <div className="library-card-body">
        <div className="library-card-source">
          <span>{source}</span>
          {entry.is_starred && <Star size={13} fill="currentColor" />}
        </div>
        <h2>{entry.title || m.library_untitled()}</h2>
        <p>{entry.author || entry.summary || source}</p>
        <div className="library-card-meta">
          <span>{new Date(entry.saved_at * 1000).toLocaleDateString()}</span>
          {article.marks.length > 0 && (
            <span>
              {article.marks.length} {m.library_annotations()}
            </span>
          )}
        </div>
      </div>
    </button>
  );
}
