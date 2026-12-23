import {
  AlertCircle,
  Check,
  Copy,
  Highlighter,
  Languages,
  MessageSquareText,
  RefreshCw,
  Sparkles,
  Square,
  Trash2,
  X,
} from "lucide-react";
import type { CSSProperties, RefObject } from "react";
import type { MarkColor, MarkStyle } from "../api";
import type { PreferencesTab } from "../PreferencesModal";
import {
  TRANSLATION_LANGUAGE_OPTIONS,
  type ResolvedTranslationLanguage,
} from "../preferences";
import type { FloatingMenuPosition } from "../selection";
import { HighlightStyleGlyph } from "./HighlightStyleGlyph";
import {
  MARK_COLORS,
  MARK_STYLES,
  MARK_COLOR_SWATCH,
} from "./highlightPreferences";
import type { useSelectionTranslation } from "./useSelectionTranslation";
import * as m from "../../../paraglide/messages.js";

export function SelectionActions({
  selectionMenuRef,
  floatingMenu,
  quote,
  activeThoughtText,
  isSelectionHighlighted,
  activeHighlightColor,
  activeHighlightStyle,
  copiedSelection,
  translator,
  openThoughtComposer,
  openAiPanel,
  onOpenPreferences,
  copySelectionText,
  toggleHighlightSelection,
  updateHighlightAppearance,
}: {
  selectionMenuRef: RefObject<HTMLDivElement | null>;
  floatingMenu: FloatingMenuPosition | null;
  quote: string;
  activeThoughtText: string;
  isSelectionHighlighted: boolean;
  activeHighlightColor: MarkColor;
  activeHighlightStyle: MarkStyle;
  copiedSelection: boolean;
  translator: ReturnType<typeof useSelectionTranslation>;
  openThoughtComposer: (prefill?: string) => void;
  openAiPanel: (quote?: string) => void;
  onOpenPreferences?: (tab?: PreferencesTab) => void;
  copySelectionText: (quote: string) => void;
  toggleHighlightSelection: () => Promise<void>;
  updateHighlightAppearance: (
    color: MarkColor,
    style: MarkStyle,
  ) => Promise<void>;
}) {
  const {
    translation,
    startTranslation,
    stopTranslation,
    closeTranslation,
    toggleTranslationCard,
    copyTranslationText,
  } = translator;
  return (
    <div
      ref={selectionMenuRef}
      className={`selection-actions ${floatingMenu?.visible ? "is-visible" : "is-measuring"} ${isSelectionHighlighted && !translation.open ? "has-style-row" : ""} ${translation.open ? "is-translating" : ""}`}
      role="toolbar"
      data-reader-selection-ui
      data-placement={floatingMenu?.placement ?? "top"}
      style={
        floatingMenu
          ? ({
              left: `${floatingMenu.left}px`,
              top: `${floatingMenu.top}px`,
              "--selection-arrow-left": `${floatingMenu.arrowLeft}px`,
            } as CSSProperties)
          : undefined
      }
      onPointerDown={(event) => event.stopPropagation()}
      onContextMenu={(event) => event.preventDefault()}
    >
      <div className="selection-main-card">
        {activeThoughtText && !translation.open && (
          <button
            type="button"
            className="selection-thought-preview"
            onClick={() => openThoughtComposer()}
          >
            <MessageSquareText size={13} aria-hidden="true" />
            <span className="selection-thought-preview-text">
              {activeThoughtText}
            </span>
            <span className="selection-thought-preview-edit">
              {m.reader_edit()}
            </span>
          </button>
        )}
        <div className="selection-action-row">
          <button
            type="button"
            className={`selection-action-btn ${isSelectionHighlighted ? "is-destructive" : ""}`}
            onClick={() => void toggleHighlightSelection()}
          >
            {isSelectionHighlighted ? (
              <Trash2 size={16} aria-hidden="true" />
            ) : (
              <Highlighter size={16} aria-hidden="true" />
            )}
            <span>
              {isSelectionHighlighted
                ? m.reader_delete_highlight()
                : m.reader_highlight()}
            </span>
          </button>
          <button
            type="button"
            className={`selection-action-btn ${activeThoughtText ? "is-active" : ""}`}
            onClick={() => openThoughtComposer()}
          >
            <MessageSquareText size={16} aria-hidden="true" />
            <span>{m.reader_thought()}</span>
          </button>
          <button
            type="button"
            className="selection-action-btn"
            onClick={() => openAiPanel(quote)}
          >
            <Sparkles size={16} aria-hidden="true" />
            <span>{m.reader_ai()}</span>
          </button>
          <button
            type="button"
            className={`selection-action-btn ${translation.open ? "is-active" : ""}`}
            aria-pressed={translation.open}
            onClick={toggleTranslationCard}
          >
            <Languages size={16} aria-hidden="true" />
            <span>{m.reader_translate()}</span>
          </button>
          <button
            type="button"
            className={`selection-action-btn ${copiedSelection ? "is-active" : ""}`}
            onClick={() => copySelectionText(quote)}
          >
            {copiedSelection ? (
              <Check size={16} aria-hidden="true" />
            ) : (
              <Copy size={16} aria-hidden="true" />
            )}
            <span>{copiedSelection ? m.reader_copied() : m.reader_copy()}</span>
          </button>
        </div>
      </div>
      {translation.open && (
        <div
          className="selection-translate-card"
          role="region"
          aria-label={m.reader_translate_title()}
        >
          <div className="selection-translate-head">
            <div className="selection-translate-head-left">
              <Languages size={14} aria-hidden="true" />
              <span className="selection-translate-title">
                {m.reader_translate_title()}
              </span>
              <select
                className="selection-translate-lang"
                value={translation.targetLang}
                aria-label={m.reader_translate_target_label()}
                onChange={(event) => {
                  const nextCode = event.target
                    .value as ResolvedTranslationLanguage;
                  void startTranslation(quote, nextCode);
                }}
              >
                {TRANSLATION_LANGUAGE_OPTIONS.map((option) => (
                  <option key={option.code} value={option.code}>
                    {option.nativeLabel}
                  </option>
                ))}
              </select>
            </div>
            <div className="selection-translate-head-actions">
              {translation.status === "streaming" ? (
                <button
                  type="button"
                  className="selection-translate-icon-btn"
                  onClick={stopTranslation}
                  title={m.reader_translate_stop()}
                  aria-label={m.reader_translate_stop()}
                >
                  <Square size={12} aria-hidden="true" />
                </button>
              ) : translation.status !== "unconfigured" ? (
                <button
                  type="button"
                  className="selection-translate-icon-btn"
                  onClick={() =>
                    void startTranslation(quote, translation.targetLang)
                  }
                  title={m.reader_translate_retry()}
                  aria-label={m.reader_translate_retry()}
                >
                  <RefreshCw size={13} aria-hidden="true" />
                </button>
              ) : null}
              <button
                type="button"
                className="selection-translate-icon-btn"
                onClick={closeTranslation}
                title={m.library_close()}
                aria-label={m.library_close()}
              >
                <X size={14} aria-hidden="true" />
              </button>
            </div>
          </div>
          <div className="selection-translate-body" aria-live="polite">
            {translation.status === "unconfigured" ? (
              <div className="selection-translate-empty">
                <p>{m.reader_ai_config_in_settings()}</p>
                {onOpenPreferences && (
                  <button
                    type="button"
                    className="selection-translate-setup-btn"
                    onClick={() => onOpenPreferences("ai")}
                  >
                    {m.reader_translate_open_settings()}
                  </button>
                )}
              </div>
            ) : translation.status === "error" ? (
              <div className="selection-translate-error" role="alert">
                <AlertCircle size={14} aria-hidden="true" />
                <span>{translation.error}</span>
              </div>
            ) : translation.status === "streaming" && !translation.text ? (
              <div className="selection-translate-loading">
                <span className="ai-typing-dots" aria-hidden="true">
                  <span />
                  <span />
                  <span />
                </span>
                <span>{m.reader_translate_loading()}</span>
              </div>
            ) : (
              <div className="selection-translate-text">
                {translation.text}
                {translation.status === "streaming" && (
                  <span
                    className="selection-translate-cursor"
                    aria-hidden="true"
                  />
                )}
              </div>
            )}
          </div>
          {translation.text.trim().length > 0 && (
            <div className="selection-translate-foot">
              <button
                type="button"
                className={`selection-translate-foot-btn ${translation.copied ? "is-active" : ""}`}
                onClick={copyTranslationText}
              >
                {translation.copied ? (
                  <Check size={13} aria-hidden="true" />
                ) : (
                  <Copy size={13} aria-hidden="true" />
                )}
                <span>
                  {translation.copied
                    ? m.reader_translate_copied()
                    : m.reader_translate_copy()}
                </span>
              </button>
              <button
                type="button"
                className="selection-translate-foot-btn"
                onClick={() => openThoughtComposer(translation.text.trim())}
              >
                <MessageSquareText size={13} aria-hidden="true" />
                <span>{m.reader_translate_save_thought()}</span>
              </button>
              <button
                type="button"
                className="selection-translate-foot-btn"
                onClick={() =>
                  openAiPanel(`${quote}\n\n${translation.text.trim()}`)
                }
              >
                <Sparkles size={13} aria-hidden="true" />
                <span>{m.reader_translate_ask_ai()}</span>
              </button>
            </div>
          )}
        </div>
      )}
      {isSelectionHighlighted && !translation.open && (
        <div className="selection-style-card">
          <div
            className="selection-colors"
            role="group"
            aria-label={m.reader_highlight_color()}
          >
            {MARK_COLORS.map((color) => (
              <button
                key={color}
                type="button"
                className={`color-dot color-dot-${color} ${activeHighlightColor === color ? "is-selected" : ""}`}
                aria-label={m.reader_color({ color })}
                aria-pressed={activeHighlightColor === color}
                onClick={() =>
                  void updateHighlightAppearance(color, activeHighlightStyle)
                }
              />
            ))}
          </div>
          <span className="selection-style-sep" aria-hidden="true" />
          <div
            className="selection-styles"
            role="group"
            aria-label={m.reader_highlight_style()}
          >
            {MARK_STYLES.map((style) => {
              const label =
                style === "background"
                  ? m.reader_style_background()
                  : style === "underline"
                    ? m.reader_style_underline()
                    : m.reader_style_wavy();
              return (
                <button
                  key={style}
                  type="button"
                  className={`selection-style-btn ${activeHighlightStyle === style ? "is-selected" : ""}`}
                  title={label}
                  aria-label={label}
                  aria-pressed={activeHighlightStyle === style}
                  onClick={() =>
                    void updateHighlightAppearance(activeHighlightColor, style)
                  }
                >
                  <HighlightStyleGlyph
                    style={style}
                    color={MARK_COLOR_SWATCH[activeHighlightColor]}
                  />
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
