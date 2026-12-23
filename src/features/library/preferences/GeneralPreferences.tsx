import { Monitor, Moon, Sun } from "lucide-react";
import {
  getLocale,
  LOCALE_OPTIONS,
  switchLocale,
  type Locale,
} from "../../../lib/i18n";
import { setThemePreference, type ThemePreference } from "../../../lib/theme";
import * as m from "../../../paraglide/messages.js";

export function GeneralPreferences({
  themePreference,
}: {
  themePreference: ThemePreference;
}) {
  const currentLocale = getLocale();
  return (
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
              ] as ReadonlyArray<readonly [ThemePreference, string, typeof Sun]>
            ).map(([value, label, Icon]) => (
              <button
                key={value}
                type="button"
                className={themePreference === value ? "is-active" : ""}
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
  );
}
