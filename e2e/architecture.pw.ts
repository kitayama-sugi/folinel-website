import { test, expect, type Page } from "@playwright/test";
import { resolveAppOrigin } from "../src/lib/siteConfig";

const appOrigin = resolveAppOrigin(process.env.WEBSITE_APP_ORIGIN);

const errors = new WeakMap<Page, string[]>();
const targets = [
  "macos-arm64",
  "macos-x64",
  "windows-x64",
  "windows-arm64",
  "linux-appimage",
  "linux-deb",
  "ios-app-store",
  "android-apk",
  "android-google-play",
];

test.beforeEach(async ({ page }) => {
  const messages: string[] = [];
  errors.set(page, messages);
  page.on("pageerror", (error) => messages.push(error.message));
  page.on("console", (message) => {
    if (/hydration|hydrating|Minified React error/i.test(message.text()))
      messages.push(message.text());
  });
  await page.route("**/api/v1/releases/latest", (route) =>
    route.fulfill({
      json: {
        data: {
          version: "1.2.3",
          artifacts: Object.fromEntries(
            targets.map((key) => [
              key,
              {
                url: `https://cdn.example/${key}.bin`,
                fileName: `${key}.bin`,
                size: "42 MB",
              },
            ]),
          ),
        },
      },
    }),
  );
  await page.route("**/api/v1/pricing", (route) =>
    route.fulfill({
      json: {
        data: {
          free: { price: "$0" },
          pro: {
            price: "$99",
            originalPrice: null,
            earlyBirdActive: false,
            checkoutUrl: "https://unused.example/pro",
          },
          packs: {
            medium: {
              price: "$12",
              points: "100",
              unitPrice: "$0.12",
              featured: false,
            },
          },
        },
      },
    }),
  );
});

test.afterEach(async ({ page }) => {
  expect(errors.get(page)).toEqual([]);
});

for (const locale of ["en", "zh"] as const) {
  test(`shared header/footer and feature content across all pages: ${locale}`, async ({
    page,
  }) => {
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
      await expect(page.locator("header.nav-bar")).toHaveCount(1);
      await expect(page.locator("main")).toHaveCount(1);
      await expect(page.locator("footer.footer-bar")).toHaveCount(1);
      const footerLinks = await page
        .locator(".footer-links a")
        .evaluateAll((links) => links.map((link) => link.getAttribute("href")));
      expect(footerLinks).toEqual([
        `/${locale}/terms`,
        `/${locale}/privacy`,
        `/${locale}/refund`,
        `/${locale}/support`,
      ]);
      const legal = ["/terms", "/privacy", "/refund"].includes(path);
      await expect(page.locator(".nav-links")).toHaveCount(legal ? 0 : 1);
      await expect(page.locator(".nav-toggle")).toHaveCount(legal ? 0 : 1);
      if (!legal) {
        await expect(
          page.locator(".nav-app-actions a").first(),
        ).toHaveAttribute("href", `${appOrigin}/${locale}/login`);
        await expect(page.locator(".nav-app-actions a").last()).toHaveAttribute(
          "href",
          `${appOrigin}/${locale}`,
        );
        const active = page.locator(".nav-links .nav-active");
        await expect(active).toHaveCount(
          path === "/download" || path === "/pricing" ? 1 : 0,
        );
        if (path === "/download" || path === "/pricing")
          await expect(active).toHaveAttribute("href", `/${locale}${path}`);
      }
      if (path === "")
        await expect(
          page.locator('.nav-links a[href="#features"]'),
        ).toHaveCount(1);
      if (path === "/download") {
        await expect(page.locator(".download-card")).toHaveCount(5);
        await expect(page.locator(".download-actions a")).toHaveCount(9);
        await expect(page.locator(".download-btn-meta")).toHaveCount(9);
        await expect(
          page.locator('.download-actions a[download="macos-arm64.bin"]'),
        ).toHaveAttribute("rel", "noopener noreferrer");
      }
      if (path === "/pricing") {
        await expect(page.locator(".pricing-pending")).toBeVisible();
        await expect(
          page.locator(".tier-price, .tier-origin, .pack-card"),
        ).toHaveCount(0);
        await expect(page.locator('main a[href*="/checkout"]')).toHaveCount(0);
        await expect(page.locator("main")).not.toContainText("$99");
        await expect(
          page.locator(".compare-table tbody th[scope='row']"),
        ).toHaveCount(3);
        await expect(page.locator(".compare-table caption")).toBeVisible();
      }
    }
  });

  test(`mobile navigation closes after crossing between page shells: ${locale}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 820 });
    for (const path of ["", "/download", "/pricing", "/support"]) {
      await page.goto(`/${locale}${path}`, { waitUntil: "networkidle" });
      await expect(page.locator(".nav-toggle")).toBeVisible();
      await expect(page.locator(".nav-toggle")).toHaveAttribute(
        "aria-expanded",
        "false",
      );
      await page.locator(".nav-toggle").click();
      await expect(page.locator(".nav-links")).toHaveClass(/is-open/);
      await expect(page.locator(".nav-mobile-app-actions")).toBeVisible();
      const destination = path === "/pricing" ? "/download" : "/pricing";
      await page
        .locator(`.nav-links a[href="/${locale}${destination}"]`)
        .click();
      await expect(page).toHaveURL(new RegExp(`/${locale}${destination}$`));
      await expect(page.locator(".nav-toggle")).toHaveAttribute(
        "aria-expanded",
        "false",
      );
      await expect(page.locator(".nav-links .nav-active")).toHaveAttribute(
        "href",
        `/${locale}${destination}`,
      );
    }
  });

  test(`shared FAQ works without JavaScript: ${locale}`, async ({
    browser,
  }) => {
    const context = await browser.newContext({
      javaScriptEnabled: false,
      baseURL: "http://127.0.0.1:4175",
      reducedMotion: "reduce",
    });
    try {
      const page = await context.newPage();
      for (const path of ["pricing", "support"]) {
        await page.goto(`/${locale}/${path}`);
        await expect(page.locator(".faq-item")).toHaveCount(
          path === "support" ? 7 : 5,
        );
        await page.locator(".faq-summary").first().click();
        await expect(page.locator(".faq-item").first()).toHaveAttribute(
          "open",
          "",
        );
        await expect(page.locator(".faq-answer").first()).toBeVisible();
        await page.locator(".faq-summary").first().click();
        await expect(page.locator(".faq-item").first()).not.toHaveAttribute(
          "open",
        );
      }
    } finally {
      await context.close();
    }
  });
}

test("extracted homepage tabs retain keyboard switching, slider and source expansion", async ({
  page,
}) => {
  await page.goto("/en", { waitUntil: "networkidle" });
  await page.locator("#feature-tab-parse").focus();
  for (const [key, kind] of [
    ["ArrowRight", "read"],
    ["ArrowRight", "organize"],
    ["End", "sync"],
    ["Home", "parse"],
    ["ArrowLeft", "sync"],
  ]) {
    await page.keyboard.press(key);
    await expect(page.locator(`#feature-tab-${kind}`)).toBeFocused();
    await expect(page.locator(`#feature-tab-${kind}`)).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await expect(page.locator(`#feature-panel .fstage-${kind}`)).toBeVisible();
  }
  await expect(page.locator(".feature-pills-slider")).toHaveCount(1);
  await page.locator(".sources-toggle").click();
  await expect(page.locator(".sources-extra-list")).toBeVisible();
  await page.locator(".sources-toggle").click();
  await expect(page.locator(".sources-extra-list")).toHaveCount(0);
});

test("shared copy button preserves success feedback and restarts its reset timer", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", {
      value: {
        writeText: async (text: string) => {
          (window as unknown as { copiedEmail: string }).copiedEmail = text;
        },
      },
    });
  });
  await page.goto("/en/support", { waitUntil: "networkidle" });
  await page.clock.install();
  const button = page.locator(".support-copy-btn");
  const label = await button.innerText();
  await button.click();
  await expect(button).not.toHaveText(label);
  const success = await button.innerText();
  expect(
    await page.evaluate(
      () => (window as unknown as { copiedEmail: string }).copiedEmail,
    ),
  ).toBe(await page.locator(".support-email-code").innerText());
  await page.clock.fastForward(1200);
  await button.click();
  await page.clock.fastForward(1000);
  await expect(button).toHaveText(success);
  await page.clock.fastForward(1000);
  await expect(button).toHaveText(label);
});
