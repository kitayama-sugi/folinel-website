import { Monitor, Moon, Sun } from "lucide-react";
import { useEffect, useState } from "react";
import {
  cycleThemePreference,
  nextThemePreference,
  useThemePreference,
  type ThemePreference,
} from "../lib/theme";
import * as m from "../paraglide/messages.js";

function themeLabel(mode: ThemePreference): string {
  if (mode === "light") return m.theme_mode_light();
  if (mode === "dark") return m.theme_mode_dark();
  return m.theme_mode_system();
}

export function ThemeToggle() {
  const preference = useThemePreference();
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setHydrated(true);
  }, []);

  const current: ThemePreference = hydrated ? preference : "system";
  const next = nextThemePreference(current);
  const currentLabel = themeLabel(current);
  const nextLabel = themeLabel(next);
  const label = m.theme_toggle_aria({
    current: currentLabel,
    next: nextLabel,
  });

  return (
    <button
      type="button"
      className="theme-toggle"
      aria-label={label}
      title={m.theme_toggle_title({ current: currentLabel, next: nextLabel })}
      data-theme-mode={current}
      onClick={() => cycleThemePreference()}
    >
      {current === "light" ? (
        <Sun size={16} aria-hidden="true" />
      ) : current === "dark" ? (
        <Moon size={16} aria-hidden="true" />
      ) : (
        <Monitor size={16} aria-hidden="true" />
      )}
    </button>
  );
}
