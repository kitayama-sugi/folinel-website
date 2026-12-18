import { QueryClientProvider } from "@tanstack/react-query";
import {
  createRootRouteWithContext,
  HeadContent,
  Outlet,
  Scripts,
} from "@tanstack/react-router";
import type { QueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import {
  getThemePreference,
  LIGHT_THEME_COLOR,
  THEME_INIT_SCRIPT,
} from "../lib/theme";

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()(
  {
    head: () => ({
      meta: [
        { charSet: "utf-8" },
        {
          name: "viewport",
          content: "width=device-width, initial-scale=1, viewport-fit=cover",
        },
        { title: "Lateron — 社交媒体解析与网页收藏阅读空间" },
        {
          name: "description",
          content:
            "Lateron 是一款面向社交媒体解析与网页收藏的跨端阅读应用，帮你收下图文、文章与视频，在安静的空间里专注阅读、划线整理并多端同步。",
        },
        { name: "theme-color", content: LIGHT_THEME_COLOR },
      ],
      links: [
        {
          rel: "icon",
          type: "image/svg+xml",
          href: "/images/lateron-mark.svg",
        },
        { rel: "alternate icon", href: "/images/lateron-mark.png" },
      ],
      scripts: [{ children: THEME_INIT_SCRIPT }],
    }),
    component: Root,
  },
);
function Root() {
  const { queryClient } = Route.useRouteContext();
  useEffect(() => {
    getThemePreference();
  }, []);
  return (
    <html lang="zh-CN" suppressHydrationWarning>
      <head>
        <HeadContent />
      </head>
      <body>
        <QueryClientProvider client={queryClient}>
          <Outlet />
        </QueryClientProvider>
        <Scripts />
      </body>
    </html>
  );
}
