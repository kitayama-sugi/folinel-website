import { Link } from "@tanstack/react-router";
import { ArrowLeft, Download, ExternalLink, LifeBuoy } from "lucide-react";
import { SiteLayout } from "./layout/SiteLayout";
import * as m from "../paraglide/messages.js";
import { getAppUrl } from "../lib/site";

export function NotFoundPage() {
  return (
    <SiteLayout
      className="notfound-shell"
      mainClassName="notfound-main"
      headerVariant="notfound"
    >
      <meta name="robots" content="noindex, nofollow" />
      <div className="container notfound-inner">
        <span className="notfound-code" aria-hidden="true">
          404
        </span>
        <h1>{m.notfound_title()}</h1>
        <p>{m.notfound_desc()}</p>

        <div className="notfound-actions">
          <Link to="/" className="cta-primary">
            <ArrowLeft size={15} aria-hidden="true" />
            <span>{m.notfound_home()}</span>
          </Link>
          <a href={getAppUrl("/")} className="cta-secondary">
            <ExternalLink size={15} aria-hidden="true" />
            <span>{m.nav_open_web()}</span>
          </a>
          <Link to="/download" className="cta-secondary">
            <Download size={15} aria-hidden="true" />
            <span>{m.notfound_download()}</span>
          </Link>
          <Link to="/support" className="cta-secondary">
            <LifeBuoy size={15} aria-hidden="true" />
            <span>{m.notfound_support()}</span>
          </Link>
        </div>
      </div>
    </SiteLayout>
  );
}
