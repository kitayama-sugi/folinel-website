import { createFileRoute } from "@tanstack/react-router";
import { SiteLayout } from "../components/layout/SiteLayout";
import { SupportChannels } from "../features/support/SupportChannels";
import { SupportFaq } from "../features/support/SupportFaq";
import { buildSocialMeta } from "../lib/site";
import * as m from "../paraglide/messages.js";
import pageStyles from "../styles/pages/support.css?url";

export const Route = createFileRoute("/support")({
  head: () => ({
    links: [{ rel: "stylesheet", href: pageStyles }],
    meta: buildSocialMeta({
      title: m.support_meta_title(),
      description: m.support_meta_description(),
      pathname: "/support",
    }),
  }),
  component: SupportPage,
});

function SupportPage() {
  return (
    <SiteLayout className="support-shell" mainClassName="support-main">
      <section className="support-hero">
        <div className="container">
          <h1>{m.support_hero_title()}</h1>
          <p>{m.support_hero_desc()}</p>
        </div>
      </section>
      <SupportChannels />
      <SupportFaq />
    </SiteLayout>
  );
}
