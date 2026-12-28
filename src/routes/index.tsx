import { createFileRoute } from "@tanstack/react-router";
import { SiteLayout } from "../components/layout/SiteLayout";
import { FeatureShowcase } from "../features/home/FeatureShowcase";
import { ProductPreview } from "../features/home/ProductPreview";
import { Reveal } from "../components/Reveal";
import { SupportedSources } from "../features/home/SupportedSources";
import { HomeHero } from "../features/home/HomeHero";
import * as m from "../paraglide/messages.js";
import pageStyles from "../styles/pages/home.css?url";

export const Route = createFileRoute("/")({
  head: () => ({ links: [{ rel: "stylesheet", href: pageStyles }] }),
  component: HomePage,
});

function HomePage() {
  return (
    <SiteLayout className="home-page" mainClassName="home-main">
      <HomeHero />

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
    </SiteLayout>
  );
}
