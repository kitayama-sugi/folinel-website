import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import {
  CARD_DISPLAY_STORAGE_KEY,
  DEFAULT_CARD_DISPLAY,
  normalizeCardDisplay,
  readStoredCardDisplay,
  writeStoredCardDisplay,
} from "../src/features/library/preferences";

const previousWindow = Object.getOwnPropertyDescriptor(globalThis, "window");
const store = new Map<string, string>();

beforeEach(() => {
  store.clear();
  Object.defineProperty(globalThis, "window", {
    configurable: true,
    value: {
      localStorage: {
        getItem: (key: string) => store.get(key) ?? null,
        setItem: (key: string, value: string) => store.set(key, value),
        removeItem: (key: string) => store.delete(key),
      },
    },
  });
});

afterEach(() => {
  if (previousWindow) Object.defineProperty(globalThis, "window", previousWindow);
  else Reflect.deleteProperty(globalThis, "window");
});

describe("library card display preferences", () => {
  test("defaults to showing all card elements when storage is empty or malformed", () => {
    expect(readStoredCardDisplay()).toEqual(DEFAULT_CARD_DISPLAY);

    store.set(CARD_DISPLAY_STORAGE_KEY, "{invalid-json");
    expect(readStoredCardDisplay()).toEqual(DEFAULT_CARD_DISPLAY);

    expect(normalizeCardDisplay(null)).toEqual(DEFAULT_CARD_DISPLAY);
    expect(normalizeCardDisplay("bad")).toEqual(DEFAULT_CARD_DISPLAY);
  });

  test("normalizes partial and invalid field types safely", () => {
    expect(
      normalizeCardDisplay({
        showTags: false,
        showFolder: "no",
        showProgress: false,
        showHighlights: 0,
      }),
    ).toEqual({
      showTags: false,
      showFolder: true,
      showProgress: false,
      showHighlights: true,
      showFloatingActions: true,
    });
  });

  test("persists and restores card display toggles", () => {
    const updated = {
      showTags: false,
      showFolder: false,
      showProgress: true,
      showHighlights: false,
      showFloatingActions: false,
    };

    expect(writeStoredCardDisplay(updated)).toEqual(updated);
    expect(readStoredCardDisplay()).toEqual(updated);
  });
});
