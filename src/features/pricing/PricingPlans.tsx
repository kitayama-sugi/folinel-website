import { Link } from "@tanstack/react-router";
import { getAppUrl } from "../../lib/site";
import * as m from "../../paraglide/messages.js";

/** Commercial terms are intentionally unpublished until separately approved. */
export function PricingPlans() {
  return (
    <section className="pricing-tiers" aria-label={m.pricing_pending_title()}>
      <div className="container">
        <article className="tier-card pricing-pending">
          <h2>{m.pricing_pending_title()}</h2>
          <p>{m.pricing_pending_description()}</p>
          <div className="pricing-pending-actions">
            <Link to="/support" className="cta-primary">
              {m.footer_contact()}
            </Link>
            <a href={getAppUrl("/")} className="cta-secondary">
              {m.nav_open_web()}
            </a>
          </div>
        </article>
      </div>
    </section>
  );
}
