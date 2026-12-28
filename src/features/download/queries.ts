import { useQuery } from "@tanstack/react-query";
import { SITE_SLOTS } from "../../lib/slots";
import { fetchReleaseManifest } from "./api";

export function useReleaseManifest(
  endpoint: string | null = SITE_SLOTS.endpoints.releases,
) {
  const query = useQuery({
    queryKey: ["slots", "releases", endpoint],
    queryFn: ({ signal }) => fetchReleaseManifest(endpoint!, signal),
    enabled: typeof window !== "undefined" && Boolean(endpoint),
    retry: false,
    staleTime: 60_000,
    refetchInterval: 60_000,
    refetchIntervalInBackground: false,
  });
  return { ...query, configured: Boolean(endpoint) };
}
