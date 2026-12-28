import { test, expect, type Locator, type Page } from "@playwright/test";

const runtimeErrors = new WeakMap<Page, string[]>();
const featureKeys = ["parse", "read", "organize", "sync"] as const;
const publicPaths = [
  "",
  "/download",
  "/pricing",
  "/support",
  "/terms",
  "/privacy",
  "/refund",
];

test.beforeEach(async ({ page, baseURL }) => {
  const errors: string[] = [];
  runtimeErrors.set(page, errors);
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (/hydration|hydrating|Minified React error/i.test(message.text()))
      errors.push(message.text());
  });
  const origin = new URL(baseURL!).origin;
  // All APIs are local fixtures; external navigation/assets never reach a backend.
  await page.route("**/*", (route) => {
    const url = new URL(route.request().url());
    if (url.pathname === "/api/v1/pricing") {
      return route.fulfill({
        json: {
          data: {
            free: { price: "$0" },
            pro: { price: "$68", earlyBirdActive: false },
          },
        },
      });
    }
    if (url.pathname === "/api/v1/releases/latest") {
      return route.fulfill({
        json: {
          data: {
            version: "1.2.3",
            artifacts: {
              "macos-arm64": {
                url: "https://cdn.example/Lateron.dmg",
                fileName: "Lateron.dmg",
              },
            },
          },
        },
      });
    }
    if (url.origin !== origin || url.pathname.startsWith("/api/"))
      return route.abort();
    return route.continue();
  });
});

test.afterEach(async ({ page }) => {
  expect(runtimeErrors.get(page)).toEqual([]);
});

async function expectControlsTarget(control: Locator, target: Locator) {
  const id = await target.getAttribute("id");
  expect(id).toBeTruthy();
  await expect(control).toHaveAttribute("aria-controls", id!);
}

async function expectNoOverflow(page: Page, selector: string) {
  const violations = await page.locator(selector).evaluateAll((elements) =>
    elements
      .filter((element) => element.getClientRects().length > 0)
      .flatMap((element) => {
        const box = element.getBoundingClientRect();
        const overflow = element.scrollWidth - element.clientWidth;
        return overflow > 1 ||
          box.left < -1 ||
          box.right > window.innerWidth + 1
          ? [
              {
                selector: element.className,
                overflow,
                left: box.left,
                right: box.right,
              },
            ]
          : [];
      }),
  );
  expect(violations).toEqual([]);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    ),
  ).toBeLessThanOrEqual(1);
}

async function expectAnchorClear(page: Page, selector: string) {
  await expect
    .poll(() =>
      page.locator(selector).evaluate((element) => {
        const header = document
          .querySelector(".nav-bar")!
          .getBoundingClientRect();
        return element.getBoundingClientRect().top - header.bottom;
      }),
    )
    .toBeGreaterThanOrEqual(0);
}

for (const locale of ["en", "zh"] as const) {
  test(`mobile navigation: focus, dismissal, mutual exclusion and route reset (${locale})`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 820 });
    await page.goto(`/${locale}`, { waitUntil: "networkidle" });
    const toggle = page.locator(".nav-toggle");
    const nav = page.locator(".nav-links");
    const language = page.locator(".lang-toggle");
    const first = nav.locator("a").first();
    await expectControlsTarget(toggle, nav);
    await expect(nav).toBeHidden();

    await toggle.focus();
    await page.keyboard.press("Enter");
    await expect(first).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(toggle).toBeFocused();
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
    await expectControlsTarget(toggle, nav);

    await toggle.click();
    await toggle.click();
    await expect(toggle).toBeFocused();
    await expect(nav).toBeHidden();

    await toggle.click();
    await nav.locator("a").last().focus();
    await page.keyboard.press("Tab");
    await expect(language).toBeFocused();
    await expect(nav).toBeHidden();

    await toggle.click();
    await page
      .locator("h1")
      .dispatchEvent("pointerdown", { pointerType: "touch", bubbles: true });
    await expect(nav).toBeHidden();
    await expect(toggle).not.toBeFocused();
    await toggle.click();
    await page.locator(".theme-toggle").click();
    await expect(nav).toBeHidden();
    await expect(page.locator(".theme-toggle")).toBeFocused();

    await toggle.click();
    await language.click();
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
    await expect(
      page.locator('.lang-menu-item[aria-checked="true"]'),
    ).toBeFocused();
    await toggle.click();
    await expect(language).toHaveAttribute("aria-expanded", "false");
    await expect(first).toBeFocused();

    await nav.locator(`a[href="/${locale}/pricing"]`).click();
    await expect(page).toHaveURL(new RegExp(`/${locale}/pricing$`));
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
    await toggle.click();
    // Exercise router state changes not initiated by a navigation menu item.
    await page.evaluate(() => {
      history.pushState(history.state, "", "#faq");
      dispatchEvent(new PopStateEvent("popstate", { state: history.state }));
    });
    await expect(toggle).toHaveAttribute("aria-expanded", "false");

    await toggle.click();
    await page.setViewportSize({ width: 1024, height: 820 });
    await expect(toggle).toBeHidden();
    await expect(nav).not.toHaveClass(/is-open/);
    await page.setViewportSize({ width: 390, height: 820 });
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
    await expect(nav).toBeHidden();
  });

  test(`language menu: roving keyboard, activation, stable targets and focus (${locale})`, async ({
    page,
  }) => {
    await page.goto(`/${locale}`, { waitUntil: "networkidle" });
    const toggle = page.locator(".lang-toggle");
    const menu = page.locator(".lang-menu");
    const items = menu.locator(".lang-menu-item");
    const selected = menu.locator('[aria-checked="true"]');
    await expectControlsTarget(toggle, menu);
    await expect(menu).toHaveAttribute(
      "aria-labelledby",
      (await toggle.getAttribute("id"))!,
    );
    await expect(menu).toBeHidden();

    for (const key of ["ArrowDown", "ArrowUp", "Enter", "Space"]) {
      await toggle.focus();
      await page.keyboard.press(key);
      await expect(selected).toBeFocused();
      await expect(menu.locator('[tabindex="0"]')).toHaveCount(1);
      await page.keyboard.press("Home");
      await expect(items.first()).toBeFocused();
      await page.keyboard.press("ArrowUp");
      await expect(items.last()).toBeFocused();
      await page.keyboard.press("ArrowDown");
      await expect(items.first()).toBeFocused();
      await page.keyboard.press("End");
      await expect(items.last()).toBeFocused();
      await page.keyboard.press("Escape");
      await expect(menu).toBeHidden();
      await expect(toggle).toBeFocused();
      await expectControlsTarget(toggle, menu);
    }
    for (const key of ["Enter", "Space"]) {
      await toggle.click();
      await expect(selected).toBeFocused();
      await page.keyboard.press(key); // Selecting the current locale must restore focus too.
      await expect(toggle).toBeFocused();
      await expect(menu).toBeHidden();
    }
    await toggle.click();
    await page.keyboard.press("Tab");
    await expect(page.locator(".theme-toggle")).toBeFocused();
    await expect(menu).toBeHidden();
    await toggle.click();
    await page
      .locator("h1")
      .dispatchEvent("pointerdown", { pointerType: "touch", bubbles: true });
    await expect(menu).toBeHidden();
    await expect(toggle).not.toBeFocused();
    await toggle.click();
    await page.locator(".theme-toggle").click();
    await expect(page.locator(".theme-toggle")).toBeFocused();
    await expect(menu).toBeHidden();

    await toggle.click();
    await menu.locator('[aria-checked="false"]').focus();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(
      new RegExp(`/${locale === "en" ? "zh" : "en"}/?$`),
    );
  });

  test(`skip links, legal/notfound variants and feature tab semantics (${locale})`, async ({
    page,
  }) => {
    for (const path of publicPaths) {
      await page.goto(`/${locale}${path}`, { waitUntil: "networkidle" });
      const skip = page.locator(".skip-link");
      await page.keyboard.press("Tab");
      await expect(skip).toBeFocused();
      await expect(skip).toHaveText(
        locale === "en" ? "Skip to main content" : "跳转到主要内容",
      );
      await expect(skip).toHaveCSS("outline-style", "solid");
      await page.keyboard.press("Enter");
      await expect(page.locator("#main-content")).toBeFocused();
      if (["/terms", "/privacy", "/refund"].includes(path)) {
        await expect(page.locator(".nav-toggle, .nav-links")).toHaveCount(0);
        await page.locator(".lang-toggle").click();
        await expect(
          page.locator('.lang-menu-item[aria-checked="true"]'),
        ).toBeFocused();
        await page.keyboard.press("Escape");
        await expect(page.locator(".lang-toggle")).toBeFocused();
      }
    }
    await page.goto(`/${locale}`, { waitUntil: "networkidle" });
    const panel = page.locator("#feature-panel");
    await page.locator("#feature-tab-parse").focus();
    for (const [key, kind] of [
      ["ArrowRight", "read"],
      ["ArrowRight", "organize"],
      ["End", "sync"],
      ["Home", "parse"],
      ["ArrowLeft", "sync"],
    ]) {
      await page.keyboard.press(key);
      const tab = page.locator(`#feature-tab-${kind}`);
      await expect(tab).toBeFocused();
      await expect(tab).toHaveAttribute("aria-selected", "true");
      await expect(panel).toHaveAttribute(
        "aria-labelledby",
        `feature-tab-${kind}`,
      );
      await expect(panel.locator(`.fstage-${kind}`)).toBeVisible();
      for (const feature of featureKeys)
        await expectControlsTarget(
          page.locator(`#feature-tab-${feature}`),
          panel,
        );
    }
    await page.keyboard.press("Tab");
    await expect(panel).toBeFocused();
    await expect(panel).toHaveCSS("outline-width", "2px");
    await page.evaluate((prefix) => {
      history.pushState(
        history.state,
        "",
        `/${prefix}/accessibility-missing-page`,
      );
      dispatchEvent(new PopStateEvent("popstate", { state: history.state }));
    }, locale);
    await expect(page.locator(".notfound-shell")).toBeVisible();
    await expect(page.locator(".nav-toggle")).toHaveCount(0);
    await expect(page.locator(".nav-links")).toHaveCount(1);
    await page.locator(".skip-link").focus();
    await page.keyboard.press("Enter");
    await expect(page.locator("#main-content")).toBeFocused();
  });

  for (const width of [320, 375, 390, 768, 1024, 1440]) {
    test(`no key container clipping at ${width}px (${locale})`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 820 });
      for (const path of publicPaths) {
        await page.goto(`/${locale}${path}`, { waitUntil: "networkidle" });
        await expectNoOverflow(
          page,
          ".nav-inner, .nav-left, .nav-right, .footer-inner, .pricing-pending, .compare-table-wrap, .support-grid, .download-grid-2, .download-grid-3, .legal-main",
        );
        if (path === "") {
          for (const feature of featureKeys) {
            await page.locator(`#feature-tab-${feature}`).click();
            await expectNoOverflow(
              page,
              ".feature-pills, .feature-pill, .feature-stage-frame, .feature-stage-inner, .fstage-scene, .fstage-parse-input, .fstage-organize-toolbar, .fstage-sync-hub, .fscene-masonry",
            );
          }
        }
      }
      await page.evaluate((prefix) => {
        history.pushState(
          history.state,
          "",
          `/${prefix}/accessibility-missing-page`,
        );
        dispatchEvent(new PopStateEvent("popstate", { state: history.state }));
      }, locale);
      await expect(page.locator(".notfound-shell")).toBeVisible();
      await expect(page.locator(".nav-toggle")).toHaveCount(0);
      await expectNoOverflow(
        page,
        ".nav-inner, .nav-left, .nav-right, .notfound-inner, .footer-inner",
      );
    });
  }
}

for (const width of [390, 1440]) {
  test(`anchor targets stay below the sticky header at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 820 });
    for (const path of ["", "/download"]) {
      await page.goto(`/en${path}`, { waitUntil: "networkidle" });
      if (width < 721) await page.locator(".nav-toggle").click();
      await page.locator(".nav-links a").first().click();
      await expect(page).toHaveURL(/\/en\/?#features$/);
      await expectAnchorClear(page, "#features h2");
    }
    for (const [path, id] of [
      ["", "sources"],
      ["/pricing", "faq"],
      ["/support", "faq"],
    ]) {
      await page.goto(`/en${path}#${id}`, { waitUntil: "networkidle" });
      await expect(page.locator(`#${id}`)).toHaveCSS(
        "scroll-margin-top",
        "77px",
      );
      await expectAnchorClear(page, `#${id}`);
    }
  });
}

test("short-screen navigation scrolls, touch targets stay usable and CTA hover keeps contrast", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 240 });
  await page.goto("/en", { waitUntil: "networkidle" });
  await page.locator(".nav-toggle").click();
  const nav = page.locator(".nav-links");
  await expect(nav).toHaveCSS("overflow-y", "auto");
  expect(
    await nav.evaluate(
      (element) => element.scrollHeight > element.clientHeight,
    ),
  ).toBe(true);
  const last = nav.locator("a").last();
  await last.focus();
  await expect(last).toBeInViewport({ ratio: 1 });
  expect(
    (await nav.boundingBox())!.y + (await nav.boundingBox())!.height,
  ).toBeLessThanOrEqual(240);
  for (const selector of [
    ".nav-toggle",
    ".lang-toggle",
    ".theme-toggle",
    ".nav-links a",
  ]) {
    for (const target of await page.locator(selector).all()) {
      const box = (await target.boundingBox())!;
      expect(box.width).toBeGreaterThanOrEqual(44);
      expect(box.height).toBeGreaterThanOrEqual(44);
    }
  }
  const cta = nav.locator(".nav-open-web-btn");
  const before = await cta.evaluate(
    (element) => getComputedStyle(element).color,
  );
  await cta.hover();
  await expect(cta).toHaveCSS("color", before);
  await page.keyboard.press("Escape");
  await expect(page.locator(".nav-toggle")).toBeFocused();
});

test("muted small text has AA contrast on both themes' shared surfaces", async ({
  page,
}) => {
  await page.goto("/en", { waitUntil: "networkidle" });
  for (const theme of ["light", "dark"]) {
    const ratios = await page.evaluate((value) => {
      document.documentElement.dataset.theme = value;
      const style = getComputedStyle(document.documentElement);
      const luminance = (hex: string) => {
        const compact = hex.trim().replace("#", "");
        const normalized =
          compact.length === 3
            ? [...compact].map((part) => part + part).join("")
            : compact;
        if (!/^[0-9a-f]{6}$/i.test(normalized))
          throw new Error("Unsupported color token");
        const channels = normalized.match(/.{2}/g)!.map((part) => {
          const channel = parseInt(part, 16) / 255;
          return channel <= 0.04045
            ? channel / 12.92
            : ((channel + 0.055) / 1.055) ** 2.4;
        });
        return (
          channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722
        );
      };
      const ink = luminance(style.getPropertyValue("--muted"));
      return ["--paper", "--surface", "--surface-alt", "--surface-hover"].map(
        (token) => {
          const background = luminance(style.getPropertyValue(token));
          return (
            (Math.max(ink, background) + 0.05) /
            (Math.min(ink, background) + 0.05)
          );
        },
      );
    }, theme);
    for (const ratio of ratios) expect(ratio).toBeGreaterThanOrEqual(4.5);
  }
});

test("feature slider remeasures after wrapping without replacing the shared panel", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 820 });
  await page.goto("/en", { waitUntil: "networkidle" });
  const panel = await page.locator("#feature-panel").elementHandle();
  for (const width of [1440, 320, 1440]) {
    await page.setViewportSize({ width, height: 820 });
    for (const kind of featureKeys) {
      await page.locator(`#feature-tab-${kind}`).click();
      expect(
        await panel!.evaluate(
          (element) => element === document.getElementById("feature-panel"),
        ),
      ).toBe(true);
      if (width === 320) {
        await expect(page.locator(".feature-pills-slider")).toHaveCount(0);
      } else {
        await expect
          .poll(() =>
            page.locator(".feature-pills").evaluate((track) => {
              const selected = track.querySelector<HTMLElement>(
                '[aria-selected="true"]',
              )!;
              const slider = track.querySelector<HTMLElement>(
                ".feature-pills-slider",
              );
              if (!slider) return false;
              const tabBox = selected.getBoundingClientRect();
              const sliderBox = slider.getBoundingClientRect();
              return (
                Math.abs(tabBox.left - sliderBox.left) <= 1 &&
                Math.abs(tabBox.width - sliderBox.width) <= 1
              );
            }),
          )
          .toBe(true);
      }
    }
  }
});
