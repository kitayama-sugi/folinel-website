import { BrandLogo } from "../components/BrandLogo";
import { LanguageSwitcher } from "../components/LanguageSwitcher";
import { NavAuthActions } from "../components/NavAuthActions";
import { ProductPreview } from "../components/ProductPreview";
import { ThemeToggle } from "../components/ThemeToggle";
import * as m from "../paraglide/messages.js";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  BookOpen,
  Download,
  FolderKanban,
  Link2,
  Menu,
  RefreshCw,
  X,
} from "lucide-react";
import { useState } from "react";

export const Route = createFileRoute("/")({ component: HomePage });

function HomePage() {
  const [menuOpen, setMenuOpen] = useState(false);

  const capabilities = [
    {
      key: "parse",
      icon: Link2,
      title: m.home_capability_parse_title(),
      description: m.home_capability_parse_desc(),
    },
    {
      key: "read",
      icon: BookOpen,
      title: m.home_capability_read_title(),
      description: m.home_capability_read_desc(),
    },
    {
      key: "organize",
      icon: FolderKanban,
      title: m.home_capability_organize_title(),
      description: m.home_capability_organize_desc(),
    },
    {
      key: "sync",
      icon: RefreshCw,
      title: m.home_capability_sync_title(),
      description: m.home_capability_sync_desc(),
    },
  ];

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
          <div className="container">
            <h1 className="hero-title">
              {m.home_hero_title_line1()}
              <br />
              <span>{m.home_hero_title_line2()}</span>
            </h1>

            <p className="hero-subtitle">{m.home_hero_subtitle()}</p>

            <div className="hero-release">
              <Link to="/download" className="cta-primary">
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
          <div className="container">
            <ProductPreview />
          </div>
        </section>

        <section
          className="capabilities-section"
          id="features"
          aria-label={m.home_capabilities_aria()}
        >
          <div className="container">
            <div className="capability-grid">
              {capabilities.map((item) => {
                const Icon = item.icon;
                return (
                  <article key={item.key} className="capability-cell">
                    <span className="capability-icon" aria-hidden="true">
                      <Icon size={17} />
                    </span>
                    <h2>{item.title}</h2>
                    <p>{item.description}</p>
                  </article>
                );
              })}
            </div>
          </div>
        </section>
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
