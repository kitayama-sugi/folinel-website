import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";

let browserClient: QueryClient | undefined;

function createClient() {
  return new QueryClient({
    defaultOptions: { queries: { retry: 1, staleTime: 5_000 } },
  });
}

/** Loaded only by pages with public queries; retain their cache across routes. */
export function PublicQueryProvider({ children }: { children: ReactNode }) {
  const [client] = useState(() => {
    // Never share a server cache between requests or prerendered pages.
    if (typeof window === "undefined") return createClient();
    return (browserClient ??= createClient());
  });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
