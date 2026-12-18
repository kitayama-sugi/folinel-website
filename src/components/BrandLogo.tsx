import { Link } from "@tanstack/react-router";
import * as m from "../paraglide/messages.js";

interface BrandLogoProps {
  size?: "nav" | "footer";
}

export function BrandLogo({ size = "nav" }: BrandLogoProps) {
  const className =
    size === "footer" ? "brand-mark brand-mark-sm" : "brand-mark";

  return (
    <Link to="/" className={className} aria-label={m.brand_home_aria()}>
      <img
        src="/images/lateron-logo.png"
        alt="Lateron"
        className="brand-logo brand-logo-light"
        width={1300}
        height={480}
      />
      <img
        src="/images/lateron-logo-white.png"
        alt=""
        aria-hidden="true"
        className="brand-logo brand-logo-dark"
        width={1300}
        height={480}
      />
    </Link>
  );
}
