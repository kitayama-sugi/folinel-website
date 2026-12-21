import { Link } from "@tanstack/react-router";
import {
  BookOpen,
  Columns2,
  ExternalLink,
  LayoutGrid,
  List as ListIcon,
  LogOut,
  Minus,
  Monitor,
  Moon,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Sun,
  UserRound,
  X,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { errorMessage } from "../../lib/api";
import {
  getLocale,
  LOCALE_OPTIONS,
  switchLocale,
  type Locale,
} from "../../lib/i18n";
import {
  setThemePreference,
  useThemePreference,
  type ThemePreference,
} from "../../lib/theme";
import * as m from "../../paraglide/messages.js";
import { formatAccountDate } from "../account/api";
import type { LibrarySort, LibraryViewMode } from "./model";
import {
  DEFAULT_APPEARANCE,
  isDefaultReaderAppearance,
  MAX_FONT_SIZE,
  MIN_FONT_SIZE,
  readStoredAppearance,
  writeStoredAppearance,
  type ReaderAppearance,
} from "./preferences";

type PreferencesTab = "general" | "library" | "reading" | "account";

export interface LibraryPreferencesModalProps {
  email: string | null;
  planLabel: string;
  planIsPaid: boolean;
  planExpiresAt: string | null;
  viewMode: LibraryViewMode;
  sort: LibrarySort;
  onChangeViewMode: (next: LibraryViewMode) => void;
  onChangeSort: (next: LibrarySort) => void;
  onClose: () => void;
}

export function LibraryPreferencesModal({
  email,
  planLabel,
  planIsPaid,
  planExpiresAt,
  viewMode,
  sort,
  onChangeViewMode,
  onChangeSort,
  onClose,
}: LibraryPreferencesModalProps) {
  const [tab, setTab] = useState<PreferencesTab>("general");
  const themePreference = useThemePreference();
  const currentLocale = getLocale();
  const [appearance, setAppearance] = useState<ReaderAppearance>(() =>
    readStoredAppearance(),
  );

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const updateAppearance = useCallback(
    (updater: (prev: ReaderAppearance) => ReaderAppearance) => {
      setAppearance((prev) => {
        const next = updater(prev);
        writeStoredAppearance(next);
        return next;
      });
    },
    [],
  );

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
      key: "account",
      label: m.library_preferences_account(),
      icon: UserRound,
    },
  ];

  const activeTabMeta = tabs.find((item) => item.key === tab) ?? tabs[0]!;
  const isDefaultReading = isDefaultReaderAppearance(appearance);

  return (
    <div
      className="composer-backdrop"
      role="presentation"
      onMouseDown={onClose}
    >
      <div
        className="preferences-modal"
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
          <nav className="preferences-nav-list" role="tablist">
            {tabs.map(({ key, label, icon: Icon }) => {
              const active = tab === key;
              return (
                <button
                  key={key}
                  type="button"
                  role="tab"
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

        <section className="preferences-panel" role="tabpanel">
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
              <div className="preferences-group">
                <div className="preferences-row">
                  <div className="preferences-row-copy">
                    <span className="preferences-row-label">
                      {m.library_preferences_theme()}
                    </span>
                    <span className="preferences-row-desc">
                      {m.library_preferences_theme_desc()}
                    </span>
                  </div>
                  <div className="preferences-control">
                    <div className="reader-segmented" role="group">
                      {(
                        [
                          ["system", m.reader_theme_system(), Monitor],
                          ["light", m.reader_theme_light(), Sun],
                          ["dark", m.reader_theme_dark(), Moon],
                        ] as ReadonlyArray<
                          readonly [ThemePreference, string, typeof Sun]
                        >
                      ).map(([value, label, Icon]) => (
                        <button
                          key={value}
                          type="button"
                          className={
                            themePreference === value ? "is-active" : ""
                          }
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

                <div className="preferences-row">
                  <div className="preferences-row-copy">
                    <span className="preferences-row-label">
                      {m.library_preferences_language()}
                    </span>
                    <span className="preferences-row-desc">
                      {m.library_preferences_language_desc()}
                    </span>
                  </div>
                  <div className="preferences-control">
                    <div className="reader-segmented" role="group">
                      {LOCALE_OPTIONS.map((option) => {
                        const active = option.code === currentLocale;
                        return (
                          <button
                            key={option.code}
                            type="button"
                            className={active ? "is-active" : ""}
                            aria-pressed={active}
                            onClick={() => {
                              if (!active) switchLocale(option.code as Locale);
                            }}
                          >
                            {option.nativeLabel}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {tab === "library" && (
              <div className="preferences-group">
                <div className="preferences-row">
                  <div className="preferences-row-copy">
                    <span className="preferences-row-label">
                      {m.library_preferences_view()}
                    </span>
                    <span className="preferences-row-desc">
                      {m.library_preferences_view_desc()}
                    </span>
                  </div>
                  <div className="preferences-control">
                    <div className="reader-segmented" role="group">
                      <button
                        type="button"
                        className={viewMode === "grid" ? "is-active" : ""}
                        aria-pressed={viewMode === "grid"}
                        onClick={() => onChangeViewMode("grid")}
                      >
                        <Columns2 size={13} aria-hidden="true" />
                        {m.library_view_grid()}
                      </button>
                      <button
                        type="button"
                        className={viewMode === "list" ? "is-active" : ""}
                        aria-pressed={viewMode === "list"}
                        onClick={() => onChangeViewMode("list")}
                      >
                        <ListIcon size={13} aria-hidden="true" />
                        {m.library_view_list()}
                      </button>
                    </div>
                  </div>
                </div>

                <div className="preferences-row">
                  <div className="preferences-row-copy">
                    <span className="preferences-row-label">
                      {m.library_preferences_sort()}
                    </span>
                    <span className="preferences-row-desc">
                      {m.library_preferences_sort_desc()}
                    </span>
                  </div>
                  <div className="preferences-control">
                    <select
                      className="preferences-select"
                      value={sort}
                      onChange={(event) =>
                        onChangeSort(event.target.value as LibrarySort)
                      }
                      aria-label={m.library_preferences_sort()}
                    >
                      <option value="newest">{m.library_sort_newest()}</option>
                      <option value="oldest">{m.library_sort_oldest()}</option>
                      <option value="title">{m.library_sort_title()}</option>
                    </select>
                  </div>
                </div>
              </div>
            )}

            {tab === "reading" && (
              <div className="preferences-group">
                <div className="preferences-section-lead">
                  <p>{m.library_preferences_reading_desc()}</p>
                  {!isDefaultReading && (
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

                <div className="preferences-row">
                  <div className="preferences-row-copy">
                    <span className="preferences-row-label">
                      {m.reader_font_family()}
                    </span>
                  </div>
                  <div className="preferences-control">
                    <div className="reader-segmented" role="group">
                      {(
                        [
                          ["sans", m.reader_font_sans()],
                          ["serif", m.reader_font_serif()],
                          ["mono", m.reader_font_mono()],
                        ] as const
                      ).map(([value, label]) => (
                        <button
                          key={value}
                          type="button"
                          className={
                            appearance.font === value ? "is-active" : ""
                          }
                          aria-pressed={appearance.font === value}
                          onClick={() =>
                            updateAppearance((prev) => ({
                              ...prev,
                              font: value,
                            }))
                          }
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="preferences-row">
                  <div className="preferences-row-copy">
                    <span className="preferences-row-label">
                      {m.reader_font_size()}
                    </span>
                  </div>
                  <div className="preferences-control">
                    <div className="reader-stepper" role="group">
                      <button
                        type="button"
                        disabled={appearance.size <= MIN_FONT_SIZE}
                        onClick={() =>
                          updateAppearance((prev) => ({
                            ...prev,
                            size: Math.max(MIN_FONT_SIZE, prev.size - 1),
                          }))
                        }
                        aria-label="-"
                      >
                        <Minus size={14} aria-hidden="true" />
                      </button>
                      <span className="reader-stepper-value">
                        {appearance.size}px
                      </span>
                      <button
                        type="button"
                        disabled={appearance.size >= MAX_FONT_SIZE}
                        onClick={() =>
                          updateAppearance((prev) => ({
                            ...prev,
                            size: Math.min(MAX_FONT_SIZE, prev.size + 1),
                          }))
                        }
                        aria-label="+"
                      >
                        <Plus size={14} aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </div>

                <div className="preferences-row">
                  <div className="preferences-row-copy">
                    <span className="preferences-row-label">
                      {m.reader_line_height()}
                    </span>
                  </div>
                  <div className="preferences-control">
                    <div className="reader-segmented" role="group">
                      {(
                        [
                          ["compact", m.reader_line_compact()],
                          ["standard", m.reader_line_standard()],
                          ["relaxed", m.reader_line_relaxed()],
                        ] as const
                      ).map(([value, label]) => (
                        <button
                          key={value}
                          type="button"
                          className={
                            appearance.lineHeight === value ? "is-active" : ""
                          }
                          aria-pressed={appearance.lineHeight === value}
                          onClick={() =>
                            updateAppearance((prev) => ({
                              ...prev,
                              lineHeight: value,
                            }))
                          }
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="preferences-row">
                  <div className="preferences-row-copy">
                    <span className="preferences-row-label">
                      {m.reader_width()}
                    </span>
                  </div>
                  <div className="preferences-control">
                    <div className="reader-segmented" role="group">
                      {(
                        [
                          ["narrow", m.reader_width_narrow()],
                          ["standard", m.reader_width_standard()],
                          ["wide", m.reader_width_wide()],
                        ] as const
                      ).map(([value, label]) => (
                        <button
                          key={value}
                          type="button"
                          className={
                            appearance.width === value ? "is-active" : ""
                          }
                          aria-pressed={appearance.width === value}
                          onClick={() =>
                            updateAppearance((prev) => ({
                              ...prev,
                              width: value,
                            }))
                          }
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {tab === "account" && (
              <div className="preferences-group">
                <div className="preferences-row">
                  <div className="preferences-row-copy">
                    <span className="preferences-row-label">
                      {m.library_preferences_account_email()}
                    </span>
                  </div>
                  <span className="preferences-row-value">
                    {email ?? "—"}
                  </span>
                </div>

                <div className="preferences-row">
                  <div className="preferences-row-copy">
                    <span className="preferences-row-label">
                      {m.library_preferences_account_plan()}
                    </span>
                    {planExpiresAt && (
                      <span className="preferences-row-desc">
                        {m.library_preferences_account_expires({
                          date: formatAccountDate(planExpiresAt),
                        })}
                      </span>
                    )}
                  </div>
                  <span
                    className={`library-plan-badge ${planIsPaid ? "is-paid" : ""}`}
                  >
                    {planLabel}
                  </span>
                </div>

                <div className="preferences-row">
                  <div className="preferences-row-copy">
                    <span className="preferences-row-label">
                      {m.library_preferences_account_manage()}
                    </span>
                    <span className="preferences-row-desc">
                      {m.library_preferences_account_manage_desc()}
                    </span>
                  </div>
                  <div className="preferences-control">
                    <Link
                      to="/account"
                      className="preferences-link-btn"
                      onClick={onClose}
                    >
                      <span>{m.nav_account()}</span>
                      <ExternalLink size={13} aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}

export function SignOutConfirmModal({
  busy,
  error,
  onClose,
  onConfirm,
}: {
  busy: boolean;
  error: unknown;
  onClose: () => void;
  onConfirm: () => void;
}) {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !busy) onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [busy, onClose]);

  return (
    <div
      className="composer-backdrop"
      role="presentation"
      onMouseDown={() => {
        if (!busy) onClose();
      }}
    >
      <div
        className="composer taxonomy-modal"
        role="alertdialog"
        aria-modal="true"
        aria-label={m.library_logout_confirm_title()}
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className="composer-head">
          <strong>{m.library_logout_confirm_title()}</strong>
          <button
            type="button"
            className="icon-button"
            onClick={onClose}
            disabled={busy}
            aria-label={m.library_close()}
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>

        <div className="taxonomy-modal-body">
          <p className="taxonomy-delete-copy">
            {m.library_logout_confirm_body()}
          </p>
          {error != null && (
            <p className="form-notice" role="alert">
              {errorMessage(error)}
            </p>
          )}
        </div>

        <div className="composer-actions">
          <button
            type="button"
            className="cta-secondary"
            onClick={onClose}
            disabled={busy}
          >
            {m.library_cancel()}
          </button>
          <button
            type="button"
            className="cta-danger"
            onClick={onConfirm}
            disabled={busy}
          >
            <LogOut size={15} aria-hidden="true" />
            <span>
              {busy
                ? m.account_logout_pending()
                : m.library_logout_confirm_action()}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
