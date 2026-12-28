import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { SiteLayout } from "../../components/layout/SiteLayout";
import { LEGAL_PUBLICATION } from "../../lib/publication";
import * as m from "../../paraglide/messages.js";

interface LegalPageProps {
  title: string;
  summary: string;
  active: "terms" | "privacy" | "refund";
  children: ReactNode;
}

export function LegalPage({
  title,
  summary,
  active,
  children,
}: LegalPageProps) {
  const publication = LEGAL_PUBLICATION[active];
  const legalLinks = [
    { key: "terms", to: "/terms", label: m.footer_terms() },
    { key: "privacy", to: "/privacy", label: m.footer_privacy() },
    { key: "refund", to: "/refund", label: m.footer_refund() },
  ] as const;

  return (
    <SiteLayout
      className="legal-shell"
      mainClassName="legal-main"
      headerVariant="legal"
    >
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
          <p className="legal-meta">
            {publication.status === "approved" && publication.revisedAt
              ? m.legal_meta_line({ updatedAt: publication.revisedAt })
              : m.legal_draft_status()}
          </p>
        </header>

        {publication.status !== "approved" && (
          <div className="legal-notice" role="note">
            {m.legal_draft_notice_prefix()}
            <code>{m.legal_draft_notice_placeholder()}</code>
            {m.legal_draft_notice_suffix()}
          </div>
        )}

        <div className="legal-body">{children}</div>
      </article>
    </SiteLayout>
  );
}
