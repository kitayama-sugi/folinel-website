import { useSyncExternalStore } from "react";

export type ThemePreference = "system" | "light" | "dark";
export type ResolvedTheme = "light" | "dark";

export const THEME_STORAGE_KEY = "lateron.website.theme.v1";
export const LIGHT_THEME_COLOR = "#ffffff";
export const DARK_THEME_COLOR = "#1c1c1b";

const ORDER: readonly ThemePreference[] = ["system", "light", "dark"];
const listeners = new Set<() => void>();

let currentPreference: ThemePreference = "system";
let initialized = false;
let mediaCleanup: (() => void) | null = null;

export function isThemePreference(value: unknown): value is ThemePreference {
  return value === "system" || value === "light" || value === "dark";
}

export function nextThemePreference(current: ThemePreference): ThemePreference {
  const index = ORDER.indexOf(current);
  return ORDER[(index + 1) % ORDER.length] ?? "system";
}

export function resolveTheme(
  preference: ThemePreference,
  prefersDark: boolean,
): ResolvedTheme {
  if (preference === "system") return prefersDark ? "dark" : "light";
  return preference;
}

function getSystemPrefersDark(): boolean {
  if (
    typeof window === "undefined" ||
    typeof window.matchMedia !== "function"
  ) {
    return false;
  }
  return window.matchMedia("(prefers-color-scheme: dark)").matches;
}

function readStoredPreference(): ThemePreference {
  if (typeof window === "undefined") return "system";
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    return isThemePreference(stored) ? stored : "system";
  } catch {
    return "system";
  }
}

function writeStoredPreference(preference: ThemePreference): void {
  if (typeof window === "undefined") return;
  try {
    if (preference === "system") {
      window.localStorage.removeItem(THEME_STORAGE_KEY);
    } else {
      window.localStorage.setItem(THEME_STORAGE_KEY, preference);
    }
  } catch {
    /* Storage disabled or quota exceeded; fall back to in-memory state. */
  }
}

export function applyThemeToDocument(
  preference: ThemePreference,
): ResolvedTheme {
  const resolved = resolveTheme(preference, getSystemPrefersDark());
  if (typeof document !== "undefined") {
    const root = document.documentElement;
    root.dataset.theme = resolved;
    root.dataset.themePreference = preference;
    root.style.colorScheme = resolved;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute(
        "content",
        resolved === "dark" ? DARK_THEME_COLOR : LIGHT_THEME_COLOR,
      );
    }
  }
  return resolved;
}

function emit(): void {
  for (const listener of listeners) listener();
}

function ensureInitialized(): void {
  if (initialized || typeof window === "undefined") return;
  initialized = true;
  currentPreference = readStoredPreference();
  applyThemeToDocument(currentPreference);

  const onStorage = (event: StorageEvent) => {
    if (event.key !== null && event.key !== THEME_STORAGE_KEY) return;
    currentPreference = readStoredPreference();
    applyThemeToDocument(currentPreference);
    emit();
  };
  window.addEventListener("storage", onStorage);

  if (typeof window.matchMedia === "function") {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const onMediaChange = () => {
      if (currentPreference === "system") {
        applyThemeToDocument("system");
        emit();
      }
    };
    if (typeof media.addEventListener === "function") {
      media.addEventListener("change", onMediaChange);
      mediaCleanup = () => {
        media.removeEventListener("change", onMediaChange);
        window.removeEventListener("storage", onStorage);
      };
    } else if (typeof media.addListener === "function") {
      media.addListener(onMediaChange);
      mediaCleanup = () => {
        media.removeListener(onMediaChange);
        window.removeEventListener("storage", onStorage);
      };
    } else {
      mediaCleanup = () => window.removeEventListener("storage", onStorage);
    }
  } else {
    mediaCleanup = () => window.removeEventListener("storage", onStorage);
  }
}

export function getThemePreference(): ThemePreference {
  ensureInitialized();
  return currentPreference;
}

export function setThemePreference(preference: ThemePreference): void {
  ensureInitialized();
  currentPreference = preference;
  writeStoredPreference(preference);
  applyThemeToDocument(preference);
  emit();
}

export function cycleThemePreference(): ThemePreference {
  const next = nextThemePreference(getThemePreference());
  setThemePreference(next);
  return next;
}

export function subscribeTheme(listener: () => void): () => void {
  ensureInitialized();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Test-only hook to reset cached browser listeners between test cases. */
export function resetThemeForTests(): void {
  mediaCleanup?.();
  mediaCleanup = null;
  initialized = false;
  currentPreference = "system";
  listeners.clear();
}

export function useThemePreference(): ThemePreference {
  return useSyncExternalStore(
    subscribeTheme,
    getThemePreference,
    () => "system" as const,
  );
}

/**
 * Synchronous bootstrap snippet injected into <head> before first paint so
 * prerendered HTML never flashes light when dark mode is active.
 */
export const THEME_INIT_SCRIPT = `(function(){try{var k=${JSON.stringify(THEME_STORAGE_KEY)};var p="system";try{p=window.localStorage.getItem(k)||"system";}catch(e){}if(p!=="light"&&p!=="dark"&&p!=="system")p="system";var d=p==="dark"||(p==="system"&&window.matchMedia&&window.matchMedia("(prefers-color-scheme: dark)").matches);var r=d?"dark":"light";var el=document.documentElement;el.dataset.theme=r;el.dataset.themePreference=p;el.style.colorScheme=r;var m=document.querySelector('meta[name="theme-color"]');if(m)m.setAttribute("content",d?${JSON.stringify(DARK_THEME_COLOR)}:${JSON.stringify(LIGHT_THEME_COLOR)});}catch(e){}})();`;
