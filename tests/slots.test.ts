import { afterEach, describe, expect, test } from "bun:test";
import { SITE_SLOTS } from "../src/lib/slots";
import { DEFAULT_RELEASE_MANIFEST } from "../src/features/download/model";
import { normalizeReleaseManifest } from "../src/features/download/normalize";
import { fetchReleaseManifest } from "../src/features/download/api";
import { normalizePricingCatalog } from "../src/features/pricing/normalize";
import { fetchPricingCatalog } from "../src/features/pricing/api";
import { isSiteNoticeActive } from "../src/features/notice/model";
import { normalizeSiteNotice } from "../src/features/notice/normalize";
import { fetchSiteNotice } from "../src/features/notice/api";
import { isExternalActionUrl, sanitizeActionUrl } from "../src/lib/actionUrls";
import { PLATFORM_ICONS } from "../src/components/platformIcons";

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
    expect(sanitizeActionUrl("/\\evil.example/a.dmg")).toBeNull();
    expect(sanitizeActionUrl("/\n/evil.example/a.dmg")).toBeNull();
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
          sizeLabel: "42 MB",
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
      },
      packs: {
        medium: {
          price: "¥20",
          points: "500 点",
          featured: true,
        },
      },
    });
  });

  test("fetch helpers pull same-origin slot endpoints and normalize responses", async () => {
    const requests: string[] = [];
    globalThis.fetch = (async (
      input: string | URL | Request,
      init?: RequestInit,
    ) => {
      const path = String(input);
      requests.push(path);
      expect(init?.method).toBe("GET");
      expect(init?.credentials).toBe("omit");
      expect(new Headers(init?.headers).has("authorization")).toBe(false);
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

    const release = await fetchReleaseManifest(SITE_SLOTS.endpoints.releases);
    expect(release.version).toBe("0.9.1");
    expect(release.artifacts["ios-app-store"]?.url).toBe(
      "https://apps.apple.com/app/lateron",
    );

    const pricing = await fetchPricingCatalog(SITE_SLOTS.endpoints.pricing);
    expect(pricing.pro?.price).toBe("¥48");
    expect(pricing.pro).not.toHaveProperty("checkoutUrl");
    expect(requests).toEqual(["/api/v1/releases/latest", "/api/v1/pricing"]);
  });

  test("normalizes site notice payloads, validates time window, and blocks unsafe URLs", async () => {
    expect(SITE_SLOTS.endpoints.notice).toBe("/api/v1/site-notice");
    expect(normalizeSiteNotice(null)).toBeNull();
    expect(normalizeSiteNotice({ data: null })).toBeNull();
    expect(
      normalizeSiteNotice({ enabled: false, message: "Hidden" }),
    ).toBeNull();
    expect(normalizeSiteNotice({ data: { message: "   " } })).toBeNull();

    const active = normalizeSiteNotice({
      data: {
        id: "launch-2026",
        badge: "公告",
        message: "早鸟优惠进行中",
        actionLabel: "查看方案",
        actionUrl: "/pricing",
        tone: "promo",
        dismissible: true,
        startsAt: "2026-01-01T00:00:00Z",
        endsAt: "2026-12-31T23:59:59Z",
      },
    });
    expect(active).toEqual({
      id: "launch-2026",
      badge: "公告",
      message: "早鸟优惠进行中",
      actionLabel: "查看方案",
      actionUrl: "/pricing",
      tone: "promo",
      dismissible: true,
      startsAt: "2026-01-01T00:00:00Z",
      endsAt: "2026-12-31T23:59:59Z",
    });

    expect(isSiteNoticeActive(active, Date.parse("2026-06-01T00:00:00Z"))).toBe(
      true,
    );
    expect(isSiteNoticeActive(active, Date.parse("2025-12-31T00:00:00Z"))).toBe(
      false,
    );
    expect(isSiteNoticeActive(active, Date.parse("2027-01-01T00:00:00Z"))).toBe(
      false,
    );

    const unsafeLink = normalizeSiteNotice({
      message: "维护提醒",
      tone: "unknown-tone",
      actionLabel: "点击",
      actionUrl: "javascript:alert(1)",
    });
    expect(unsafeLink).toEqual({
      id: "维护提醒",
      badge: undefined,
      message: "维护提醒",
      actionLabel: undefined,
      actionUrl: null,
      tone: "info",
      dismissible: true,
      startsAt: null,
      endsAt: null,
    });

    globalThis.fetch = (async (
      input: string | URL | Request,
      init?: RequestInit,
    ) => {
      expect(String(input)).toBe("/api/v1/site-notice");
      expect(init?.method).toBe("GET");
      expect(init?.credentials).toBe("omit");
      expect(new Headers(init?.headers).has("authorization")).toBe(false);
      return Response.json({
        data: {
          id: "n-1",
          message: "v1.0 已发布",
          tone: "warning",
          dismissible: false,
        },
      });
    }) as typeof fetch;

    const fetched = await fetchSiteNotice(SITE_SLOTS.endpoints.notice!);
    expect(fetched).toEqual({
      id: "n-1",
      badge: undefined,
      message: "v1.0 已发布",
      actionLabel: undefined,
      actionUrl: null,
      tone: "warning",
      dismissible: false,
      startsAt: null,
      endsAt: null,
    });
  });

  test("exposes desktop/mobile and per-feature screenshot slots plus official SVG platform icons", () => {
    expect(SITE_SLOTS.productPreview).toEqual({
      lightImage: "/images/preview-desktop-light.webp",
      darkImage: "/images/preview-desktop-dark.webp",
      mobileLightImage: null,
      mobileDarkImage: null,
    });
    expect(Object.keys(SITE_SLOTS.featurePreviews).sort()).toEqual([
      "organize",
      "parse",
      "read",
      "sync",
    ]);
    for (const [id, icon] of Object.entries(PLATFORM_ICONS)) {
      expect(icon.paths.length, `icon ${id}`).toBeGreaterThan(0);
      for (const path of icon.paths) {
        expect(path.d.length, `icon ${id} path`).toBeGreaterThan(20);
        expect(path.fill.length, `icon ${id} fill`).toBeGreaterThan(0);
      }
    }
  });
});
