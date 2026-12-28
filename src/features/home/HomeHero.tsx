import { Link } from "@tanstack/react-router";
import { Download } from "lucide-react";
import * as m from "../../paraglide/messages.js";

export function HomeHero() {
  return (
    <section className="hero-section">
      <div className="hero-ambient" aria-hidden="true" />
      <div className="container hero-container">
        <h1 className="hero-title hero-enter hero-enter-1">
          {m.home_hero_title_line1()}
          <br />
          <span>{m.home_hero_title_line2()}</span>
        </h1>
        <p className="hero-subtitle hero-enter hero-enter-2">
          {m.home_hero_subtitle()}
        </p>
        <div className="hero-release hero-enter hero-enter-3">
          <Link to="/download" className="cta-primary cta-hero">
            <Download size={15} aria-hidden="true" />
            <span>{m.home_hero_cta()}</span>
          </Link>
          <p className="hero-platforms">
            macOS · Windows · Linux · iOS · Android
          </p>
        </div>
      </div>
    </section>
  );
}
