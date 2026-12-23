import { useEffect, useRef } from "react";

export interface AiViewportMetrics {
  layoutHeight: number;
  viewportHeight: number;
  offsetTop: number;
  viewportWidth: number;
}

export interface AiViewportSnapshot {
  layoutHeight: number;
  frameHeight: number;
  width: number;
  baseHeight: number;
  isKeyboardOpen: boolean;
}

export interface AiViewportState {
  height: number;
  offsetTop: number;
  isKeyboardOpen: boolean;
  shouldAnimate: boolean;
  shouldAnimateKeyboardClose: boolean;
  shouldAnimateComposerRise: boolean;
  isTransientCollapse: boolean;
  snapshot: AiViewportSnapshot;
}

const KEYBOARD_HEIGHT_THRESHOLD = 100;
const KEYBOARD_TRANSITION_THRESHOLD = 80;
const KEYBOARD_ANIMATION_MS = 280;
const COMPOSER_RISE_ANIMATION_MS = 300;
const TRANSIENT_COLLAPSE_SETTLE_MS = 120;

export function resolveAiViewportState(
  metrics: AiViewportMetrics,
  prev: AiViewportSnapshot | null,
): AiViewportState {
  const layoutHeight = Math.max(0, Math.round(metrics.layoutHeight));
  const viewportHeight = Math.max(0, Math.round(metrics.viewportHeight));
  const offsetTop = Math.max(0, Math.round(metrics.offsetTop));
  const width = Math.max(0, Math.round(metrics.viewportWidth));
  const height = viewportHeight > 0 ? viewportHeight : layoutHeight;

  const sameOrientation = prev !== null && Math.abs(width - prev.width) < 2;
  const baseHeight = sameOrientation
    ? Math.max(prev.baseHeight, layoutHeight, height)
    : Math.max(layoutHeight, height);

  // Some Android WebViews + third-party IMEs emit a 1-2 frame transient bogus
  // height (e.g. 656 -> 108 -> 406) on the first onComputeInsets pass before
  // settling on the true keyboard height. Deferring it keeps the composer from
  // flashing to the top of the screen.
  const minPlausibleHeight = Math.min(220, Math.round(baseHeight * 0.38));
  const isTransientCollapse =
    sameOrientation &&
    prev !== null &&
    prev.frameHeight > minPlausibleHeight &&
    height < minPlausibleHeight;

  const visualInset = Math.max(0, layoutHeight - height);
  const totalInset = Math.max(0, baseHeight - height);
  const isKeyboardOpen =
    visualInset >= KEYBOARD_HEIGHT_THRESHOLD ||
    totalInset >= KEYBOARD_HEIGHT_THRESHOLD + 20;

  const heightDelta = prev ? Math.abs(height - prev.frameHeight) : 0;
  const layoutDelta = prev ? Math.abs(layoutHeight - prev.layoutHeight) : 0;
  const layoutShrunk =
    sameOrientation &&
    prev !== null &&
    prev.layoutHeight - layoutHeight >= KEYBOARD_TRANSITION_THRESHOLD;
  const layoutGrew =
    sameOrientation &&
    prev !== null &&
    layoutHeight - prev.layoutHeight >= KEYBOARD_TRANSITION_THRESHOLD;

  // When Android adjustResize expands the WebView back to full height before
  // the native IME starts sliding down, animate frame height downward so the
  // composer rides down with the keyboard instead of vanishing behind it.
  const shouldAnimateKeyboardClose =
    sameOrientation &&
    !isTransientCollapse &&
    layoutGrew &&
    !isKeyboardOpen &&
    (prev?.isKeyboardOpen ?? false) &&
    (prev ? prev.frameHeight <= layoutHeight + 2 : false);

  // Animate frame height when visualViewport changes without layout resize
  // (iOS Safari / resizes-visual Chrome), or when adjustResize dismisses IME.
  const shouldAnimate =
    shouldAnimateKeyboardClose ||
    (sameOrientation &&
      !isTransientCollapse &&
      heightDelta >= KEYBOARD_TRANSITION_THRESHOLD &&
      layoutDelta < KEYBOARD_TRANSITION_THRESHOLD &&
      (prev ? prev.frameHeight <= layoutHeight + 2 : false));

  // When Android adjustResize shrinks the WebView window itself before the
  // native IME slide-in begins, hold the composer hidden until the keyboard
  // nears its resting height, then rise it gently into place.
  const shouldAnimateComposerRise =
    sameOrientation &&
    !isTransientCollapse &&
    layoutShrunk &&
    isKeyboardOpen &&
    !(prev?.isKeyboardOpen ?? false);

  return {
    height,
    offsetTop,
    isKeyboardOpen,
    shouldAnimate,
    shouldAnimateKeyboardClose,
    shouldAnimateComposerRise,
    isTransientCollapse,
    snapshot: {
      layoutHeight,
      frameHeight: height,
      width,
      baseHeight,
      isKeyboardOpen,
    },
  };
}

export function useAiViewport() {
  const workspaceRef = useRef<HTMLDivElement | null>(null);
  const frameRef = useRef<HTMLDivElement | null>(null);
  const threadScrollRef = useRef<HTMLDivElement | null>(null);

  // Lock background scroll and disable smooth root scrolling so mobile input
  // focus does not trigger animated document scroll jumps behind the overlay.
  useEffect(() => {
    const htmlStyle = document.documentElement.style;
    const bodyStyle = document.body.style;
    const previousHtmlOverflow = htmlStyle.overflow;
    const previousHtmlScrollBehavior = htmlStyle.scrollBehavior;
    const previousBodyOverflow = bodyStyle.overflow;
    htmlStyle.overflow = "hidden";
    htmlStyle.scrollBehavior = "auto";
    bodyStyle.overflow = "hidden";
    return () => {
      htmlStyle.overflow = previousHtmlOverflow;
      htmlStyle.scrollBehavior = previousHtmlScrollBehavior;
      bodyStyle.overflow = previousBodyOverflow;
    };
  }, []);

  // Keep the inner workspace frame synced with the visual viewport without
  // shrinking the full-screen backdrop or flashing ahead of the mobile keyboard.
  useEffect(() => {
    if (typeof window === "undefined") return;
    const workspace = workspaceRef.current;
    const frame = frameRef.current;
    if (!workspace || !frame) return;

    let snapshot: AiViewportSnapshot | null = null;
    let rafId: number | null = null;
    let animTimer: number | null = null;
    let composerRiseTimer: number | null = null;
    let settleTimer: number | null = null;

    const clearAnimation = () => {
      if (animTimer !== null) {
        window.clearTimeout(animTimer);
        animTimer = null;
      }
      frame.classList.remove("is-viewport-animating", "is-viewport-closing");
    };

    const clearComposerRise = () => {
      if (composerRiseTimer !== null) {
        window.clearTimeout(composerRiseTimer);
        composerRiseTimer = null;
      }
      workspace.classList.remove("is-keyboard-entering");
    };

    const clearSettleTimer = () => {
      if (settleTimer !== null) {
        window.clearTimeout(settleTimer);
        settleTimer = null;
      }
    };

    const syncNow = (allowTransient = false) => {
      const vv = window.visualViewport;
      const metrics: AiViewportMetrics = {
        layoutHeight: window.innerHeight,
        viewportHeight: vv ? vv.height : window.innerHeight,
        offsetTop: vv ? vv.offsetTop : 0,
        viewportWidth: vv ? vv.width : window.innerWidth,
      };

      const prevSnapshot = snapshot;
      const next = resolveAiViewportState(metrics, prevSnapshot);

      if (next.isTransientCollapse && !allowTransient) {
        clearSettleTimer();
        settleTimer = window.setTimeout(() => {
          settleTimer = null;
          syncNow(true);
        }, TRANSIENT_COLLAPSE_SETTLE_MS);
        return;
      }

      clearSettleTimer();
      snapshot = next.snapshot;

      const thread = threadScrollRef.current;
      const wasNearBottom =
        thread !== null &&
        thread.scrollHeight - thread.scrollTop - thread.clientHeight < 48;

      const orientationChanged =
        prevSnapshot !== null &&
        Math.abs(next.snapshot.width - prevSnapshot.width) >= 2;
      const layoutShrunk =
        prevSnapshot !== null &&
        prevSnapshot.layoutHeight - next.snapshot.layoutHeight >=
          KEYBOARD_TRANSITION_THRESHOLD;

      if (orientationChanged || layoutShrunk) {
        clearAnimation();
      } else if (next.shouldAnimate) {
        frame.classList.add("is-viewport-animating");
        frame.classList.toggle(
          "is-viewport-closing",
          next.shouldAnimateKeyboardClose,
        );
        if (animTimer !== null) window.clearTimeout(animTimer);
        const keepBottom = wasNearBottom && next.isKeyboardOpen;
        animTimer = window.setTimeout(() => {
          animTimer = null;
          frame.classList.remove(
            "is-viewport-animating",
            "is-viewport-closing",
          );
          if (keepBottom && threadScrollRef.current) {
            threadScrollRef.current.scrollTop =
              threadScrollRef.current.scrollHeight;
          }
        }, KEYBOARD_ANIMATION_MS);
      } else if (animTimer === null) {
        frame.classList.remove("is-viewport-animating", "is-viewport-closing");
      }

      if (next.shouldAnimateComposerRise) {
        clearComposerRise();
        workspace.classList.add("is-keyboard-entering");
        composerRiseTimer = window.setTimeout(() => {
          composerRiseTimer = null;
          workspace.classList.remove("is-keyboard-entering");
        }, COMPOSER_RISE_ANIMATION_MS);
      } else if (!next.isKeyboardOpen || orientationChanged) {
        clearComposerRise();
      }

      workspace.style.setProperty(
        "--ai-backdrop-height",
        `${next.snapshot.baseHeight}px`,
      );
      frame.style.setProperty("--ai-vv-height", `${next.height}px`);
      frame.style.setProperty("--ai-vv-top", `${next.offsetTop}px`);
      workspace.classList.toggle("is-keyboard-open", next.isKeyboardOpen);

      if (
        wasNearBottom &&
        thread &&
        next.isKeyboardOpen &&
        !next.shouldAnimate
      ) {
        thread.scrollTop = thread.scrollHeight;
      }
    };

    const scheduleSync = () => {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = null;
        syncNow();
      });
    };

    syncNow();

    const vv = window.visualViewport;
    vv?.addEventListener("resize", scheduleSync);
    vv?.addEventListener("scroll", scheduleSync);
    window.addEventListener("resize", scheduleSync);
    window.addEventListener("orientationchange", scheduleSync);

    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      clearAnimation();
      clearComposerRise();
      clearSettleTimer();
      vv?.removeEventListener("resize", scheduleSync);
      vv?.removeEventListener("scroll", scheduleSync);
      window.removeEventListener("resize", scheduleSync);
      window.removeEventListener("orientationchange", scheduleSync);
    };
  }, []);

  return { workspaceRef, frameRef, threadScrollRef };
}
