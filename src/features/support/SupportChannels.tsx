import { Link } from "@tanstack/react-router";
import { Check, Download, UserRound } from "lucide-react";
import { getAppUrl } from "../../lib/site";
import { EmailSupportCard } from "./EmailSupportCard";
import * as m from "../../paraglide/messages.js";

export function SupportChannels() {
  const checklist = [
    { key: "environment", label: m.support_checklist_1() },
    { key: "steps", label: m.support_checklist_2() },
    { key: "details", label: m.support_checklist_3() },
  ];
  return (
    <section
      className="support-channels"
      aria-label={m.support_channels_aria()}
    >
      <div className="container">
        <div className="support-grid">
          <EmailSupportCard />
          <article className="support-card">
            <span className="capability-icon" aria-hidden="true">
              <UserRound size={17} />
            </span>
            <h2>{m.support_account_title()}</h2>
            <p>{m.support_account_desc()}</p>
            <div className="support-card-foot">
              <a
                href={getAppUrl("/account")}
                className="cta-secondary cta-sm support-cta"
              >
                {m.support_account_cta()}
              </a>
            </div>
          </article>
          <article className="support-card">
            <span className="capability-icon" aria-hidden="true">
              <Download size={17} />
            </span>
            <h2>{m.support_download_title()}</h2>
            <p>{m.support_download_desc()}</p>
            <div className="support-card-foot">
              <Link to="/download" className="cta-secondary cta-sm support-cta">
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
              <li key={item.key}>
                <Check size={14} aria-hidden="true" />
                <span>{item.label}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
