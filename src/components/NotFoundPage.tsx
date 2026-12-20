import { Link } from "@tanstack/react-router";
import { ArrowLeft, Download, LifeBuoy } from "lucide-react";
import { BrandLogo } from "./BrandLogo";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { NavAuthActions } from "./NavAuthActions";
import { ThemeToggle } from "./ThemeToggle";
import * as m from "../paraglide/messages.js";

export function NotFoundPage() {
  return (
    <div className="notfound-shell">
      <header className="nav-bar">
        <div className="nav-inner">
          <div className="nav-left">
            <BrandLogo />
            <nav className="nav-links" aria-label={m.nav_main_aria()}>
              <Link to="/" hash="features">
                {m.nav_features()}
              </Link>
              <Link to="/download">{m.nav_download()}</Link>
              <Link to="/pricing">{m.nav_pricing()}</Link>
            </nav>
          </div>

          <div className="nav-right">
            <div className="nav-utilities">
              <LanguageSwitcher />
              <ThemeToggle />
            </div>
            <NavAuthActions className="nav-auth" />
          </div>
        </div>
      </header>

      <main className="notfound-main">
        <div className="container notfound-inner">
          <span className="notfound-code" aria-hidden="true">
            404
          </span>
          <h1>{m.notfound_title()}</h1>
          <p>{m.notfound_desc()}</p>

          <div className="notfound-actions">
            <Link to="/" className="cta-primary">
              <ArrowLeft size={15} aria-hidden="true" />
              <span>{m.notfound_home()}</span>
            </Link>
            <Link to="/download" className="cta-secondary">
              <Download size={15} aria-hidden="true" />
              <span>{m.notfound_download()}</span>
            </Link>
            <Link to="/support" className="cta-secondary">
              <LifeBuoy size={15} aria-hidden="true" />
              <span>{m.notfound_support()}</span>
            </Link>
          </div>
        </div>
      </main>

      <footer className="footer-bar">
        <div className="container footer-inner">
          <div className="footer-left">
            <BrandLogo size="footer" />
            <span className="footer-copy">© 2026 Lateron</span>
          </div>

          <nav className="footer-links" aria-label={m.footer_links_aria()}>
            <Link to="/terms">{m.footer_terms()}</Link>
            <Link to="/privacy">{m.footer_privacy()}</Link>
            <Link to="/refund">{m.footer_refund()}</Link>
            <Link to="/support">{m.footer_contact()}</Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
