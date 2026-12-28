import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const runtimeErrors = new WeakMap<Page, string[]>();
const manifest = {
  data: {
    version: "v1.2.3",
    publishedAt: "2026-12-26T00:00:00Z",
    releaseNotesUrl: "https://lateron.app/changelog",
    artifacts: {
      "macos-arm64": {
        url: "https://cdn.example/Lateron.dmg",
        fileName: "Lateron.dmg",
        size: "42 MB",
        sha256: "a".repeat(64),
      },
      "ios-app-store": {
        url: "https://apps.apple.com/app/lateron",
        fileName: "ignored.bin",
      },
    },
  },
};
test.beforeEach(async ({ page }) => {
  const errors: string[] = [];
  runtimeErrors.set(page, errors);
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (/hydration|hydrating|Minified React error/i.test(message.text()))
      errors.push(message.text());
  });
  await page.route("**/api/v1/**", (route) =>
    route.fulfill({ json: { data: {} } }),
  );
});
test.afterEach(async ({ page }) => {
  expect(runtimeErrors.get(page)).toEqual([]);
});

for (const locale of ["en", "zh"]) {
  test(`download loading, partial release, metadata and store semantics: ${locale}`, async ({
    page,
  }) => {
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    await page.route("**/api/v1/releases/latest", async (route) => {
      await gate;
      await route.fulfill({ json: manifest });
    });
    await page.goto(`/${locale}/download`, { waitUntil: "domcontentloaded" });
    await expect(page.locator(".download-status")).toHaveAttribute(
      "data-state",
      "loading",
    );
    await expect(page.locator(".download-actions button:disabled")).toHaveCount(
      9,
    );
    release();
    await expect(page.locator(".download-status")).toHaveAttribute(
      "data-state",
      "ready",
    );
    await expect(page.locator(".download-actions a")).toHaveCount(2);
    await expect(page.locator(".download-actions button:disabled")).toHaveCount(
      7,
    );
    await expect(page.locator(".download-release-pill")).toContainText(
      "v1.2.3",
    );
    await expect(page.locator(".download-release-pill")).not.toContainText(
      "vv1.2.3",
    );
    await expect(page.locator(".download-published time")).toHaveAttribute(
      "datetime",
      "2026-12-26T00:00:00Z",
    );
    await expect(
      page.locator('a[href="https://apps.apple.com/app/lateron"]'),
    ).not.toHaveAttribute("download");
    await page.locator(".download-checksum summary").click();
    await expect(page.locator(".download-checksum code")).toHaveText(
      "a".repeat(64),
    );
    // Exercise copying without navigating or depending on clipboard permission.
    await page.evaluate(() => {
      Object.defineProperty(navigator, "clipboard", {
        value: { writeText: async () => {} },
        configurable: true,
      });
    });
    await page.locator(".download-checksum button").click();
    await expect(
      page.locator(".download-checksum").getByRole("status"),
    ).toHaveText(locale === "en" ? "Copied" : "已复制");
  });

  test(`download failure retry, stale cache and subsequent recovery: ${locale}`, async ({
    page,
  }) => {
    let count = 0;
    await page.route("**/api/v1/releases/latest", (route) => {
      count++;
      return count === 1 || count === 3
        ? route.fulfill({ status: 502, json: {} })
        : route.fulfill({ json: manifest });
    });
    await page.goto(`/${locale}/download`, { waitUntil: "networkidle" });
    await expect(page.locator(".download-status")).toHaveAttribute(
      "data-state",
      "error",
    );
    expect(count).toBe(1);
    await page.locator(".download-status button").click();
    await expect(page.locator(".download-status")).toHaveAttribute(
      "data-state",
      "ready",
    );
    await page.locator(".download-status button").click();
    await expect(page.locator(".download-status")).toHaveAttribute(
      "data-state",
      "stale",
    );
    await expect(page.locator(".download-actions a")).toHaveCount(2);
    await expect(page.locator(".download-release-pill")).toContainText("1.2.3");
    await page.locator(".download-status button").click();
    await expect(page.locator(".download-status")).toHaveAttribute(
      "data-state",
      "ready",
    );
    expect(count).toBe(4);
  });

  test(`empty releases and unpublished commercial information remain explicit: ${locale}`, async ({
    page,
  }) => {
    await page.goto(`/${locale}/download`, { waitUntil: "networkidle" });
    await expect(page.locator(".download-status")).toHaveAttribute(
      "data-state",
      "empty",
    );
    await expect(page.locator(".download-actions button:disabled")).toHaveCount(
      9,
    );
    let requests = 0;
    await page.route("**/api/v1/pricing", (route) => {
      requests++;
      return route.fulfill({
        json: {
          data: {
            pro: { price: "¥99", originalPrice: "¥68", earlyBirdActive: true },
            packs: {
              medium: { price: "¥12", points: "100", unitPrice: "¥0.06" },
            },
          },
        },
      });
    });
    await page.goto(`/${locale}/pricing`, { waitUntil: "networkidle" });
    expect(requests).toBe(0);
    await expect(page.locator(".pricing-pending")).toBeVisible();
    await expect(page.locator("main")).not.toContainText(
      /¥\d|800|30\s*(点|credits)/,
    );
    await expect(page.locator('main a[href*="checkout"]')).toHaveCount(0);
    await expect(page.locator(".compare-table th[scope='row']")).toHaveCount(3);
    for (const path of ["terms", "privacy", "refund"]) {
      await page.goto(`/${locale}/${path}`, { waitUntil: "networkidle" });
      await expect(page.locator(".legal-notice")).toBeVisible();
      await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
        "content",
        /noindex/,
      );
      await expect(page.locator(".legal-meta")).not.toContainText("2026");
    }
  });

  test(`clipboard rejection is announced and the full email stays selectable: ${locale}`, async ({
    page,
  }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, "clipboard", {
        value: {
          writeText: async () => {
            throw new Error("Permission denied");
          },
        },
      });
    });
    for (const width of [320, 821]) {
      await page.setViewportSize({ width, height: 820 });
      await page.goto(`/${locale}/support`, { waitUntil: "networkidle" });
      await page.locator(".support-copy-btn").click();
      await expect(page.locator(".copy-feedback")).toBeVisible();
      await expect(page.locator(".copy-feedback")).toHaveAttribute(
        "aria-live",
        "polite",
      );
      const text = page.locator(".support-email-code");
      await expect(text).toHaveText("support@whispera.ink");
      await expect(text).toHaveCSS("user-select", "text");
      expect(
        await text.evaluate((node) => node.scrollWidth <= node.clientWidth + 1),
      ).toBe(true);
    }
  });
}

test("visible download pages refresh releases on a one-minute interval", async ({
  page,
}) => {
  let count = 0;
  await page.route("**/api/v1/releases/latest", (route) => {
    count++;
    return route.fulfill({ json: manifest });
  });
  await page.clock.install();
  await page.goto("/en/download", { waitUntil: "networkidle" });
  await expect(page.locator(".download-status")).toHaveAttribute(
    "data-state",
    "ready",
  );
  expect(count).toBe(1);
  await page.clock.fastForward(60_001);
  await expect.poll(() => count).toBe(2);
});

for (const locale of ["en", "zh"]) {
  for (const theme of ["light", "dark"] as const) {
    test(`automated accessibility checks for public pages: ${locale}/${theme}`, async ({
      page,
    }) => {
      test.setTimeout(90_000);
      await page.emulateMedia({ colorScheme: theme });
      await page.setViewportSize({
        width: theme === "dark" ? 390 : 1280,
        height: 820,
      });
      for (const path of [
        "",
        "/download",
        "/pricing",
        "/support",
        "/terms",
        "/privacy",
        "/refund",
      ]) {
        await page.goto(`/${locale}${path}`, { waitUntil: "networkidle" });
        const result = await new AxeBuilder({ page })
          .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
          .analyze();
        expect(
          result.violations.map((violation) => ({
            id: violation.id,
            nodes: violation.nodes.map((node) => ({
              target: node.target,
              summary: node.failureSummary,
            })),
          })),
          `${locale}${path} ${theme}`,
        ).toEqual([]);
      }
    });
  }
}

test("published notice is rendered, safely linked and dismissal survives reload", async ({
  page,
}) => {
  let id = "notice-release-1";
  await page.route("**/api/v1/site-notice", (route) =>
    route.fulfill({
      json: {
        data: {
          id,
          message: "Published maintenance notice",
          tone: "info",
          dismissible: true,
          actionLabel: "Support",
          actionUrl: "https://help.example.test/notice",
        },
      },
    }),
  );
  await page.goto("/en", { waitUntil: "networkidle" });
  await expect(page.locator(".site-notice-message")).toHaveText(
    "Published maintenance notice",
  );
  await expect(page.locator(".site-notice-link")).toHaveAttribute(
    "rel",
    "noopener noreferrer",
  );
  await page.locator(".site-notice-close").click();
  await expect(page.locator(".site-notice-bar")).toHaveCount(0);
  await page.reload({ waitUntil: "networkidle" });
  await expect(page.locator(".site-notice-bar")).toHaveCount(0);
  id = "notice-release-2";
  await page.reload({ waitUntil: "networkidle" });
  await expect(page.locator(".site-notice-bar")).toBeVisible();
});
