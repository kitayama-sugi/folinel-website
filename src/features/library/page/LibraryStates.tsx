import { Link } from "@tanstack/react-router";
import { BookOpen, CloudOff, RefreshCw, WifiOff } from "lucide-react";
import type { ReactNode } from "react";
import { BrandLogo } from "../../../components/BrandLogo";
import { LanguageSwitcher } from "../../../components/LanguageSwitcher";
import { ThemeToggle } from "../../../components/ThemeToggle";
import { errorMessage } from "../../../lib/api";
import * as m from "../../../paraglide/messages.js";

function StateShell({ children }: { children: ReactNode }) {
  return (
    <div className="library-state-shell">
      <header className="library-state-topbar">
        <BrandLogo />
        <div className="library-state-controls">
          <ThemeToggle />
          <LanguageSwitcher />
        </div>
      </header>
      <main className="library-state-main">{children}</main>
    </div>
  );
}

export function LibrarySignIn({ read }: { read?: string }) {
  return (
    <StateShell>
      <section className="library-state-card">
        <div className="library-state-icon" aria-hidden="true">
          <BookOpen size={20} />
        </div>
        <h1>{m.library_sign_in_required()}</h1>
        <p className="library-state-desc">{m.library_sign_in_description()}</p>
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
    </StateShell>
  );
}

export function LibraryLoadError({
  error,
  isOnline,
  isFetching,
  refresh,
}: {
  error: unknown;
  isOnline: boolean;
  isFetching: boolean;
  refresh: () => void;
}) {
  return (
    <StateShell>
      <section className="library-state-card" role="alert">
        <div className="library-state-icon" aria-hidden="true">
          {isOnline ? <CloudOff size={20} /> : <WifiOff size={20} />}
        </div>
        <h1>{m.library_error_title()}</h1>
        <p className="library-state-desc">{errorMessage(error)}</p>
        <div className="library-state-actions">
          <button
            className="cta-primary"
            onClick={refresh}
            disabled={isFetching}
            type="button"
          >
            <RefreshCw
              size={15}
              className={isFetching ? "is-spinning" : ""}
              aria-hidden="true"
            />
            {m.account_reload()}
          </button>
          <Link className="cta-secondary" to="/">
            {m.library_back_home()}
          </Link>
        </div>
      </section>
    </StateShell>
  );
}

export function LibraryLoadingSkeleton() {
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
