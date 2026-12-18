import { Monitor, Moon, Sun } from "lucide-react";
import { useEffect, useState } from "react";
import {
  cycleThemePreference,
  nextThemePreference,
  useThemePreference,
  type ThemePreference,
} from "../lib/theme";

const LABELS: Record<ThemePreference, string> = {
  system: "跟随系统",
  light: "浅色模式",
  dark: "暗黑模式",
};

export function ThemeToggle() {
  const preference = useThemePreference();
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setHydrated(true);
  }, []);

  const current: ThemePreference = hydrated ? preference : "system";
  const next = nextThemePreference(current);
  const label = `当前外观：${LABELS[current]}，点击切换为${LABELS[next]}`;

  return (
    <button
      type="button"
      className="theme-toggle"
      aria-label={label}
      title={`${LABELS[current]}（点击切换为${LABELS[next]}）`}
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
