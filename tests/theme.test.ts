import { afterEach, describe, expect, test } from "bun:test";
import {
  DARK_THEME_COLOR,
  LIGHT_THEME_COLOR,
  THEME_INIT_SCRIPT,
  THEME_STORAGE_KEY,
  cycleThemePreference,
  getThemePreference,
  nextThemePreference,
  resetThemeForTests,
  resolveTheme,
  setThemePreference,
  subscribeTheme,
} from "../src/lib/theme";

const originalWindow = globalThis.window;
const originalDocument = globalThis.document;

function installBrowserMock({
  stored = null,
  prefersDark = false,
  throwStorage = false,
}: {
  stored?: string | null;
  prefersDark?: boolean;
  throwStorage?: boolean;
} = {}) {
  let dark = prefersDark;
  const store = new Map<string, string>();
  if (stored !== null) store.set(THEME_STORAGE_KEY, stored);
  const mediaListeners = new Set<() => void>();
  const storageListeners = new Set<(event: StorageEvent) => void>();
  let metaContent = LIGHT_THEME_COLOR;

  const root = {
    dataset: {} as Record<string, string>,
    style: { colorScheme: "" },
  };

  const mockDocument = {
    documentElement: root,
    querySelector: (selector: string) =>
      selector === 'meta[name="theme-color"]'
        ? {
            setAttribute(_name: string, value: string) {
              metaContent = value;
            },
          }
        : null,
  };

  const mockWindow = {
    localStorage: {
      getItem(key: string) {
        if (throwStorage) throw new Error("blocked");
        return store.get(key) ?? null;
      },
      setItem(key: string, value: string) {
        if (throwStorage) throw new Error("blocked");
        store.set(key, value);
      },
      removeItem(key: string) {
        if (throwStorage) throw new Error("blocked");
        store.delete(key);
      },
    },
    matchMedia: () => ({
      get matches() {
        return dark;
      },
      addEventListener(_type: string, listener: () => void) {
        mediaListeners.add(listener);
      },
      removeEventListener(_type: string, listener: () => void) {
        mediaListeners.delete(listener);
      },
    }),
    addEventListener(type: string, listener: (event: StorageEvent) => void) {
      if (type === "storage") storageListeners.add(listener);
    },
    removeEventListener(type: string, listener: (event: StorageEvent) => void) {
      if (type === "storage") storageListeners.delete(listener);
    },
  };

  (globalThis as Record<string, unknown>).window = mockWindow;
  (globalThis as Record<string, unknown>).document = mockDocument;

  return {
    root,
    store,
    getMetaContent: () => metaContent,
    setSystemDark(value: boolean) {
      dark = value;
      for (const listener of mediaListeners) listener();
    },
  };
}

afterEach(() => {
  resetThemeForTests();
  (globalThis as Record<string, unknown>).window = originalWindow;
  (globalThis as Record<string, unknown>).document = originalDocument;
});

describe("theme management", () => {
  test("cycles system -> light -> dark -> system and resolves system preference", () => {
    expect(nextThemePreference("system")).toBe("light");
    expect(nextThemePreference("light")).toBe("dark");
    expect(nextThemePreference("dark")).toBe("system");

    expect(resolveTheme("system", false)).toBe("light");
    expect(resolveTheme("system", true)).toBe("dark");
    expect(resolveTheme("light", true)).toBe("light");
    expect(resolveTheme("dark", false)).toBe("dark");
  });

  test("server rendering defaults to system without touching browser globals", () => {
    delete (globalThis as Record<string, unknown>).window;
    delete (globalThis as Record<string, unknown>).document;
    expect(getThemePreference()).toBe("system");
  });

  test("tracks system preference when set to system and updates meta theme-color", () => {
    const env = installBrowserMock({ prefersDark: false });
    let notifications = 0;
    const unsubscribe = subscribeTheme(() => {
      notifications += 1;
    });

    expect(getThemePreference()).toBe("system");
    expect(env.root.dataset.theme).toBe("light");
    expect(env.root.style.colorScheme).toBe("light");
    expect(env.getMetaContent()).toBe(LIGHT_THEME_COLOR);

    env.setSystemDark(true);
    expect(env.root.dataset.theme).toBe("dark");
    expect(env.root.style.colorScheme).toBe("dark");
    expect(env.getMetaContent()).toBe(DARK_THEME_COLOR);
    expect(notifications).toBe(1);

    unsubscribe();
  });

  test("persists explicit light/dark choices and clears storage on system", () => {
    const env = installBrowserMock({ prefersDark: true });

    expect(cycleThemePreference()).toBe("light");
    expect(env.store.get(THEME_STORAGE_KEY)).toBe("light");
    expect(env.root.dataset.theme).toBe("light");
    expect(env.getMetaContent()).toBe(LIGHT_THEME_COLOR);

    expect(cycleThemePreference()).toBe("dark");
    expect(env.store.get(THEME_STORAGE_KEY)).toBe("dark");
    expect(env.root.dataset.theme).toBe("dark");
    expect(env.getMetaContent()).toBe(DARK_THEME_COLOR);

    expect(cycleThemePreference()).toBe("system");
    expect(env.store.has(THEME_STORAGE_KEY)).toBe(false);
    expect(env.root.dataset.theme).toBe("dark");
  });

  test("falls back gracefully when localStorage throws", () => {
    const env = installBrowserMock({ throwStorage: true, prefersDark: false });
    expect(() => setThemePreference("dark")).not.toThrow();
    expect(getThemePreference()).toBe("dark");
    expect(env.root.dataset.theme).toBe("dark");
  });

  test("bootstrap init script applies dark mode synchronously before hydration", () => {
    const env = installBrowserMock({ stored: "dark", prefersDark: false });
    const run = new Function(THEME_INIT_SCRIPT);
    run();
    expect(env.root.dataset.theme).toBe("dark");
    expect(env.root.dataset.themePreference).toBe("dark");
    expect(env.root.style.colorScheme).toBe("dark");
    expect(env.getMetaContent()).toBe(DARK_THEME_COLOR);
  });
});
