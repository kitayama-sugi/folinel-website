import {
  BookOpen,
  LayoutGrid,
  SlidersHorizontal,
  Sparkles,
  UserRound,
  X,
} from "lucide-react";
import { lazy, Suspense, useState } from "react";
import { useModalFocus } from "./useModalFocus";
import { useThemePreference } from "../../lib/theme";
import * as m from "../../paraglide/messages.js";
import { GeneralPreferences } from "./preferences/GeneralPreferences";
import { LibraryPreferences } from "./preferences/LibraryPreferences";
import {
  ReadingPreferences,
  useReadingPreferences,
} from "./preferences/ReadingPreferences";
import { AiAccount } from "./ai/AiAccount";
import { AccountPreferences } from "./preferences/AccountPreferences";
import type {
  LibraryPreferencesModalProps,
  PreferencesTab,
} from "./preferences/types";

export type { LibraryPreferencesModalProps, PreferencesTab };
export { SignOutConfirmModal } from "./preferences/SignOutConfirmModal";

const AiPreferencesSection = lazy(async () => ({
  default: (await import("./preferences/AiPreferencesSection"))
    .AiPreferencesSection,
}));

export function LibraryPreferencesModal({
  initialTab = "general",
  email,
  planLabel,
  planIsPaid,
  planExpiresAt,
  viewMode,
  sort,
  cardDisplay,
  onChangeViewMode,
  onChangeSort,
  onChangeCardDisplay,
  onClose,
}: LibraryPreferencesModalProps) {
  const [tab, setTab] = useState<PreferencesTab>(initialTab);
  const themePreference = useThemePreference();
  const reading = useReadingPreferences();
  const dialog = useModalFocus(onClose);

  const tabs: Array<{
    key: PreferencesTab;
    label: string;
    icon: typeof SlidersHorizontal;
  }> = [
    {
      key: "general",
      label: m.library_preferences_general(),
      icon: SlidersHorizontal,
    },
    {
      key: "library",
      label: m.library_preferences_library(),
      icon: LayoutGrid,
    },
    {
      key: "reading",
      label: m.library_preferences_reading(),
      icon: BookOpen,
    },
    {
      key: "ai",
      label: m.library_preferences_ai(),
      icon: Sparkles,
    },
    {
      key: "account",
      label: m.library_preferences_account(),
      icon: UserRound,
    },
  ];
  const activeTabMeta = tabs.find((item) => item.key === tab) ?? tabs[0]!;

  return (
    <div
      className="composer-backdrop"
      role="presentation"
      onMouseDown={onClose}
    >
      <div
        className="preferences-modal"
        ref={dialog}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={m.library_preferences()}
        onMouseDown={(event) => event.stopPropagation()}
      >
        <aside className="preferences-nav" aria-label={m.library_preferences()}>
          <div className="preferences-nav-head">
            <strong>{m.library_preferences()}</strong>
            <button
              type="button"
              className="icon-button preferences-mobile-close"
              onClick={onClose}
              aria-label={m.library_close()}
            >
              <X size={16} aria-hidden="true" />
            </button>
          </div>
          <nav
            className="preferences-nav-list"
            role="tablist"
            aria-label={m.library_preferences()}
            onKeyDown={(event) => {
              const keys = [
                "ArrowLeft",
                "ArrowRight",
                "ArrowUp",
                "ArrowDown",
                "Home",
                "End",
              ];
              if (!keys.includes(event.key)) return;
              event.preventDefault();
              const step =
                event.key === "ArrowLeft" || event.key === "ArrowUp" ? -1 : 1;
              const index =
                (tabs.indexOf(activeTabMeta) + step + tabs.length) %
                tabs.length;
              const next =
                event.key === "Home"
                  ? 0
                  : event.key === "End"
                    ? tabs.length - 1
                    : index;
              setTab(tabs[next]!.key);
              event.currentTarget.querySelectorAll("button")[next]?.focus();
            }}
          >
            {tabs.map(({ key, label, icon: Icon }) => {
              const active = tab === key;
              return (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  id={`preferences-${key}`}
                  aria-controls="preferences-panel"
                  tabIndex={active ? 0 : -1}
                  aria-selected={active}
                  className={`preferences-nav-item ${active ? "is-active" : ""}`}
                  onClick={() => setTab(key)}
                >
                  <Icon size={15} aria-hidden="true" />
                  <span>{label}</span>
                </button>
              );
            })}
          </nav>
        </aside>

        <section
          className="preferences-panel"
          role="tabpanel"
          id="preferences-panel"
          aria-labelledby={`preferences-${tab}`}
        >
          <header className="preferences-panel-head">
            <h2>{activeTabMeta.label}</h2>
            <button
              type="button"
              className="icon-button preferences-desktop-close"
              onClick={onClose}
              aria-label={m.library_close()}
            >
              <X size={16} aria-hidden="true" />
            </button>
          </header>

          <div className="preferences-panel-body">
            {tab === "general" && (
              <GeneralPreferences themePreference={themePreference} />
            )}
            {tab === "library" && (
              <LibraryPreferences
                viewMode={viewMode}
                sort={sort}
                cardDisplay={cardDisplay}
                onChangeViewMode={onChangeViewMode}
                onChangeSort={onChangeSort}
                onChangeCardDisplay={onChangeCardDisplay}
              />
            )}
            {tab === "reading" && <ReadingPreferences {...reading} />}
            {tab === "ai" && (
              <AiAccount>
                <Suspense fallback={<p role="status">{m.library_loading()}</p>}>
                  <AiPreferencesSection />
                </Suspense>
              </AiAccount>
            )}
            {tab === "account" && (
              <AccountPreferences
                email={email}
                planLabel={planLabel}
                planIsPaid={planIsPaid}
                planExpiresAt={planExpiresAt}
                onClose={onClose}
              />
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
