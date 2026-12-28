import { PUBLIC_API_ENDPOINTS } from "./publicApiConfig";

export type FeatureShowcaseKey = "parse" | "read" | "organize" | "sync";

export interface ImagePairSlot {
  lightImage: string | null;
  darkImage: string | null;
}

/**
 * Static screenshot and public API configuration. Feature-owned models,
 * normalization, requests and query hooks live in `features/`.
 *
 * Screenshots are optional; custom paths replace the built-in CSS previews.
 * Public endpoints accept raw payloads or `{ data: payload }` envelopes.
 * An unset notice endpoint renders nothing and does not load its query runtime.
 */
export const SITE_SLOTS = {
  productPreview: {
    lightImage: "/images/preview-desktop-light.webp" as string | null,
    darkImage: "/images/preview-desktop-dark.webp" as string | null,
    mobileLightImage: null as string | null,
    mobileDarkImage: null as string | null,
  },
  featurePreviews: {
    parse: { lightImage: null, darkImage: null },
    read: { lightImage: null, darkImage: null },
    organize: { lightImage: null, darkImage: null },
    sync: { lightImage: null, darkImage: null },
  } as Record<FeatureShowcaseKey, ImagePairSlot>,
  endpoints: {
    ...PUBLIC_API_ENDPOINTS,
    notice: PUBLIC_API_ENDPOINTS.notice as string | null,
  },
};
