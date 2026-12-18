import { expect, test } from "bun:test";

const root = new URL("../", import.meta.url);

test("website titles, docs, scripts, and interface copy consistently use Lateron", async () => {
  for await (const file of new Bun.Glob(
    "{src/**/*.{ts,tsx,css},scripts/*.{ts,sh},README.md,package.json}",
  ).scan({
    cwd: root.pathname,
  })) {
    const source = await Bun.file(new URL(file, root)).text();
    expect(source).not.toMatch(/folinel/i);
  }
  for (const route of [
    "__root",
    "index",
    "login",
    "register",
    "forgot-password",
    "account",
    "pricing",
    "status",
    "terms",
    "privacy",
    "refund",
  ]) {
    const source = await Bun.file(
      new URL(`src/routes/${route}.tsx`, root),
    ).text();
    expect(source).toMatch(/Lateron|BrandLogo/);
  }
  const brandLogo = await Bun.file(
    new URL("src/components/BrandLogo.tsx", root),
  ).text();
  expect(brandLogo).toContain("/images/lateron-logo.png");
  expect(brandLogo).toContain("/images/lateron-logo-white.png");
  expect(brandLogo).toContain('alt="Lateron"');
  expect(
    await Bun.file(new URL("public/images/lateron-logo.png", root)).exists(),
  ).toBe(true);
  expect(
    await Bun.file(
      new URL("public/images/lateron-logo-white.png", root),
    ).exists(),
  ).toBe(true);

  for (const file of [
    "src/routes/index.tsx",
    "src/routes/pricing.tsx",
    "src/routes/account.tsx",
    "src/routes/status.tsx",
    "src/features/auth/AuthShell.tsx",
    "src/features/legal/LegalPage.tsx",
  ]) {
    const source = await Bun.file(new URL(file, root)).text();
    expect(source).toContain("BrandLogo");
    expect(source).toContain("ThemeToggle");
    expect(source).not.toContain("/images/lateron-mark.svg");
  }

  const metadata = await Bun.file(new URL("package.json", root)).json();
  expect(metadata.name).toBe("lateron-website");
  expect(await Bun.file(new URL("README.md", root)).text()).toStartWith(
    "# Lateron 官网",
  );
});
