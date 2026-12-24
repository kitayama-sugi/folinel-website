import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type HTMLAttributes,
  type KeyboardEvent as ReactKeyboardEvent,
  type TouchEvent as ReactTouchEvent,
} from "react";
import { useDismissibleMenu } from "./useDismissibleMenu";

type OpenMenuState = {
  kind: "folder" | "tag";
  id: string;
  openUp: boolean;
  alignLeft: boolean;
} | null;

export function useLibrarySidebar() {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [foldersOpen, setFoldersOpen] = useState(true);
  const [tagsOpen, setTagsOpen] = useState(true);
  const [openMenu, setOpenMenu] = useDismissibleMenu<OpenMenuState>(
    "[data-taxonomy-menu-root]",
    null,
  );
  const longPressTimerRef = useRef<number | null>(null);
  const longPressOriginRef = useRef<{ x: number; y: number } | null>(null);
  const longPressTriggeredRef = useRef(false);

  useEffect(() => {
    return () => {
      if (longPressTimerRef.current !== null) {
        window.clearTimeout(longPressTimerRef.current);
      }
    };
  }, []);
  useEffect(() => {
    if (!mobileDrawerOpen || typeof window === "undefined") return;
    if (typeof window.matchMedia !== "function") return;
    const mediaQuery = window.matchMedia("(min-width: 1025px)");
    const handleChange = () => {
      if (mediaQuery.matches) setMobileDrawerOpen(false);
    };
    handleChange();
    if (typeof mediaQuery.addEventListener === "function") {
      mediaQuery.addEventListener("change", handleChange);
      return () => mediaQuery.removeEventListener("change", handleChange);
    }
    mediaQuery.addListener(handleChange);
    return () => mediaQuery.removeListener(handleChange);
  }, [mobileDrawerOpen]);

  const openItemMenu = useCallback(
    (element: HTMLElement, kind: "folder" | "tag", id: string) => {
      const rect = element.getBoundingClientRect();
      const openUp = rect.bottom > window.innerHeight - 200;
      const alignLeft = kind === "tag" && rect.right < 185;
      setOpenMenu({ kind, id, openUp, alignLeft });
    },
    [setOpenMenu],
  );

  const cancelLongPress = useCallback(() => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    longPressOriginRef.current = null;
  }, []);

  const startLongPress = useCallback(
    (
      event: ReactTouchEvent<HTMLElement>,
      kind: "folder" | "tag",
      id: string,
    ) => {
      if (event.touches.length !== 1) {
        cancelLongPress();
        return;
      }
      const touch = event.touches[0]!;
      const target = event.currentTarget;
      cancelLongPress();
      longPressTriggeredRef.current = false;
      longPressOriginRef.current = { x: touch.clientX, y: touch.clientY };
      longPressTimerRef.current = window.setTimeout(() => {
        longPressTimerRef.current = null;
        longPressOriginRef.current = null;
        longPressTriggeredRef.current = true;
        openItemMenu(target, kind, id);
        try {
          navigator.vibrate?.(10);
        } catch {
          // ignore unsupported vibration errors
        }
      }, 450);
    },
    [cancelLongPress, openItemMenu],
  );

  const moveLongPress = useCallback(
    (event: ReactTouchEvent<HTMLElement>) => {
      const origin = longPressOriginRef.current;
      const touch = event.touches[0];
      if (!origin || !touch) return;
      if (
        Math.abs(touch.clientX - origin.x) > 10 ||
        Math.abs(touch.clientY - origin.y) > 10
      ) {
        cancelLongPress();
      }
    },
    [cancelLongPress],
  );

  const handleTaxonomyKeyDown = useCallback(
    (
      event: ReactKeyboardEvent<HTMLElement>,
      kind: "folder" | "tag",
      id: string,
    ) => {
      if (
        event.key === "ContextMenu" ||
        (event.shiftKey && event.key === "F10")
      ) {
        event.preventDefault();
        openItemMenu(event.currentTarget, kind, id);
      }
    },
    [openItemMenu],
  );

  const handleSidebarToggleClose = useCallback(() => {
    setOpenMenu(null);
    if (mobileDrawerOpen) {
      setMobileDrawerOpen(false);
    } else {
      setSidebarOpen(false);
    }
  }, [mobileDrawerOpen, setOpenMenu]);

  const closeItemMenu = useCallback(() => setOpenMenu(null), [setOpenMenu]);

  function itemMenuHandlers(
    kind: "folder" | "tag",
    id: string,
  ): HTMLAttributes<HTMLDivElement> {
    return {
      onContextMenu(event) {
        event.preventDefault();
        event.stopPropagation();
        cancelLongPress();
        openItemMenu(event.currentTarget, kind, id);
      },
      onTouchStart: (event) => startLongPress(event, kind, id),
      onTouchMove: moveLongPress,
      onTouchEnd: cancelLongPress,
      onTouchCancel: cancelLongPress,
      onKeyDown: (event) => handleTaxonomyKeyDown(event, kind, id),
    };
  }

  function consumeLongPress() {
    if (!longPressTriggeredRef.current) return false;
    longPressTriggeredRef.current = false;
    return true;
  }

  return {
    sidebarOpen,
    setSidebarOpen,
    mobileDrawerOpen,
    setMobileDrawerOpen,
    foldersOpen,
    setFoldersOpen,
    tagsOpen,
    setTagsOpen,
    openMenu,
    closeItemMenu,
    handleSidebarToggleClose,
    itemMenuHandlers,
    consumeLongPress,
  };
}
