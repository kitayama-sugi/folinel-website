import { useCallback, useEffect, useState } from "react";

export const LIVE_AUTOPLAY_STORAGE_KEY = "lateron.reader.live-autoplay.v1";

type Listener = (enabled: boolean) => void;
const listeners = new Set<Listener>();

export function readLiveAutoplay(): boolean {
  if (typeof window === "undefined") return true;
  try {
    const raw = window.localStorage.getItem(LIVE_AUTOPLAY_STORAGE_KEY);
    if (raw === "false" || raw === "0") return false;
    if (raw === "true" || raw === "1") return true;
  } catch {
    // Ignore storage access failures.
  }
  return true;
}

export function writeLiveAutoplay(enabled: boolean): void {
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(
        LIVE_AUTOPLAY_STORAGE_KEY,
        enabled ? "true" : "false",
      );
    } catch {
      // Ignore storage write failures.
    }
  }
  for (const listener of listeners) {
    listener(enabled);
  }
}

export function useLiveAutoplay(): [boolean, (enabled: boolean) => void] {
  const [enabled, setEnabled] = useState<boolean>(() => readLiveAutoplay());

  useEffect(() => {
    setEnabled(readLiveAutoplay());
    const onChange: Listener = (next) => setEnabled(next);
    listeners.add(onChange);

    const onStorage = (event: StorageEvent) => {
      if (event.key === LIVE_AUTOPLAY_STORAGE_KEY) {
        setEnabled(readLiveAutoplay());
      }
    };
    window.addEventListener("storage", onStorage);
    return () => {
      listeners.delete(onChange);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  const update = useCallback((next: boolean) => {
    writeLiveAutoplay(next);
  }, []);

  return [enabled, update];
}
