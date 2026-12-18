import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { BrandLogo } from "../../components/BrandLogo";
import { LanguageSwitcher } from "../../components/LanguageSwitcher";
import { ThemeToggle } from "../../components/ThemeToggle";
import * as m from "../../paraglide/messages.js";

interface LegalPageProps {
  title: string;
  updatedAt: string;
  summary: string;
  active: "terms" | "privacy" | "refund";
  children: ReactNode;
}

export function LegalPage({
  title,
  updatedAt,
  summary,
  active,
  children,
}: LegalPageProps) {
  const legalLinks = [
    { key: "terms", to: "/terms", label: m.footer_terms() },
    { key: "privacy", to: "/privacy", label: m.footer_privacy() },
    { key: "refund", to: "/refund", label: m.footer_refund() },
  ] as const;

  return (
    <div className="legal-shell">
      <header className="nav-bar">
        <div className="nav-inner">
          <BrandLogo />

          <div className="nav-utilities">
            <LanguageSwitcher />
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="legal-main">
        <article className="legal-article">
          <header className="legal-header">
            <nav className="legal-tabs" aria-label={m.legal_tabs_aria()}>
              {legalLinks.map((item) => (
                <Link
                  key={item.key}
                  to={item.to}
                  className={`legal-tab ${active === item.key ? "is-active" : ""}`}
                >
                  {item.label}
                </Link>
              ))}
            </nav>

            <h1>{title}</h1>
            <p className="legal-summary">{summary}</p>
            <p className="legal-meta">{m.legal_meta_line({ updatedAt })}</p>
          </header>

          <div className="legal-notice" role="note">
            {m.legal_draft_notice_prefix()}
            <code>{m.legal_draft_notice_placeholder()}</code>
            {m.legal_draft_notice_suffix()}
          </div>

          <div className="legal-body">{children}</div>
        </article>
      </main>

      <footer className="footer-bar">
        <div className="container footer-inner">
          <div className="footer-left">
            <BrandLogo size="footer" />
            <span className="footer-copy">© 2026 Lateron</span>
          </div>

          <div className="footer-links">
            <Link to="/terms">{m.footer_terms()}</Link>
            <Link to="/privacy">{m.footer_privacy()}</Link>
            <Link to="/refund">{m.footer_refund()}</Link>
            <button type="button" className="footer-contact-btn">
              {m.footer_contact()}
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
