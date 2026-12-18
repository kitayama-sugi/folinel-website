import { createFileRoute, Link } from "@tanstack/react-router";
import { Download, Menu, X } from "lucide-react";
import { useState } from "react";
import { BrandLogo } from "../components/BrandLogo";
import { FeatureShowcase } from "../components/FeatureShowcase";
import { LanguageSwitcher } from "../components/LanguageSwitcher";
import { NavAuthActions } from "../components/NavAuthActions";
import { ProductPreview } from "../components/ProductPreview";
import { Reveal } from "../components/Reveal";
import { SupportedSources } from "../components/SupportedSources";
import { ThemeToggle } from "../components/ThemeToggle";
import * as m from "../paraglide/messages.js";

export const Route = createFileRoute("/")({ component: HomePage });

function HomePage() {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <div className="home-page">
      <header className="nav-bar">
        <div className="nav-inner">
          <div className="nav-left">
            <BrandLogo />

            <nav
              className={`nav-links ${menuOpen ? "is-open" : ""}`}
              aria-label={m.nav_main_aria()}
            >
              <a href="#features" onClick={() => setMenuOpen(false)}>
                {m.nav_features()}
              </a>
              <Link to="/download" onClick={() => setMenuOpen(false)}>
                {m.nav_download()}
              </Link>
              <Link to="/pricing" onClick={() => setMenuOpen(false)}>
                {m.nav_pricing()}
              </Link>

              <NavAuthActions
                className="nav-mobile-auth"
                onNavigate={() => setMenuOpen(false)}
              />
            </nav>
          </div>

          <div className="nav-right">
            <div className="nav-utilities">
              <LanguageSwitcher />
              <ThemeToggle />
            </div>

            <NavAuthActions className="nav-auth" />

            <button
              type="button"
              className="nav-toggle"
              aria-expanded={menuOpen}
              aria-label={menuOpen ? m.nav_close_aria() : m.nav_open_aria()}
              onClick={() => setMenuOpen((open) => !open)}
            >
              {menuOpen ? <X size={19} /> : <Menu size={19} />}
            </button>
          </div>
        </div>
      </header>

      <main className="home-main">
        <section className="hero-section">
          <div className="hero-ambient" aria-hidden="true" />
          <div className="container hero-container">
            <h1 className="hero-title hero-enter hero-enter-1">
              {m.home_hero_title_line1()}
              <br />
              <span>{m.home_hero_title_line2()}</span>
            </h1>

            <p className="hero-subtitle hero-enter hero-enter-2">
              {m.home_hero_subtitle()}
            </p>

            <div className="hero-release hero-enter hero-enter-3">
              <Link to="/download" className="cta-primary cta-hero">
                <Download size={15} aria-hidden="true" />
                <span>{m.home_hero_cta()}</span>
              </Link>
              <p className="hero-platforms">
                macOS · Windows · Linux · iOS · Android
              </p>
            </div>
          </div>
        </section>

        <section className="preview-section" aria-label={m.home_preview_aria()}>
          <div className="container container-showcase">
            <div className="hero-enter hero-enter-4">
              <ProductPreview />
            </div>
          </div>
        </section>

        <Reveal>
          <FeatureShowcase />
        </Reveal>

        <Reveal delayMs={60}>
          <SupportedSources />
        </Reveal>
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
            <button type="button" className="footer-contact-btn">
              {m.footer_contact()}
            </button>
          </nav>
        </div>
      </footer>
    </div>
  );
}
