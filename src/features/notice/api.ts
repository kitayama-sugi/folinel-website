import { apiRequest } from "../../lib/api";
import type { SiteNotice } from "./model";
import { normalizeSiteNotice } from "./normalize";

export async function fetchSiteNotice(
  endpoint: string,
  signal?: AbortSignal,
): Promise<SiteNotice | null> {
  const { body } = await apiRequest<unknown>(endpoint, { signal });
  return normalizeSiteNotice(body);
}
