import { afterEach, describe, expect, test } from "bun:test";
import {
  DEFAULT_RELEASE_MANIFEST,
  fetchPricingCatalog,
  fetchReleaseManifest,
  isExternalActionUrl,
  normalizePricingCatalog,
  normalizeReleaseManifest,
  sanitizeActionUrl,
} from "../src/lib/slots";

const originalFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = originalFetch;
});

describe("content & API slots", () => {
  test("sanitizes action URLs and blocks unsafe protocols", () => {
    expect(sanitizeActionUrl("https://cdn.lateron.app/Lateron.dmg")).toBe(
      "https://cdn.lateron.app/Lateron.dmg",
    );
    expect(sanitizeActionUrl("/downloads/lateron.deb")).toBe(
      "/downloads/lateron.deb",
    );
    expect(sanitizeActionUrl("javascript:alert(1)")).toBeNull();
    expect(sanitizeActionUrl("//evil.example/a.dmg")).toBeNull();
    expect(sanitizeActionUrl("   ")).toBeNull();

    expect(isExternalActionUrl("https://cdn.lateron.app/app.dmg")).toBe(true);
    expect(isExternalActionUrl("/downloads/app.dmg")).toBe(false);
  });

  test("normalizes release manifest payloads with and without data envelope", () => {
    expect(normalizeReleaseManifest(null)).toEqual(DEFAULT_RELEASE_MANIFEST);

    const normalized = normalizeReleaseManifest({
      data: {
        version: "1.2.0",
        releaseNotesUrl: "https://lateron.app/changelog",
        artifacts: {
          "macos-arm64": {
            url: "https://cdn.lateron.app/Lateron-1.2.0-arm64.dmg",
            fileName: "Lateron-1.2.0-arm64.dmg",
            size: "42 MB",
          },
          "windows-x64": {
            url: "javascript:void(0)",
          },
          "unknown-platform": {
            url: "https://cdn.lateron.app/ignore.bin",
          },
        },
      },
    });

    expect(normalized).toEqual({
      version: "1.2.0",
      publishedAt: null,
      releaseNotesUrl: "https://lateron.app/changelog",
      artifacts: {
        "macos-arm64": {
          url: "https://cdn.lateron.app/Lateron-1.2.0-arm64.dmg",
          fileName: "Lateron-1.2.0-arm64.dmg",
          size: "42 MB",
          sha256: undefined,
        },
      },
    });
  });

  test("normalizes pricing catalog overrides and discards malformed values", () => {
    const normalized = normalizePricingCatalog({
      data: {
        free: { price: "$0" },
        pro: {
          price: "¥68",
          originalPrice: null,
          earlyBirdActive: false,
          checkoutUrl: "https://pay.lateron.app/pro",
        },
        packs: {
          medium: {
            price: "¥20",
            points: "500 点",
            checkoutUrl: "/checkout/medium",
            featured: true,
          },
          small: {
            checkoutUrl: "javascript:alert(1)",
          },
        },
      },
    });

    expect(normalized).toEqual({
      free: { price: "$0" },
      pro: {
        price: "¥68",
        originalPrice: null,
        earlyBirdActive: false,
        checkoutUrl: "https://pay.lateron.app/pro",
      },
      packs: {
        medium: {
          price: "¥20",
          points: "500 点",
          checkoutUrl: "/checkout/medium",
          featured: true,
        },
      },
    });
  });

  test("fetch helpers pull same-origin slot endpoints and normalize responses", async () => {
    globalThis.fetch = (async (input: string | URL | Request) => {
      const path = String(input);
      if (path === "/api/v1/releases/latest") {
        return Response.json({
          data: {
            version: "0.9.1",
            artifacts: {
              "ios-app-store": { url: "https://apps.apple.com/app/lateron" },
            },
          },
        });
      }
      return Response.json({
        data: {
          pro: { price: "¥48", checkoutUrl: "/checkout/pro" },
        },
      });
    }) as typeof fetch;

    const release = await fetchReleaseManifest("/api/v1/releases/latest");
    expect(release.version).toBe("0.9.1");
    expect(release.artifacts["ios-app-store"]?.url).toBe(
      "https://apps.apple.com/app/lateron",
    );

    const pricing = await fetchPricingCatalog("/api/v1/pricing");
    expect(pricing.pro?.checkoutUrl).toBe("/checkout/pro");
  });
});
