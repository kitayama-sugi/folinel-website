import { createFileRoute } from "@tanstack/react-router";
import { SiteLayout } from "../components/layout/SiteLayout";
import { ComparisonTable } from "../features/pricing/ComparisonTable";
import { PricingFaq } from "../features/pricing/PricingFaq";
import { PricingPlans } from "../features/pricing/PricingPlans";
import { buildSocialMeta } from "../lib/site";
import * as m from "../paraglide/messages.js";
import pageStyles from "../styles/pages/pricing.css?url";

export const Route = createFileRoute("/pricing")({
  head: () => ({
    links: [{ rel: "stylesheet", href: pageStyles }],
    meta: buildSocialMeta({
      title: m.pricing_meta_title(),
      description: m.pricing_meta_description(),
      pathname: "/pricing",
    }),
  }),
  component: PricingPage,
});

function PricingPage() {
  return (
    <SiteLayout className="pricing-shell" mainClassName="pricing-main">
      <section className="pricing-hero">
        <div className="container">
          <h1>{m.pricing_hero_title()}</h1>
          <p>{m.pricing_hero_desc()}</p>
        </div>
      </section>
      <PricingPlans />
      <ComparisonTable />
      <PricingFaq />
    </SiteLayout>
  );
}
