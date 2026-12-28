import { apiRequest } from "../../lib/api";
import type { ReleaseManifest } from "./model";
import { normalizeReleaseManifest } from "./normalize";

export async function fetchReleaseManifest(
  endpoint: string,
  signal?: AbortSignal,
): Promise<ReleaseManifest> {
  const { body } = await apiRequest<unknown>(endpoint, { signal });
  return normalizeReleaseManifest(body);
}
