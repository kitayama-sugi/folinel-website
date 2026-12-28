import { useRouterState } from "@tanstack/react-router";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { BrandLogo } from "../BrandLogo";
import { LanguageSwitcher } from "../LanguageSwitcher";
import { ThemeToggle } from "../ThemeToggle";
import { WebAppActions } from "../WebAppActions";
import { MobileNavigation } from "./MobileNavigation";
import { SiteNavigation } from "./SiteNavigation";

export type SiteHeaderVariant = "standard" | "legal" | "notfound";

export function SiteHeader({
  variant = "standard",
}: {
  variant?: SiteHeaderVariant;
}) {
  const location = useRouterState({ select: (state) => state.location.href });
  return (
    <SiteHeaderControls key={`${variant}:${location}`} variant={variant} />
  );
}

function SiteHeaderControls({ variant }: { variant: SiteHeaderVariant }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [languageOpen, setLanguageOpen] = useState(false);
  const navigationId = useId();
  const navigationRef = useRef<HTMLElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const closeNavigation = useCallback((restoreFocus = false) => {
    setMenuOpen(false);
    if (restoreFocus) toggleRef.current?.focus();
  }, []);
  const changeLanguageOpen = useCallback((open: boolean) => {
    setLanguageOpen(open);
    if (open) setMenuOpen(false);
  }, []);

  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 721px)");
    const reset = () => {
      if (desktop.matches) setMenuOpen(false);
    };
    reset();
    desktop.addEventListener("change", reset);
    return () => desktop.removeEventListener("change", reset);
  }, []);

  useEffect(() => {
    if (!menuOpen) return;
    navigationRef.current?.querySelector<HTMLAnchorElement>("a[href]")?.focus();
    const contains = (target: EventTarget | null) =>
      target instanceof Node &&
      (navigationRef.current?.contains(target) ||
        toggleRef.current?.contains(target));
    const onPointerDown = (event: PointerEvent) => {
      if (!contains(event.target)) closeNavigation();
    };
    const onFocusOut = (event: FocusEvent) => {
      if (contains(event.target) && !contains(event.relatedTarget))
        closeNavigation();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        closeNavigation(true);
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("focusout", onFocusOut);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("focusout", onFocusOut);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [menuOpen, closeNavigation]);

  const utilities = (
    <div className="nav-utilities">
      <LanguageSwitcher open={languageOpen} onOpenChange={changeLanguageOpen} />
      <ThemeToggle />
    </div>
  );

  return (
    <header className="nav-bar">
      <div className="nav-inner">
        {variant === "legal" ? (
          <>
            <BrandLogo />
            {utilities}
          </>
        ) : (
          <>
            <div className="nav-left">
              <BrandLogo />
              <SiteNavigation
                id={navigationId}
                navigationRef={navigationRef}
                open={menuOpen}
                onNavigate={() => closeNavigation()}
                mobileActions={variant === "standard"}
              />
            </div>
            <div className="nav-right">
              {utilities}
              <WebAppActions className="nav-app-actions" />
              {variant === "standard" && (
                <MobileNavigation
                  controls={navigationId}
                  toggleRef={toggleRef}
                  open={menuOpen}
                  onToggle={() => {
                    if (menuOpen) closeNavigation(true);
                    else {
                      setLanguageOpen(false);
                      setMenuOpen(true);
                    }
                  }}
                />
              )}
            </div>
          </>
        )}
      </div>
    </header>
  );
}
