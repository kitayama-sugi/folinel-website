import { LogOut, Settings, UserRound } from "lucide-react";
import * as m from "../../../paraglide/messages.js";
import type { Dispatch, SetStateAction } from "react";

export function LibraryAccountMenu({
  email,
  planIsPaid,
  planLabel,
  accountMenuOpen,
  setAccountMenuOpen,
  onPreferences,
  onSignOut,
  syncStatus,
  refresh,
}: {
  email: string | null;
  planIsPaid: boolean;
  planLabel: string;
  accountMenuOpen: boolean;
  setAccountMenuOpen: Dispatch<SetStateAction<boolean>>;
  onPreferences: () => void;
  onSignOut: () => void;
  syncStatus: "synced" | "syncing" | "offline" | "error";
  refresh: () => void;
}) {
  const accountInitial = (email?.trim()[0] ?? "L").toUpperCase();
  const syncLabel =
    syncStatus === "offline"
      ? m.library_sync_offline()
      : syncStatus === "syncing"
        ? m.library_sync_syncing()
        : syncStatus === "error"
          ? m.library_sync_error()
          : m.library_sync_synced();

  return (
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
              onPreferences();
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
              onSignOut();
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
  );
}
