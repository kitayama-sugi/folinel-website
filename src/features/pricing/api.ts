import { apiRequest } from "../../lib/api";
import type { PricingCatalogOverride } from "./model";
import { normalizePricingCatalog } from "./normalize";

export async function fetchPricingCatalog(
  endpoint: string,
  signal?: AbortSignal,
): Promise<PricingCatalogOverride> {
  const { body } = await apiRequest<unknown>(endpoint, { signal });
  return normalizePricingCatalog(body);
}
