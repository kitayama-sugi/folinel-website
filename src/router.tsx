import { createRouter, lazyRouteComponent } from "@tanstack/react-router";
import { rewriteInputUrl, rewriteOutputUrl } from "./lib/i18n";
import { routeTree } from "./routeTree.gen";
import "./styles.css";

export function getRouter() {
  return createRouter({
    routeTree,
    scrollRestoration: true,
    defaultNotFoundComponent: lazyRouteComponent(
      () => import("./components/NotFoundPage"),
      "NotFoundPage",
    ),
    rewrite: {
      input: ({ url }) => rewriteInputUrl(url),
      output: ({ url }) => rewriteOutputUrl(url),
    },
  });
}

declare module "@tanstack/react-router" {
  interface Register {
    router: ReturnType<typeof getRouter>;
  }
}
