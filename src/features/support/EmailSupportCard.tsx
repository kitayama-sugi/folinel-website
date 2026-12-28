import { Mail } from "lucide-react";
import { CopyButton } from "../../components/ui/CopyButton";
import { SITE_CONFIG } from "../../lib/site";
import * as m from "../../paraglide/messages.js";

export function EmailSupportCard() {
  return (
    <article className="support-card support-card-primary">
      <span className="capability-icon" aria-hidden="true">
        <Mail size={17} />
      </span>
      <h2>{m.support_email_title()}</h2>
      <p>{m.support_email_desc()}</p>
      <div className="support-email-row">
        <code className="support-email-code">{SITE_CONFIG.supportEmail}</code>
        <CopyButton
          value={SITE_CONFIG.supportEmail}
          label={m.support_email_copy()}
          copiedLabel={m.support_email_copied()}
          className="support-copy-btn"
        />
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
  );
}
