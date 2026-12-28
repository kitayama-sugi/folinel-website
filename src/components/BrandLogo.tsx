import { Link } from "@tanstack/react-router";
import * as m from "../paraglide/messages.js";
import { ThemedImage } from "./ThemedImage";

interface BrandLogoProps {
  size?: "nav" | "footer";
}

export function BrandLogo({ size = "nav" }: BrandLogoProps) {
  const className =
    size === "footer" ? "brand-mark brand-mark-sm" : "brand-mark";

  return (
    <Link to="/" className={className} aria-label={m.brand_home_aria()}>
      <ThemedImage
        light="/images/lateron-logo.webp"
        dark="/images/lateron-logo-white.webp"
        alt="Lateron"
        className="brand-logo"
        width={260}
        height={96}
      />
    </Link>
  );
}
