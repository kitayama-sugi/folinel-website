import {
  createRootRoute,
  ClientOnly,
  lazyRouteComponent,
  HeadContent,
  Outlet,
  Scripts,
} from "@tanstack/react-router";
import { useEffect } from "react";
import { getHtmlLang, LOCALE_REDIRECT_SCRIPT } from "../lib/i18n";
import {
  buildSocialMeta,
  getAbsoluteAlternateLinks,
  getCanonicalUrl,
} from "../lib/site";
import {
  getThemePreference,
  LIGHT_THEME_COLOR,
  THEME_INIT_SCRIPT,
} from "../lib/theme";
import * as m from "../paraglide/messages.js";
import { SITE_SLOTS } from "../lib/slots";
import { buildStructuredData, serializeJsonLd } from "../lib/siteConfig";

const SiteNotice = lazyRouteComponent(
  () => import("../components/SiteNoticeBanner"),
  "SiteNotice",
);

export const Route = createRootRoute({
  head: ({ matches }) => {
    const leafPathname = matches.at(-1)?.pathname ?? "/";
    return {
      meta: [
        { charSet: "utf-8" },
        {
          name: "viewport",
          content: "width=device-width, initial-scale=1, viewport-fit=cover",
        },
        ...buildSocialMeta({
          title: m.site_title_default(),
          description: m.site_description_default(),
          pathname: leafPathname,
        }),
        { name: "referrer", content: "strict-origin-when-cross-origin" },
        { name: "theme-color", content: LIGHT_THEME_COLOR },
      ],
      links: [
        {
          rel: "icon",
          type: "image/svg+xml",
          href: "/images/lateron-mark.svg",
        },
        { rel: "alternate icon", href: "/images/lateron-mark.png" },
        {
          rel: "apple-touch-icon",
          href: "/images/lateron-app-icon.png",
        },
        {
          rel: "canonical",
          href: getCanonicalUrl(leafPathname),
        },
        ...getAbsoluteAlternateLinks(leafPathname),
      ],
      scripts: [
        { children: LOCALE_REDIRECT_SCRIPT },
        { children: THEME_INIT_SCRIPT },
        {
          type: "application/ld+json",
          children: serializeJsonLd(buildStructuredData()),
        },
      ],
    };
  },
  component: Root,
});

function Root() {
  const lang = getHtmlLang();
  useEffect(() => {
    getThemePreference();
    document.documentElement.lang = lang;
  }, [lang]);
  return (
    <html lang={lang} suppressHydrationWarning>
      <head>
        <HeadContent />
      </head>
      <body>
        {SITE_SLOTS.endpoints.notice && (
          <ClientOnly fallback={null}>
            <SiteNotice />
          </ClientOnly>
        )}
        <Outlet />
        <Scripts />
      </body>
    </html>
  );
}
