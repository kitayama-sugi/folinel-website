import { useQuery } from "@tanstack/react-query";
import { SITE_SLOTS } from "../../lib/slots";
import { fetchPricingCatalog } from "./api";

export function usePricingCatalog(
  endpoint: string | null = SITE_SLOTS.endpoints.pricing,
) {
  const query = useQuery({
    queryKey: ["slots", "pricing", endpoint],
    queryFn: ({ signal }) => fetchPricingCatalog(endpoint!, signal),
    enabled: typeof window !== "undefined" && Boolean(endpoint),
    retry: false,
    staleTime: 30_000,
    refetchInterval: 30_000,
    refetchIntervalInBackground: false,
  });
  return query;
}
