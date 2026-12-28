import { Link } from "@tanstack/react-router";
import { BrandLogo } from "../BrandLogo";
import { COPYRIGHT_YEAR } from "../../lib/siteConfig";
import * as m from "../../paraglide/messages.js";

export function SiteFooter() {
  return (
    <footer className="footer-bar">
      <div className="container footer-inner">
        <div className="footer-left">
          <BrandLogo size="footer" />
          <span className="footer-copy">© {COPYRIGHT_YEAR} Lateron</span>
        </div>
        <nav className="footer-links" aria-label={m.footer_links_aria()}>
          <Link to="/terms">{m.footer_terms()}</Link>
          <Link to="/privacy">{m.footer_privacy()}</Link>
          <Link to="/refund">{m.footer_refund()}</Link>
          <Link to="/aup">{m.footer_aup()}</Link>
          <Link to="/support">{m.footer_contact()}</Link>
        </nav>
      </div>
    </footer>
  );
}
