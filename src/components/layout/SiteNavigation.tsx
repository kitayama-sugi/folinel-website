import { Link, useRouterState } from "@tanstack/react-router";
import type { Ref } from "react";
import { WebAppActions } from "../WebAppActions";
import * as m from "../../paraglide/messages.js";

interface SiteNavigationProps {
  id: string;
  navigationRef: Ref<HTMLElement>;
  open: boolean;
  onNavigate: () => void;
  mobileActions: boolean;
}

export function SiteNavigation({
  id,
  navigationRef,
  open,
  onNavigate,
  mobileActions,
}: SiteNavigationProps) {
  const isHome = useRouterState({
    select: (state) => state.location.pathname === "/",
  });

  return (
    <nav
      id={id}
      ref={navigationRef}
      className={`nav-links ${open ? "is-open" : ""}`}
      aria-label={m.nav_main_aria()}
    >
      {isHome ? (
        <a href="#features" onClick={onNavigate}>
          {m.nav_features()}
        </a>
      ) : (
        <Link to="/" hash="features" onClick={onNavigate}>
          {m.nav_features()}
        </Link>
      )}
      <Link
        to="/download"
        activeProps={{ className: "nav-active" }}
        activeOptions={{ exact: true }}
        onClick={onNavigate}
      >
        {m.nav_download()}
      </Link>
      <Link
        to="/pricing"
        activeProps={{ className: "nav-active" }}
        activeOptions={{ exact: true }}
        onClick={onNavigate}
      >
        {m.nav_pricing()}
      </Link>
      {mobileActions && (
        <WebAppActions
          className="nav-mobile-app-actions"
          onNavigate={onNavigate}
        />
      )}
    </nav>
  );
}
