import { Link } from "@tanstack/react-router";
import {
  AlertCircle,
  BookOpen,
  Check,
  ChevronDown,
  ChevronRight,
  Columns2,
  ExternalLink,
  Eye,
  EyeOff,
  LayoutGrid,
  List as ListIcon,
  LogOut,
  Minus,
  Monitor,
  Moon,
  Plus,
  RefreshCw,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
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
  AI_PROVIDER_PRESETS,
  applyPresetToConfig,
  DEFAULT_AI_CONFIG,
  fetchAiModels,
  readAiConfig,
  testAiConnection,
  writeAiConfig,
  type AiConfig,
} from "./ai";
import {
  DEFAULT_APPEARANCE,
  isDefaultReaderAppearance,
  MAX_FONT_SIZE,
  MIN_FONT_SIZE,
  readStoredAppearance,
  writeStoredAppearance,
  type ReaderAppearance,
} from "./preferences";

export type PreferencesTab =
  "general" | "library" | "reading" | "ai" | "account";

export interface LibraryPreferencesModalProps {
  initialTab?: PreferencesTab;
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
  initialTab = "general",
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
  const [tab, setTab] = useState<PreferencesTab>(initialTab);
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

            {tab === "ai" && <AiPreferencesSection />}

            {tab === "account" && (
              <div className="preferences-group">
                <div className="preferences-row">
                  <div className="preferences-row-copy">
                    <span className="preferences-row-label">
                      {m.library_preferences_account_email()}
                    </span>
                  </div>
                  <span className="preferences-row-value">{email ?? "—"}</span>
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

function hasCustomAiParams(config: AiConfig): boolean {
  return (
    config.temperature !== DEFAULT_AI_CONFIG.temperature ||
    config.topP !== DEFAULT_AI_CONFIG.topP ||
    config.maxTokens !== DEFAULT_AI_CONFIG.maxTokens ||
    config.presencePenalty !== DEFAULT_AI_CONFIG.presencePenalty ||
    config.frequencyPenalty !== DEFAULT_AI_CONFIG.frequencyPenalty ||
    config.contextMessages !== DEFAULT_AI_CONFIG.contextMessages ||
    config.stream !== DEFAULT_AI_CONFIG.stream ||
    Boolean(config.systemPrompt.trim())
  );
}

function parseOptionalNumber(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? parsed : null;
}

function AiPreferencesSection() {
  const [draft, setDraft] = useState<AiConfig>(() => readAiConfig());
  const [showKey, setShowKey] = useState(false);
  const [advancedOpen, setAdvancedOpen] = useState(() =>
    hasCustomAiParams(draft),
  );
  const [fetchingModels, setFetchingModels] = useState(false);
  const [fetchedModels, setFetchedModels] = useState<string[]>([]);
  const [modelFetchState, setModelFetchState] = useState<{
    kind: "ok" | "error";
    message: string;
  } | null>(null);
  const [testing, setTesting] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [testState, setTestState] = useState<{
    kind: "ok" | "error";
    message: string;
  } | null>(null);

  useEffect(() => {
    if (!savedNotice) return;
    const timer = window.setTimeout(() => setSavedNotice(false), 1800);
    return () => window.clearTimeout(timer);
  }, [savedNotice]);

  const selectedPreset =
    AI_PROVIDER_PRESETS.find((item) => item.id === draft.presetId) ??
    AI_PROVIDER_PRESETS[AI_PROVIDER_PRESETS.length - 1]!;

  const paramsModified = hasCustomAiParams(draft);

  const handleSave = () => {
    const saved = writeAiConfig(draft);
    setDraft(saved);
    setSavedNotice(true);
    window.dispatchEvent(new Event("lateron-ai-config-change"));
  };

  const handleFetchModels = async () => {
    setFetchingModels(true);
    setModelFetchState(null);
    try {
      const models = await fetchAiModels(draft);
      setFetchedModels(models);
      if (models.length === 0) {
        setModelFetchState({
          kind: "error",
          message: m.reader_ai_models_empty(),
        });
      } else {
        setModelFetchState({
          kind: "ok",
          message: m.reader_ai_models_loaded({ count: String(models.length) }),
        });
        if (!draft.model.trim()) {
          setDraft((prev) => ({ ...prev, model: models[0]! }));
        }
      }
    } catch (failure) {
      setModelFetchState({
        kind: "error",
        message:
          failure instanceof Error && failure.message
            ? failure.message
            : m.reader_ai_error_prefix(),
      });
    } finally {
      setFetchingModels(false);
    }
  };

  const handleResetParams = () => {
    setDraft((prev) => ({
      ...prev,
      temperature: DEFAULT_AI_CONFIG.temperature,
      topP: DEFAULT_AI_CONFIG.topP,
      maxTokens: DEFAULT_AI_CONFIG.maxTokens,
      presencePenalty: DEFAULT_AI_CONFIG.presencePenalty,
      frequencyPenalty: DEFAULT_AI_CONFIG.frequencyPenalty,
      contextMessages: DEFAULT_AI_CONFIG.contextMessages,
      stream: DEFAULT_AI_CONFIG.stream,
      systemPrompt: DEFAULT_AI_CONFIG.systemPrompt,
    }));
  };

  const handleTest = async () => {
    setTesting(true);
    setTestState(null);
    try {
      await testAiConnection(draft);
      setTestState({ kind: "ok", message: m.reader_ai_test_ok() });
    } catch (failure) {
      setTestState({
        kind: "error",
        message:
          failure instanceof Error && failure.message
            ? failure.message
            : m.reader_ai_error_prefix(),
      });
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="preferences-ai">
      <div className="ai-field">
        <span className="ai-field-label">{m.reader_ai_preset()}</span>
        <div className="ai-preset-row">
          {AI_PROVIDER_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              className={`ai-preset-chip ${draft.presetId === preset.id ? "is-active" : ""}`}
              onClick={() => {
                setTestState(null);
                setModelFetchState(null);
                setFetchedModels([]);
                setDraft((prev) => applyPresetToConfig(prev, preset.id));
              }}
            >
              {preset.id === "custom"
                ? m.reader_ai_preset_custom()
                : preset.label}
            </button>
          ))}
        </div>
      </div>

      <div className="ai-field">
        <span className="ai-field-label">{m.reader_ai_protocol()}</span>
        <div className="ai-protocol-row">
          <button
            type="button"
            className={`ai-protocol-btn ${draft.protocol === "openai" ? "is-active" : ""}`}
            onClick={() =>
              setDraft((prev) => ({ ...prev, protocol: "openai" }))
            }
          >
            {m.reader_ai_protocol_openai()}
          </button>
          <button
            type="button"
            className={`ai-protocol-btn ${draft.protocol === "anthropic" ? "is-active" : ""}`}
            onClick={() =>
              setDraft((prev) => ({ ...prev, protocol: "anthropic" }))
            }
          >
            {m.reader_ai_protocol_anthropic()}
          </button>
        </div>
      </div>

      <label className="ai-field">
        <span className="ai-field-label">{m.reader_ai_base_url()}</span>
        <input
          type="url"
          value={draft.baseUrl}
          onChange={(event) => {
            setTestState(null);
            setModelFetchState(null);
            setDraft((prev) => ({ ...prev, baseUrl: event.target.value }));
          }}
          placeholder="https://api.deepseek.com/v1"
          autoComplete="off"
          spellCheck={false}
        />
      </label>

      <label className="ai-field">
        <span className="ai-field-label">{m.reader_ai_api_key()}</span>
        <div className="ai-key-input">
          <input
            type={showKey ? "text" : "password"}
            value={draft.apiKey}
            onChange={(event) => {
              setTestState(null);
              setDraft((prev) => ({ ...prev, apiKey: event.target.value }));
            }}
            placeholder="sk-..."
            autoComplete="off"
            spellCheck={false}
          />
          <button
            type="button"
            className="ai-key-toggle"
            onClick={() => setShowKey((visible) => !visible)}
            aria-label={
              showKey ? m.reader_ai_hide_key() : m.reader_ai_show_key()
            }
          >
            {showKey ? (
              <EyeOff size={15} aria-hidden="true" />
            ) : (
              <Eye size={15} aria-hidden="true" />
            )}
          </button>
        </div>
      </label>

      <div className="ai-field">
        <div className="ai-field-row">
          <span className="ai-field-label">{m.reader_ai_model()}</span>
          <button
            type="button"
            className="ai-fetch-models-btn"
            disabled={fetchingModels || !draft.baseUrl.trim()}
            onClick={() => void handleFetchModels()}
          >
            <RefreshCw
              size={12}
              aria-hidden="true"
              className={fetchingModels ? "is-spinning" : ""}
            />
            <span>
              {fetchingModels
                ? m.reader_ai_fetching_models()
                : m.reader_ai_fetch_models()}
            </span>
          </button>
        </div>
        <input
          type="text"
          value={draft.model}
          onChange={(event) => {
            setTestState(null);
            setDraft((prev) => ({ ...prev, model: event.target.value }));
          }}
          placeholder={selectedPreset.placeholderModel}
          aria-label={m.reader_ai_model()}
          autoComplete="off"
          spellCheck={false}
        />
        {fetchedModels.length > 0 && (
          <select
            className="ai-model-select"
            value={fetchedModels.includes(draft.model) ? draft.model : ""}
            onChange={(event) => {
              if (!event.target.value) return;
              setTestState(null);
              setDraft((prev) => ({ ...prev, model: event.target.value }));
            }}
            aria-label={m.reader_ai_select_model()}
          >
            <option value="">{m.reader_ai_select_model()}</option>
            {fetchedModels.map((modelId) => (
              <option key={modelId} value={modelId}>
                {modelId}
              </option>
            ))}
          </select>
        )}
        {modelFetchState && (
          <p
            className={`ai-model-status ${modelFetchState.kind === "ok" ? "is-ok" : "is-error"}`}
          >
            {modelFetchState.message}
          </p>
        )}
      </div>

      <div className="ai-advanced-section">
        <button
          type="button"
          className="ai-advanced-toggle"
          onClick={() => setAdvancedOpen((open) => !open)}
        >
          <span>{m.reader_ai_advanced()}</span>
          {advancedOpen ? (
            <ChevronDown size={14} aria-hidden="true" />
          ) : (
            <ChevronRight size={14} aria-hidden="true" />
          )}
        </button>
        {advancedOpen && (
          <div className="ai-advanced-body">
            <label className="ai-field">
              <div className="ai-field-row">
                <span className="ai-field-label">
                  {m.reader_ai_temperature()}
                </span>
                <span className="ai-temp-value">
                  {draft.temperature.toFixed(1)}
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={2}
                step={0.1}
                value={draft.temperature}
                onChange={(event) =>
                  setDraft((prev) => ({
                    ...prev,
                    temperature: Number(event.target.value),
                  }))
                }
              />
            </label>

            <div className="ai-param-grid">
              <label className="ai-field">
                <span className="ai-field-label">{m.reader_ai_top_p()}</span>
                <input
                  type="number"
                  min={0}
                  max={1}
                  step={0.05}
                  value={draft.topP ?? ""}
                  placeholder={m.reader_ai_param_auto()}
                  onChange={(event) =>
                    setDraft((prev) => ({
                      ...prev,
                      topP: parseOptionalNumber(event.target.value),
                    }))
                  }
                />
              </label>

              <label className="ai-field">
                <span className="ai-field-label">
                  {m.reader_ai_max_tokens()}
                </span>
                <input
                  type="number"
                  min={1}
                  max={200000}
                  step={256}
                  value={draft.maxTokens ?? ""}
                  placeholder={m.reader_ai_param_auto()}
                  onChange={(event) =>
                    setDraft((prev) => ({
                      ...prev,
                      maxTokens: parseOptionalNumber(event.target.value),
                    }))
                  }
                />
              </label>

              <label className="ai-field">
                <span className="ai-field-label">
                  {m.reader_ai_context_messages()}
                </span>
                <input
                  type="number"
                  min={0}
                  max={100}
                  step={1}
                  value={draft.contextMessages}
                  placeholder={m.reader_ai_param_unlimited()}
                  onChange={(event) => {
                    const parsed = parseOptionalNumber(event.target.value);
                    setDraft((prev) => ({
                      ...prev,
                      contextMessages:
                        parsed === null
                          ? 0
                          : Math.max(0, Math.min(100, Math.round(parsed))),
                    }));
                  }}
                />
              </label>

              {draft.protocol === "openai" && (
                <>
                  <label className="ai-field">
                    <span className="ai-field-label">
                      {m.reader_ai_presence_penalty()}
                    </span>
                    <input
                      type="number"
                      min={-2}
                      max={2}
                      step={0.1}
                      value={draft.presencePenalty ?? ""}
                      placeholder={m.reader_ai_param_auto()}
                      onChange={(event) =>
                        setDraft((prev) => ({
                          ...prev,
                          presencePenalty: parseOptionalNumber(
                            event.target.value,
                          ),
                        }))
                      }
                    />
                  </label>

                  <label className="ai-field">
                    <span className="ai-field-label">
                      {m.reader_ai_frequency_penalty()}
                    </span>
                    <input
                      type="number"
                      min={-2}
                      max={2}
                      step={0.1}
                      value={draft.frequencyPenalty ?? ""}
                      placeholder={m.reader_ai_param_auto()}
                      onChange={(event) =>
                        setDraft((prev) => ({
                          ...prev,
                          frequencyPenalty: parseOptionalNumber(
                            event.target.value,
                          ),
                        }))
                      }
                    />
                  </label>
                </>
              )}
            </div>

            <div className="ai-switch-row">
              <span className="ai-field-label">{m.reader_ai_stream()}</span>
              <button
                type="button"
                role="switch"
                aria-checked={draft.stream}
                className={`ai-switch ${draft.stream ? "is-on" : ""}`}
                onClick={() =>
                  setDraft((prev) => ({ ...prev, stream: !prev.stream }))
                }
              >
                <span className="ai-switch-thumb" />
              </button>
            </div>

            <label className="ai-field">
              <span className="ai-field-label">
                {m.reader_ai_system_prompt()}
              </span>
              <textarea
                rows={3}
                value={draft.systemPrompt}
                onChange={(event) =>
                  setDraft((prev) => ({
                    ...prev,
                    systemPrompt: event.target.value,
                  }))
                }
                placeholder={m.reader_ai_system_prompt_placeholder()}
              />
            </label>

            {paramsModified && (
              <div className="ai-param-reset-row">
                <button
                  type="button"
                  className="reader-appearance-reset"
                  onClick={handleResetParams}
                >
                  <RotateCcw size={12} aria-hidden="true" />
                  <span>{m.reader_ai_reset_params()}</span>
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      <p className="preferences-ai-note">{m.reader_ai_privacy_note()}</p>

      {testState && (
        <div
          className={`ai-test-feedback ${testState.kind === "ok" ? "is-ok" : "is-error"}`}
        >
          {testState.kind === "ok" ? (
            <Check size={14} aria-hidden="true" />
          ) : (
            <AlertCircle size={14} aria-hidden="true" />
          )}
          <span>{testState.message}</span>
        </div>
      )}

      <div className="preferences-ai-actions">
        <button
          type="button"
          className="cta-secondary cta-sm"
          disabled={
            testing ||
            !draft.baseUrl.trim() ||
            !draft.apiKey.trim() ||
            !draft.model.trim()
          }
          onClick={() => void handleTest()}
        >
          {testing ? m.reader_ai_testing() : m.reader_ai_test()}
        </button>
        <button
          type="button"
          className="cta-primary cta-sm"
          onClick={handleSave}
        >
          {savedNotice ? (
            <>
              <Check size={14} aria-hidden="true" />
              {m.reader_ai_config_saved()}
            </>
          ) : (
            m.reader_ai_save_config()
          )}
        </button>
      </div>
    </div>
  );
}
