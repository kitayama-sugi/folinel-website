import { expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { FaqList } from "../src/components/ui/FaqList";
import { SectionHeading } from "../src/components/ui/SectionHeading";
import { PlatformSection } from "../src/features/download/PlatformSection";
import { getDownloadPlatforms } from "../src/features/download/platforms";
import { DEFAULT_RELEASE_MANIFEST } from "../src/features/download/model";
import { ComparisonTable } from "../src/features/pricing/ComparisonTable";
import { FeatureShowcase } from "../src/features/home/FeatureShowcase";
import { FeatureVisualFallback } from "../src/features/home/FeatureVisualFallback";

const occurrences = (html: string, pattern: RegExp) =>
  [...html.matchAll(pattern)].length;

test("shared FAQ keeps native details, summaries and answer markup", () => {
  const html = renderToStaticMarkup(
    <FaqList
      items={[
        { key: "one", question: "Question one", answer: "Answer one" },
        { key: "two", question: "Question two", answer: "Answer two" },
      ]}
    />,
  );
  expect(occurrences(html, /<details /g)).toBe(2);
  expect(occurrences(html, /<summary /g)).toBe(2);
  expect(html).toContain('class="faq-answer">Answer two');
  expect(html).not.toContain("<button");
  expect(
    renderToStaticMarkup(
      <SectionHeading title="Title" description="Description" />,
    ),
  ).toBe(
    '<header class="section-heading"><h2>Title</h2><p>Description</p></header>',
  );
});

test("desktop and mobile use the same platform renderer without losing targets", () => {
  const platforms = getDownloadPlatforms();
  const desktop = renderToStaticMarkup(
    <PlatformSection
      title="Desktop"
      description="Apps"
      platforms={platforms.desktop}
      columns={3}
      manifest={{
        ...DEFAULT_RELEASE_MANIFEST,
        artifacts: {
          "macos-arm64": {
            url: "https://cdn.example/app.dmg",
            fileName: "app.dmg",
            sizeLabel: "42 MB",
          },
        },
      }}
    />,
  );
  const mobile = renderToStaticMarkup(
    <PlatformSection
      title="Mobile"
      description="Apps"
      platforms={platforms.mobile}
      columns={2}
      manifest={DEFAULT_RELEASE_MANIFEST}
      className="download-section download-section-mobile"
    />,
  );
  expect(occurrences(desktop, /<article /g)).toBe(3);
  expect(occurrences(mobile, /<article /g)).toBe(2);
  expect(desktop).toContain('class="download-grid download-grid-3"');
  expect(mobile).toContain('class="download-grid download-grid-2"');
  expect(desktop).toContain(
    'download="app.dmg" target="_blank" rel="noopener noreferrer"',
  );
  expect(desktop).toContain('class="download-btn-meta">42 MB');
  expect(
    platforms.desktop
      .concat(platforms.mobile)
      .flatMap((platform) => platform.actions.map((action) => action.key)),
  ).toEqual([
    "macos-arm64",
    "macos-x64",
    "windows-x64",
    "windows-arm64",
    "linux-appimage",
    "linux-deb",
    "ios-app-store",
    "android-apk",
    "android-google-play",
  ]);
});

test("unconfirmed commercial plans expose no pricing runtime or checkout promises", async () => {
  const route = await Bun.file(
    new URL("../src/routes/pricing.tsx", import.meta.url),
  ).text();
  expect(route).not.toContain("usePricingCatalog");
  expect(route).not.toContain("PublicQueryProvider");
  const plans = await Bun.file(
    new URL("../src/features/pricing/PricingPlans.tsx", import.meta.url),
  ).text();
  expect(plans).toContain("pricing_pending_description");
  expect(plans).not.toMatch(/checkout|¥|\$\d/);
  const table = renderToStaticMarkup(<ComparisonTable />);
  expect(occurrences(table, /scope="row"/g)).toBe(3);
  expect(table).toContain("<caption>");
  expect(table).not.toMatch(/Free|Pro|800|30 \/ month/);
});

test("homepage showcase retains four tabs and each original fallback scene", () => {
  const html = renderToStaticMarkup(<FeatureShowcase />);
  expect(occurrences(html, /role="tab"/g)).toBe(4);
  expect(html).toContain('id="feature-panel"');
  expect(occurrences(html, /aria-controls="feature-panel"/g)).toBe(4);
  expect(html).toContain('aria-labelledby="feature-tab-parse"');
  for (const kind of ["parse", "read", "organize", "sync"] as const) {
    expect(
      renderToStaticMarkup(<FeatureVisualFallback kind={kind} />),
    ).toContain(`fstage-scene fstage-${kind}`);
  }
});

test("all page shells use the shared layout and static configuration has no data runtime", async () => {
  for (const path of [
    "routes/index.tsx",
    "routes/download.tsx",
    "routes/pricing.tsx",
    "routes/support.tsx",
    "features/legal/LegalPage.tsx",
    "components/NotFoundPage.tsx",
  ]) {
    const source = await Bun.file(
      new URL(`../src/${path}`, import.meta.url),
    ).text();
    expect(source).toContain("<SiteLayout");
    expect(source).not.toContain('<header className="nav-bar"');
    expect(source).not.toContain('<footer className="footer-bar"');
  }
  const config = await Bun.file(
    new URL("../src/lib/slots.ts", import.meta.url),
  ).text();
  expect(config).not.toMatch(/from ["'](?:react|@tanstack\/)/);
  const publicConfig = await Bun.file(
    new URL("../src/lib/publicApiConfig.ts", import.meta.url),
  ).text();
  expect(publicConfig).not.toContain("import ");
  expect(publicConfig).not.toContain("apiRequest");
  expect(config).not.toContain("normalizeReleaseManifest");
  expect(config).not.toContain("apiRequest");
});
