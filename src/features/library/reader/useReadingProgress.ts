import { useLayoutEffect, useRef, useState, type RefObject } from "react";
import { getSessionToken } from "../../auth/session";
import { saveReadingPosition } from "../api";
import { normalizedText } from "./domAnchors";

export function useReadingProgress({
  entryId,
  savedProgress,
  blocks,
  ready = true,
  scrollRef,
  markdownRef,
  mounted,
  setWriteError,
}: {
  entryId: string;
  savedProgress: number | undefined;
  blocks: readonly { html: string }[];
  ready?: boolean;
  scrollRef: RefObject<HTMLDivElement | null>;
  markdownRef: RefObject<HTMLDivElement | null>;
  mounted: RefObject<boolean>;
  setWriteError: (failure: unknown) => void;
}) {
  const [scrollProgress, setScrollProgress] = useState(() =>
    Math.max(0, Math.min(1, savedProgress ?? 0)),
  );
  const [titleReveal, setTitleReveal] = useState(0);
  const [mobileDockVisible, setMobileDockVisible] = useState(true);
  const restored = useRef(false);
  const initialProgress = useRef(savedProgress);

  // Layout cleanup runs while block geometry is still available on navigation.
  useLayoutEffect(() => {
    const scroll = scrollRef.current;
    if (!scroll || !ready) return;
    if (!restored.current) {
      const saved = initialProgress.current ?? 0;
      if (saved > 0)
        scroll.scrollTop = saved * (scroll.scrollHeight - scroll.clientHeight);
      restored.current = true;
    }
    const computeReveal = (top: number) =>
      Math.max(0, Math.min(1, (top - 32) / 104));
    setTitleReveal(computeReveal(scroll.scrollTop));
    const token = getSessionToken();
    // The direct block elements are stable until the Markdown changes.
    const blockNodes = markdownRef.current?.querySelectorAll<HTMLElement>(
      ":scope > [data-reader-block]",
    );
    let timer: number | undefined;
    let pending: number | undefined;
    let lastSubmitted = initialProgress.current;
    const flush = (keepalive = false) => {
      window.clearTimeout(timer);
      const progress = pending;
      pending = undefined;
      if (
        progress === undefined ||
        progress === lastSubmitted ||
        !token ||
        getSessionToken() !== token
      )
        return;
      const visible = blocks.findIndex((_, index) => {
        const node = blockNodes?.[index];
        return node && node.getBoundingClientRect().bottom > 80;
      });
      const block = Math.max(0, visible);
      const node = blockNodes?.[block];
      const text = node ? normalizedText(node) : "";
      lastSubmitted = progress;
      void saveReadingPosition(entryId, block, text, progress, keepalive).catch(
        (failure) => {
          if (lastSubmitted !== progress || getSessionToken() !== token) return;
          lastSubmitted = undefined;
          pending ??= progress;
          if (mounted.current) setWriteError(failure);
        },
      );
    };
    const onPageHide = () => flush(true);
    const onVisibility = () => {
      if (document.visibilityState === "hidden") onPageHide();
    };
    let lastTop = scroll.scrollTop;
    let scrollDelta = 0;
    const onScroll = () => {
      const currentTop = scroll.scrollTop;
      setTitleReveal(computeReveal(currentTop));
      const maxScroll = Math.max(0, scroll.scrollHeight - scroll.clientHeight);
      if (currentTop <= 48 || maxScroll - currentTop <= 48) {
        scrollDelta = 0;
        setMobileDockVisible(true);
      } else {
        const delta = currentTop - lastTop;
        if (delta > 0) {
          scrollDelta = scrollDelta > 0 ? scrollDelta + delta : delta;
          if (scrollDelta > 28) {
            setMobileDockVisible(false);
            scrollDelta = 0;
          }
        } else if (delta < 0) {
          scrollDelta = scrollDelta < 0 ? scrollDelta + delta : delta;
          if (scrollDelta < -16) {
            setMobileDockVisible(true);
            scrollDelta = 0;
          }
        }
      }
      lastTop = currentTop;
      const progress =
        maxScroll === 0 ? 1 : Math.max(0, Math.min(1, currentTop / maxScroll));
      setScrollProgress(progress);
      pending = progress;
      window.clearTimeout(timer);
      timer = window.setTimeout(flush, 800);
    };
    window.addEventListener("pagehide", onPageHide);
    document.addEventListener("visibilitychange", onVisibility);
    scroll.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      scroll.removeEventListener("scroll", onScroll);
      window.removeEventListener("pagehide", onPageHide);
      document.removeEventListener("visibilitychange", onVisibility);
      flush();
    };
  }, [entryId, blocks, ready, scrollRef, markdownRef, mounted, setWriteError]);

  return {
    scrollProgress,
    titleReveal,
    mobileDockVisible,
    setMobileDockVisible,
  };
}
