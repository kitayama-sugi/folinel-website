import { createFileRoute, Link } from "@tanstack/react-router";
import {
  Check,
  ChevronDown,
  Copy,
  Download,
  Mail,
  Menu,
  ShieldCheck,
  UserRound,
  X,
} from "lucide-react";
import { useState } from "react";
import { BrandLogo } from "../components/BrandLogo";
import { LanguageSwitcher } from "../components/LanguageSwitcher";
import { NavAuthActions } from "../components/NavAuthActions";
import { ThemeToggle } from "../components/ThemeToggle";
import { buildSocialMeta, SITE_CONFIG } from "../lib/site";
import * as m from "../paraglide/messages.js";

export const Route = createFileRoute("/support")({
  head: () => ({
    meta: buildSocialMeta({
      title: m.support_meta_title(),
      description: m.support_meta_description(),
      pathname: "/support",
    }),
  }),
  component: SupportPage,
});

function SupportPage() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(SITE_CONFIG.supportEmail);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback: let the user select the visible email address directly.
    }
  };

  const checklist = [
    m.support_checklist_1(),
    m.support_checklist_2(),
    m.support_checklist_3(),
  ];

  const supportFaqs = [
    {
      key: "parse",
      question: m.support_faq_1_q(),
      answer: m.support_faq_1_a(),
    },
    {
      key: "sync",
      question: m.support_faq_2_q(),
      answer: m.support_faq_2_a(),
    },
    {
      key: "auth",
      question: m.support_faq_3_q(),
      answer: m.support_faq_3_a(),
    },
    {
      key: "refund",
      question: m.support_faq_4_q(),
      answer: m.support_faq_4_a(),
    },
    {
      key: "export",
      question: m.support_faq_5_q(),
      answer: m.support_faq_5_a(),
    },
  ];

  return (
    <div className="support-shell">
      <header className="nav-bar">
        <div className="nav-inner">
          <div className="nav-left">
            <BrandLogo />

            <nav
              className={`nav-links ${menuOpen ? "is-open" : ""}`}
              aria-label={m.nav_main_aria()}
            >
              <Link to="/" hash="features" onClick={() => setMenuOpen(false)}>
                {m.nav_features()}
              </Link>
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

      <main className="support-main">
        <section className="support-hero">
          <div className="container">
            <h1>{m.support_hero_title()}</h1>
            <p>{m.support_hero_desc()}</p>
          </div>
        </section>

        <section
          className="support-channels"
          aria-label={m.support_channels_aria()}
        >
          <div className="container">
            <div className="support-grid">
              <article className="support-card support-card-primary">
                <span className="capability-icon" aria-hidden="true">
                  <Mail size={17} />
                </span>
                <h2>{m.support_email_title()}</h2>
                <p>{m.support_email_desc()}</p>
                <div className="support-email-row">
                  <code className="support-email-code">
                    {SITE_CONFIG.supportEmail}
                  </code>
                  <button
                    type="button"
                    className="support-copy-btn"
                    onClick={() => void handleCopyEmail()}
                  >
                    {copied ? (
                      <Check size={13} aria-hidden="true" />
                    ) : (
                      <Copy size={13} aria-hidden="true" />
                    )}
                    <span>
                      {copied
                        ? m.support_email_copied()
                        : m.support_email_copy()}
                    </span>
                  </button>
                </div>
                <div className="support-card-foot">
                  <a
                    href={`mailto:${SITE_CONFIG.supportEmail}`}
                    className="cta-primary cta-sm support-cta"
                  >
                    <Mail size={14} aria-hidden="true" />
                    <span>{m.support_email_cta()}</span>
                  </a>
                </div>
              </article>

              <article className="support-card">
                <span className="capability-icon" aria-hidden="true">
                  <UserRound size={17} />
                </span>
                <h2>{m.support_account_title()}</h2>
                <p>{m.support_account_desc()}</p>
                <div className="support-card-foot">
                  <Link
                    to="/account"
                    className="cta-secondary cta-sm support-cta"
                  >
                    {m.support_account_cta()}
                  </Link>
                </div>
              </article>

              <article className="support-card">
                <span className="capability-icon" aria-hidden="true">
                  <Download size={17} />
                </span>
                <h2>{m.support_download_title()}</h2>
                <p>{m.support_download_desc()}</p>
                <div className="support-card-foot">
                  <Link
                    to="/download"
                    className="cta-secondary cta-sm support-cta"
                  >
                    {m.support_download_cta()}
                  </Link>
                </div>
              </article>
            </div>

            <div className="support-checklist">
              <div className="support-checklist-head">
                <h2>{m.support_checklist_title()}</h2>
                <p>{m.support_checklist_desc()}</p>
              </div>
              <ul className="support-checklist-items">
                {checklist.map((item) => (
                  <li key={item}>
                    <Check size={14} aria-hidden="true" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        <section
          className="support-faq"
          id="faq"
          aria-label={m.support_faq_aria()}
        >
          <div className="container">
            <header className="pricing-section-head">
              <h2>{m.support_faq_title()}</h2>
              <p>{m.support_faq_desc()}</p>
            </header>

            <div className="faq-list">
              {supportFaqs.map((item) => (
                <details key={item.key} className="faq-item">
                  <summary className="faq-summary">
                    <span>{item.question}</span>
                    <ChevronDown
                      size={16}
                      aria-hidden="true"
                      className="faq-chevron"
                    />
                  </summary>
                  <p className="faq-answer">{item.answer}</p>
                </details>
              ))}
            </div>

            <div className="pricing-policy-bar support-policy-bar">
              <div className="policy-bar-copy">
                <ShieldCheck size={16} aria-hidden="true" />
                <span>
                  {m.support_legal_bar()}{" "}
                  <Link to="/terms">{m.footer_terms()}</Link>
                  {" · "}
                  <Link to="/privacy">{m.footer_privacy()}</Link>
                  {" · "}
                  <Link to="/refund">{m.footer_refund()}</Link>
                </span>
              </div>
              <Link to="/pricing" className="membership-link">
                {m.nav_pricing()}
              </Link>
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
            <Link to="/support">{m.footer_contact()}</Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
