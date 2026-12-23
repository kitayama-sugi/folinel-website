import {
  ReadingAppearanceControls,
  useReadingAppearance,
} from "../ReadingAppearanceControls";
import { RotateCcw } from "lucide-react";
import { useCallback, useState } from "react";
import { getLocale } from "../../../lib/i18n";
import * as m from "../../../paraglide/messages.js";
import {
  DEFAULT_APPEARANCE,
  isDefaultReaderAppearance,
  readStoredTranslationLanguage,
  resolveTranslationLanguage,
  TRANSLATION_LANGUAGE_OPTIONS,
  writeStoredTranslationLanguage,
  type TranslationTargetLanguage,
} from "../preferences";

export function useReadingPreferences() {
  const currentLocale = getLocale();
  const { appearance, updateAppearance } = useReadingAppearance();
  const [translationLanguage, setTranslationLanguage] =
    useState<TranslationTargetLanguage>(() => readStoredTranslationLanguage());
  const autoTranslationOption = resolveTranslationLanguage(
    "auto",
    currentLocale,
  );

  const updateTranslationLanguage = useCallback(
    (next: TranslationTargetLanguage) => {
      setTranslationLanguage(writeStoredTranslationLanguage(next));
    },
    [],
  );

  const isDefaultReading = isDefaultReaderAppearance(appearance);

  return {
    appearance,
    translationLanguage,
    autoTranslationOption,
    updateAppearance,
    updateTranslationLanguage,
    isDefaultReading,
  };
}

export function ReadingPreferences({
  appearance,
  translationLanguage,
  autoTranslationOption,
  updateAppearance,
  updateTranslationLanguage,
  isDefaultReading,
}: ReturnType<typeof useReadingPreferences>) {
  return (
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

      <ReadingAppearanceControls
        preferences
        appearance={appearance}
        updateAppearance={updateAppearance}
      />
      <div className="preferences-row">
        <div className="preferences-row-copy">
          <span className="preferences-row-label">
            {m.library_preferences_translation_lang()}
          </span>
          <span className="preferences-row-desc">
            {m.library_preferences_translation_lang_desc()}
          </span>
        </div>
        <div className="preferences-control">
          <select
            className="preferences-select"
            value={translationLanguage}
            onChange={(event) =>
              updateTranslationLanguage(
                event.target.value as TranslationTargetLanguage,
              )
            }
            aria-label={m.library_preferences_translation_lang()}
          >
            <option value="auto">
              {m.reader_translation_lang_auto({
                lang: autoTranslationOption.nativeLabel,
              })}
            </option>
            {TRANSLATION_LANGUAGE_OPTIONS.map((option) => (
              <option key={option.code} value={option.code}>
                {option.nativeLabel}
              </option>
            ))}
          </select>
        </div>
      </div>
    </div>
  );
}
