import { QueryClientProvider } from "@tanstack/react-query";
import {
  createRootRouteWithContext,
  HeadContent,
  Outlet,
  Scripts,
} from "@tanstack/react-router";
import type { QueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { SiteNoticeBanner } from "../components/SiteNoticeBanner";
import { sessionRevision, subscribeSession } from "../features/auth/session";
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

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()(
  {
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
        ],
      };
    },
    component: Root,
  },
);

function Root() {
  const { queryClient } = Route.useRouteContext();
  const lang = getHtmlLang();
  useEffect(() => {
    let revision = sessionRevision();
    return subscribeSession(() => {
      if (revision === sessionRevision()) return;
      revision = sessionRevision();
      // Also retire inactive snapshots after a login change in another tab.
      queryClient.removeQueries({
        predicate: ({ queryKey }) =>
          (queryKey[0] === "account" || queryKey[0] === "library") &&
          queryKey.at(-1) !== revision,
      });
    });
  }, [queryClient]);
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
        <QueryClientProvider client={queryClient}>
          <SiteNoticeBanner />
          <Outlet />
        </QueryClientProvider>
        <Scripts />
      </body>
    </html>
  );
}
