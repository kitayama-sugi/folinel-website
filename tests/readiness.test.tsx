import { expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { DownloadActionButton } from "../src/features/download/PlatformCard";
import {
  getReleaseState,
  formatReleaseVersion,
  formatReleaseDate,
  validChecksum,
  detectPlatform,
} from "../src/features/download/presentation";
import { DEFAULT_RELEASE_MANIFEST } from "../src/features/download/model";
import { sanitizeActionUrl } from "../src/lib/actionUrls";
import { normalizeSiteNotice } from "../src/features/notice/normalize";
import { nextNoticeBoundaryDelay } from "../src/features/notice/timing";
import { isSiteNoticeActive } from "../src/features/notice/model";
import { publicationIssues, validReviewDate } from "../scripts/check-release";

const idle = {
  configured: true,
  isPending: false,
  isError: false,
  isFetching: false,
};
test("download states distinguish loading, empty, failure and stale data", () => {
  expect(getReleaseState({ ...idle, configured: false })).toBe("unconfigured");
  expect(getReleaseState({ ...idle, isPending: true })).toBe("loading");
  expect(getReleaseState({ ...idle, isError: true })).toBe("error");
  expect(
    getReleaseState({ ...idle, isError: true, data: DEFAULT_RELEASE_MANIFEST }),
  ).toBe("stale");
  expect(
    getReleaseState({
      ...idle,
      isFetching: true,
      data: DEFAULT_RELEASE_MANIFEST,
    }),
  ).toBe("refreshing");
  expect(getReleaseState({ ...idle, data: DEFAULT_RELEASE_MANIFEST })).toBe(
    "empty",
  );
  expect(
    getReleaseState({
      ...idle,
      data: { version: "1", artifacts: { "linux-deb": { url: "/a.deb" } } },
    }),
  ).toBe("ready");
});

test("release metadata avoids duplicate v, invalid dates and unverified checksums", () => {
  for (const value of ["1.2.3", "v1.2.3", " V1.2.3 ", "vv1.2.3"])
    expect(formatReleaseVersion(value)).toBe("1.2.3");
  expect(formatReleaseDate("bad", "en")).toBeNull();
  expect(formatReleaseDate("2026-12-26T23:00:00Z", "en")).toBe("Dec 26, 2026");
  expect(validChecksum("ab12")).toBeNull();
  expect(validChecksum("A".repeat(64))).toBe("a".repeat(64));
});

test("download unavailable buttons are disabled and store links are not file downloads", () => {
  const action = {
    key: "ios-app-store",
    label: "App Store",
    primary: true,
  } as const;
  expect(
    renderToStaticMarkup(
      <DownloadActionButton action={action} state="error" />,
    ),
  ).toContain('disabled=""');
  const html = renderToStaticMarkup(
    <DownloadActionButton
      action={action}
      artifact={{
        url: "https://apps.apple.com/app/test",
        fileName: "wrong.bin",
        sha256: "a".repeat(64),
      }}
    />,
  );
  expect(html).not.toContain('download="');
  expect(html).not.toContain("download-checksum");
  expect(html).toContain('rel="noopener noreferrer"');
});

test("OS recommendation remains advisory and never guesses CPU architecture", () => {
  expect(detectPlatform("Mozilla Macintosh", 5)).toBe("ios");
  expect(detectPlatform("Linux Android")).toBe("android");
  expect(detectPlatform("Windows NT 10.0")).toBe("windows");
  expect(detectPlatform("Macintosh", 0)).toBe("macos");
  expect(detectPlatform("Linux x86_64")).toBe("linux");
  expect(detectPlatform("Unknown")).toBeNull();
});

test("public links require HTTPS or safe local paths, local HTTP is explicit", () => {
  for (const value of [
    "http://cdn.example/a",
    "https://user:pass@host/a",
    "https:example.com",
    "//evil.example",
    "/%2fevil.example",
    "/%5cevil",
    "javascript:alert(1)",
    "/%0aevil",
    "data:text/html,a",
  ])
    expect(sanitizeActionUrl(value)).toBeNull();
  expect(sanitizeActionUrl("/files/app.deb?signature=abc#notes")).toBe(
    "/files/app.deb?signature=abc#notes",
  );
  expect(sanitizeActionUrl("https://cdn.example/a")).toBe(
    "https://cdn.example/a",
  );
  expect(
    sanitizeActionUrl("http://localhost:3000/a", { allowLocalHttp: true }),
  ).toBe("http://localhost:3000/a");
  expect(
    sanitizeActionUrl("http://other.example/a", { allowLocalHttp: true }),
  ).toBeNull();
});

test("notice scheduling handles future start and exact expiry without polling render", () => {
  const now = Date.parse("2026-01-01T00:00:00Z");
  const notice = normalizeSiteNotice({
    message: "Note",
    startsAt: new Date(now + 1000).toISOString(),
    endsAt: new Date(now + 3000).toISOString(),
  });
  expect(nextNoticeBoundaryDelay(notice, now)).toBe(1000);
  expect(isSiteNoticeActive(notice, now)).toBe(false);
  expect(isSiteNoticeActive(notice, now + 1000)).toBe(true);
  expect(nextNoticeBoundaryDelay(notice, now + 1000)).toBe(2000);
  expect(isSiteNoticeActive(notice, now + 3000)).toBe(false);
  expect(nextNoticeBoundaryDelay(notice, now + 3000)).toBeNull();
  expect(nextNoticeBoundaryDelay(null, now)).toBeNull();
});

test("publication gate rejects legal drafts/placeholders and unconfirmed offers", () => {
  const legal = Object.fromEntries(
    ["terms", "privacy", "refund", "aup"].map((page) => [
      page,
      { status: "approved", revisedAt: "2025-01-01" },
    ]),
  );
  const input = {
    legal,
    commercial: { status: "unconfirmed", reviewedAt: null },
    catalogs: { en: { terms_entity: "Verified entity" } },
    pricingHtml: {
      en: '<main><div class="pricing-pending">Pending</div></main>',
    },
  };
  expect(publicationIssues(input)).toEqual([]);
  expect(
    publicationIssues({
      ...input,
      legal: { ...legal, terms: { status: "draft", revisedAt: null } },
    }),
  ).toHaveLength(2);
  expect(
    publicationIssues({
      ...input,
      catalogs: { en: { terms_entity: "[TBD: Entity]" } },
    }).join(),
  ).toContain("placeholder");
  expect(
    publicationIssues({
      ...input,
      pricingHtml: {
        en: input.pricingHtml.en.replace(
          "Pending",
          '$48 <a href="/en/checkout">Buy</a>',
        ),
      },
    }).join(),
  ).toContain("unconfirmed");
  expect(validReviewDate("2025-02-31")).toBe(false);
  expect(validReviewDate("2099-01-01")).toBe(false);
});

test("home download actions do not promise an unconfirmed free commercial offer", async () => {
  for (const locale of ["zh", "en"]) {
    const catalog = await Bun.file(
      new URL(`../messages/${locale}.json`, import.meta.url),
    ).json();
    expect(catalog.home_hero_cta).not.toMatch(/免费|\bfree\b/i);
  }
});
