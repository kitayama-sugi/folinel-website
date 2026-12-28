import type { ReactNode } from "react";
import { SiteFooter } from "./SiteFooter";
import { SiteHeader, type SiteHeaderVariant } from "./SiteHeader";
import * as m from "../../paraglide/messages.js";

export function SiteLayout({
  className,
  mainClassName,
  headerVariant = "standard",
  children,
}: {
  className: string;
  mainClassName: string;
  headerVariant?: SiteHeaderVariant;
  children: ReactNode;
}) {
  return (
    <div className={className}>
      <a className="skip-link" href="#main-content">
        {m.site_skip_content()}
      </a>
      <SiteHeader variant={headerVariant} />
      <main id="main-content" tabIndex={-1} className={mainClassName}>
        {children}
      </main>
      <SiteFooter />
    </div>
  );
}
