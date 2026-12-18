import { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { rewriteInputUrl, rewriteOutputUrl } from "./lib/i18n";
import { routeTree } from "./routeTree.gen";
import "./styles.css";

export function getRouter() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: 1, staleTime: 5_000 } },
  });
  return createRouter({
    routeTree,
    context: { queryClient },
    scrollRestoration: true,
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
