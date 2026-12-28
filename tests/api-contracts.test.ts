import { afterEach, expect, test } from "bun:test";
import { normalizeReleaseManifest } from "../src/features/download/normalize";
import { normalizePricingCatalog } from "../src/features/pricing/normalize";
import { normalizeSiteNotice } from "../src/features/notice/normalize";
import { isSiteNoticeActive } from "../src/features/notice/model";
import { fetchReleaseManifest } from "../src/features/download/api";
import { fetchPricingCatalog } from "../src/features/pricing/api";
import { fetchSiteNotice } from "../src/features/notice/api";

const originalFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = originalFetch;
});

test("public release contract preserves raw and enveloped artifact metadata", () => {
  const payload = {
    version: " 1.2.3 ",
    publishedAt: "2026-12-26T00:00:00Z",
    releaseNotesUrl: "/changelog",
    artifacts: {
      "linux-deb": {
        url: "/files/app.deb",
        size: " 32 MB ",
        fileName: "app.deb",
        sha256: "abc123",
      },
      "android-apk": { url: "javascript:alert(1)" },
      unknown: { url: "/ignore" },
    },
  };
  const result = normalizeReleaseManifest(payload);
  expect(normalizeReleaseManifest({ data: payload })).toEqual(result);
  expect(result).toEqual({
    version: "1.2.3",
    publishedAt: payload.publishedAt,
    releaseNotesUrl: "/changelog",
    artifacts: {
      "linux-deb": {
        url: "/files/app.deb",
        sizeLabel: "32 MB",
        fileName: "app.deb",
        sha256: "abc123",
      },
    },
  });
  expect(result.artifacts["linux-deb"]).not.toHaveProperty("size");
  expect(payload.artifacts["linux-deb"].size).toBe(" 32 MB ");
  expect(
    normalizeReleaseManifest({
      version: 123,
      artifacts: { "macos-arm64": null },
    }).version,
  ).toBeNull();
});

test("download size remains a display label, not a byte count or wire alias", () => {
  const result = normalizeReleaseManifest({
    artifacts: {
      "linux-deb": {
        url: "/files/app.deb",
        size: " 约 32 MiB ",
        sizeLabel: "not a wire field",
      },
      "android-apk": { url: "/files/app.apk", size: 33554432 },
    },
  });
  expect(result.artifacts["linux-deb"]?.sizeLabel).toBe("约 32 MiB");
  expect(result.artifacts["android-apk"]?.sizeLabel).toBeUndefined();
  expect(result.artifacts["android-apk"]).not.toHaveProperty("size");
});

test("pricing contract keeps all display fields while ignoring unused checkout URLs", () => {
  const payload = {
    free: { price: " $0 " },
    pro: {
      price: "$99",
      originalPrice: null,
      earlyBirdActive: false,
      checkoutUrl: "https://pay.example/pro",
    },
    packs: {
      small: {
        price: "$12",
        points: "100",
        unitPrice: "$0.12",
        featured: false,
        checkoutUrl: "/checkout/small",
      },
      medium: { checkoutUrl: "/checkout/medium" },
      large: { price: 42, featured: "yes" },
    },
  };
  const expected = {
    free: { price: "$0" },
    pro: { price: "$99", originalPrice: null, earlyBirdActive: false },
    packs: {
      small: {
        price: "$12",
        points: "100",
        unitPrice: "$0.12",
        featured: false,
      },
    },
  };
  expect(normalizePricingCatalog(payload)).toEqual(expected);
  expect(normalizePricingCatalog({ data: payload })).toEqual(expected);
  expect(
    normalizePricingCatalog({
      pro: { checkoutUrl: "/unused" },
      packs: { small: { checkoutUrl: "/unused" } },
    }),
  ).toEqual({});
});

test("notice envelope and active-window semantics remain distinct from other APIs", () => {
  const payload = {
    message: " Notice ",
    startsAt: "2026-01-01T00:00:00Z",
    endsAt: "2027-01-01T00:00:00Z",
    actionUrl: "/download",
    actionLabel: "Get app",
    tone: "promo",
    dismissible: false,
  };
  const notice = normalizeSiteNotice(payload);
  expect(normalizeSiteNotice({ data: payload })).toEqual(notice);
  expect(notice).toMatchObject({
    message: "Notice",
    tone: "promo",
    actionUrl: "/download",
    dismissible: false,
  });
  for (const data of [null, "bad", false, undefined])
    expect(
      normalizeSiteNotice({ data, message: "Do not fall back" }),
    ).toBeNull();
  expect(isSiteNoticeActive(notice, Date.parse(payload.startsAt))).toBe(true);
  expect(isSiteNoticeActive(notice, Date.parse(payload.endsAt))).toBe(false);
  expect(
    normalizeSiteNotice({ message: "Note", startsAt: "bad-date", endsAt: 123 }),
  ).toMatchObject({ startsAt: null, endsAt: null });
});

test("each feature request forwards cancellation and keeps anonymous GET transport", async () => {
  const controller = new AbortController();
  const calls: string[] = [];
  const signals: AbortSignal[] = [];
  globalThis.fetch = (async (
    input: string | URL | Request,
    init?: RequestInit,
  ) => {
    const endpoint = String(input);
    calls.push(endpoint);
    const signal = init?.signal;
    if (!signal) throw new Error("Missing request cancellation signal");
    expect(signal.aborted).toBe(false);
    signals.push(signal);
    expect(init?.method).toBe("GET");
    expect(init?.credentials).toBe("omit");
    expect(init?.redirect).toBe("error");
    expect(new Headers(init?.headers).get("Accept")).toBe("application/json");
    expect(new Headers(init?.headers).has("Authorization")).toBe(false);
    return Response.json({
      data: endpoint.endsWith("notice") ? { message: "Notice" } : {},
    });
  }) as typeof fetch;
  await fetchReleaseManifest("/api/v1/releases/latest", controller.signal);
  await fetchPricingCatalog("/api/v1/pricing", controller.signal);
  await fetchSiteNotice("/api/v1/site-notice", controller.signal);
  expect(calls).toEqual([
    "/api/v1/releases/latest",
    "/api/v1/pricing",
    "/api/v1/site-notice",
  ]);
  const reason = new Error("Cancelled by caller");
  controller.abort(reason);
  expect(signals).toHaveLength(3);
  for (const signal of signals) {
    expect(signal.aborted).toBe(true);
    expect(signal.reason).toBe(reason);
  }
});

test("public site-notice contract treats an empty server as a successful null", async () => {
  globalThis.fetch = (async (input, init) => {
    expect(String(input)).toBe("/api/v1/site-notice");
    expect(init?.credentials).toBe("omit");
    return Response.json(
      { data: null },
      { headers: { "Cache-Control": "no-store" } },
    );
  }) as typeof fetch;
  expect(await fetchSiteNotice("/api/v1/site-notice")).toBeNull();
});
