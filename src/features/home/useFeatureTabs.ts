import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import type { FeatureShowcaseKey } from "../../lib/slots";

const FEATURE_KEYS: readonly FeatureShowcaseKey[] = [
  "parse",
  "read",
  "organize",
  "sync",
];

export function useFeatureTabs() {
  const [active, setActive] = useState<FeatureShowcaseKey>("parse");
  const activeRef = useRef(active);
  const trackRef = useRef<HTMLDivElement>(null);
  const tabRefs = useRef<
    Partial<Record<FeatureShowcaseKey, HTMLButtonElement | null>>
  >({});
  const [slider, setSlider] = useState<{ left: number; width: number } | null>(
    null,
  );

  const syncSlider = useCallback(() => {
    const track = trackRef.current;
    const activeButton = tabRefs.current[activeRef.current];
    if (!track || !activeButton) return;
    const firstButton = tabRefs.current[FEATURE_KEYS[0]];
    const lastButton = tabRefs.current[FEATURE_KEYS[FEATURE_KEYS.length - 1]];
    if (
      firstButton &&
      lastButton &&
      Math.abs(firstButton.offsetTop - lastButton.offsetTop) > 4
    ) {
      setSlider(null);
      return;
    }
    const left = activeButton.offsetLeft;
    const width = activeButton.offsetWidth;
    setSlider((previous) =>
      previous?.left === left && previous.width === width
        ? previous
        : { left, width },
    );
  }, []);

  useEffect(() => {
    activeRef.current = active;
    syncSlider();
  }, [active, syncSlider]);

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    if (typeof ResizeObserver === "undefined") {
      window.addEventListener("resize", syncSlider);
      return () => window.removeEventListener("resize", syncSlider);
    }
    const observer = new ResizeObserver(syncSlider);
    observer.observe(track);
    // Button sizes also change with fonts/locale, even if the track stays fixed.
    for (const key of FEATURE_KEYS) {
      const button = tabRefs.current[key];
      if (button) observer.observe(button);
    }
    return () => observer.disconnect();
  }, [syncSlider]);

  function handleTabKeyDown(
    event: KeyboardEvent<HTMLButtonElement>,
    index: number,
  ) {
    let nextIndex: number | null = null;
    if (event.key === "ArrowRight")
      nextIndex = (index + 1) % FEATURE_KEYS.length;
    else if (event.key === "ArrowLeft")
      nextIndex = (index - 1 + FEATURE_KEYS.length) % FEATURE_KEYS.length;
    else if (event.key === "Home") nextIndex = 0;
    else if (event.key === "End") nextIndex = FEATURE_KEYS.length - 1;
    if (nextIndex === null) return;
    event.preventDefault();
    const nextKey = FEATURE_KEYS[nextIndex];
    setActive(nextKey);
    tabRefs.current[nextKey]?.focus();
  }

  return { active, setActive, trackRef, tabRefs, slider, handleTabKeyDown };
}
