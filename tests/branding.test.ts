import { expect, test } from "bun:test";

const root = new URL("../", import.meta.url);

test("website titles, docs, scripts, messages, and interface copy consistently use Lateron", async () => {
  for await (const file of new Bun.Glob(
    "{src/**/*.{ts,tsx,css},messages/*.json,scripts/*.{ts,sh},README.md,package.json}",
  ).scan({
    cwd: root.pathname,
  })) {
    const source = await Bun.file(new URL(file, root)).text();
    expect(source).not.toMatch(/folinel/i);
  }

  for (const locale of ["zh", "en"]) {
    const messages = (await Bun.file(
      new URL(`messages/${locale}.json`, root),
    ).json()) as Record<string, string>;
    for (const key of [
      "site_title_default",
      "download_meta_title",
      "pricing_meta_title",
      "support_meta_title",
      "terms_meta_title",
      "privacy_meta_title",
      "refund_meta_title",
    ]) {
      expect(messages[key]).toContain("Lateron");
    }
  }

  const brandLogo = await Bun.file(
    new URL("src/components/BrandLogo.tsx", root),
  ).text();
  expect(brandLogo).toContain("/images/lateron-logo.webp");
  expect(brandLogo).toContain("/images/lateron-logo-white.webp");
  expect(brandLogo).toContain('alt="Lateron"');
  expect(
    await Bun.file(new URL("public/images/lateron-logo.webp", root)).exists(),
  ).toBe(true);
  expect(
    await Bun.file(
      new URL("public/images/lateron-logo-white.webp", root),
    ).exists(),
  ).toBe(true);
  const header = await Bun.file(
    new URL("src/components/layout/SiteHeader.tsx", root),
  ).text();
  for (const component of ["BrandLogo", "ThemeToggle", "LanguageSwitcher"])
    expect(header).toContain(component);
  const layout = await Bun.file(
    new URL("src/components/layout/SiteLayout.tsx", root),
  ).text();
  expect(layout).toContain("SiteHeader");
  expect(layout).toContain("SiteFooter");

  for (const file of [
    "src/routes/index.tsx",
    "src/routes/download.tsx",
    "src/routes/pricing.tsx",
    "src/routes/support.tsx",
    "src/components/NotFoundPage.tsx",
    "src/features/legal/LegalPage.tsx",
  ]) {
    const source = await Bun.file(new URL(file, root)).text();
    expect(source).toContain("SiteLayout");
    expect(source).not.toContain("/images/lateron-mark.svg");
  }

  const metadata = await Bun.file(new URL("package.json", root)).json();
  expect(metadata.name).toBe("lateron-website");
  expect(await Bun.file(new URL("README.md", root)).text()).toStartWith(
    "# Lateron 官网",
  );
});
