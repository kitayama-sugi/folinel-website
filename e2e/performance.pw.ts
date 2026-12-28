import { test, expect, type Page } from "@playwright/test";
import { gzipSync } from "node:zlib";

const baseURL = "http://127.0.0.1:4175";
const runtimeErrors = new WeakMap<Page, string[]>();
const mockPricing = {
  data: {
    free: { price: "$0" },
    pro: { price: "$68", earlyBirdActive: false },
  },
};
const mockRelease = {
  data: {
    version: "1.2.3",
    artifacts: {
      "macos-arm64": {
        url: "https://cdn.example/Lateron.dmg",
        fileName: "Lateron.dmg",
      },
    },
  },
};

function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (/hydration|hydrating|Minified React error/i.test(message.text()))
      errors.push(message.text());
  });
  runtimeErrors.set(page, errors);
}
test.beforeEach(async ({ page }) => {
  watchErrors(page);
  await page.route("**/api/v1/pricing", (route) =>
    route.fulfill({ json: mockPricing }),
  );
  await page.route("**/api/v1/releases/latest", (route) =>
    route.fulfill({ json: mockRelease }),
  );
});
test.afterEach(async ({ page }) => {
  expect(runtimeErrors.get(page)).toEqual([]);
});

const cases = [
  {
    name: "desktop light",
    scheme: "light",
    width: 1280,
    dpr: 1,
    theme: "light",
    variant: "-1280",
  },
  {
    name: "desktop dark",
    scheme: "dark",
    width: 1280,
    dpr: 1,
    theme: "dark",
    variant: "-1280",
  },
  {
    name: "mobile light",
    scheme: "light",
    width: 390,
    dpr: 1,
    theme: "light",
    variant: "-768",
  },
  {
    name: "mobile dark HiDPI",
    scheme: "dark",
    width: 390,
    dpr: 2,
    theme: "dark",
    variant: "-1280",
  },
  {
    name: "desktop light HiDPI",
    scheme: "light",
    width: 1280,
    dpr: 2,
    theme: "light",
    variant: "",
  },
  {
    name: "stored dark overrides light system",
    scheme: "light",
    width: 1280,
    dpr: 1,
    stored: "dark",
    theme: "dark",
    variant: "-1280",
  },
  {
    name: "stored light overrides dark system",
    scheme: "dark",
    width: 1280,
    dpr: 1,
    stored: "light",
    theme: "light",
    variant: "-1280",
  },
] as const;

for (const item of cases) {
  test(`downloads only selected theme and resolution: ${item.name}`, async ({
    browser,
  }) => {
    const context = await browser.newContext({
      baseURL,
      locale: "en-US",
      colorScheme: item.scheme,
      reducedMotion: "reduce",
      viewport: { width: item.width, height: 820 },
      deviceScaleFactor: item.dpr,
    });
    try {
      if ("stored" in item)
        await context.addInitScript(
          (theme) => localStorage.setItem("lateron.website.theme.v1", theme),
          item.stored,
        );
      const page = await context.newPage();
      watchErrors(page);
      const images: string[] = [];
      const scripts: string[] = [];
      page.on("request", (request) => {
        const path = new URL(request.url()).pathname;
        if (/preview-desktop|lateron-logo/.test(path)) images.push(path);
        if (path.endsWith(".js")) scripts.push(path);
      });
      await page.goto("/en", { waitUntil: "networkidle" });
      expect(images.sort()).toEqual(
        [
          `/images/lateron-logo${item.theme === "dark" ? "-white" : ""}.webp`,
          `/images/preview-desktop-${item.theme}${item.variant}.webp`,
        ].sort(),
      );
      expect(
        scripts.some((path) => /PublicQueryProvider|NotFoundPage/.test(path)),
      ).toBe(false);
      await expect(page.locator("html")).toHaveAttribute(
        "data-theme",
        item.theme,
      );
      await expect(page.locator(".preview-image")).toHaveAttribute(
        "role",
        "img",
      );
      await expect(page.locator(".preview-image")).toHaveAttribute(
        "aria-label",
        /.+/,
      );
      const box = await page.locator(".preview-image").boundingBox();
      expect(box!.width / box!.height).toBeCloseTo(16 / 9, 2);
      expect(runtimeErrors.get(page)).toEqual([]);
    } finally {
      await context.close();
    }
  });
}

for (const scheme of ["light", "dark"] as const) {
  test(`prerendered home works without JavaScript: ${scheme}`, async ({
    browser,
  }) => {
    const context = await browser.newContext({
      baseURL,
      javaScriptEnabled: false,
      locale: "en-US",
      colorScheme: scheme,
      viewport: { width: 1280, height: 820 },
    });
    try {
      const page = await context.newPage();
      const images: string[] = [];
      page.on("request", (request) => {
        if (/preview-desktop|lateron-logo/.test(request.url()))
          images.push(new URL(request.url()).pathname);
      });
      await page.goto("/en", { waitUntil: "networkidle" });
      await expect(page.locator("h1")).toBeVisible();
      await expect(page.locator(".hero-section")).toHaveCSS(
        "text-align",
        "center",
      );
      expect(images.sort()).toEqual(
        [
          `/images/lateron-logo${scheme === "dark" ? "-white" : ""}.webp`,
          `/images/preview-desktop-${scheme}-1280.webp`,
        ].sort(),
      );
      await expect(page.locator(".hero-title")).toHaveCSS("font-size", "56px");
      await expect(page.locator(".hero-section")).toHaveCSS(
        "padding",
        "92px 0px 64px",
      );
      const box = await page.locator(".preview-image").boundingBox();
      expect(box!.width / box!.height).toBeCloseTo(16 / 9, 2);
    } finally {
      await context.close();
    }
  });
}

test("theme toggles load the other image without changing its dimensions", async ({
  page,
}) => {
  await page.goto("/en", { waitUntil: "networkidle" });
  const before = await page.locator(".preview-image").boundingBox();
  const button = page.locator(".theme-toggle");
  await button.click(); // system -> light
  await button.click(); // light -> dark
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(page.locator(".preview-image")).toHaveCSS(
    "background-image",
    /preview-desktop-dark-1280/,
  );
  const after = await page.locator(".preview-image").boundingBox();
  expect(after!.width).toBe(before!.width);
  expect(after!.height).toBe(before!.height);
});

async function observeShifts(page: Page) {
  await page.addInitScript(() => {
    const state = window as typeof window & {
      layoutShifts: number[];
      shiftDetails: unknown[];
    };
    state.layoutShifts = [];
    state.shiftDetails = [];
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        const shift = entry as PerformanceEntry & {
          hadRecentInput: boolean;
          value: number;
          sources: {
            node?: Element;
            previousRect: DOMRectReadOnly;
            currentRect: DOMRectReadOnly;
          }[];
        };
        if (!shift.hadRecentInput) {
          state.layoutShifts.push(shift.value);
          state.shiftDetails.push({
            href: location.href,
            time: shift.startTime,
            value: shift.value,
            sources: shift.sources.map((source) => ({
              node: source.node?.className || source.node?.nodeName,
              previous: source.previousRect.toJSON(),
              current: source.currentRect.toJSON(),
            })),
          });
        }
      }
    }).observe({ type: "layout-shift", buffered: true });
  });
}
async function totalShifts(page: Page) {
  return page.evaluate(() =>
    (window as typeof window & { layoutShifts: number[] }).layoutShifts.reduce(
      (sum, value) => sum + value,
      0,
    ),
  );
}

test("slow screenshot reserves space before and after decoding", async ({
  page,
}, info) => {
  await observeShifts(page);
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/images/preview-desktop-*.webp", async (route) => {
    await gate;
    await route.continue();
  });
  try {
    await page.goto("/en", { waitUntil: "domcontentloaded" });
    await expect(page.locator(".preview-image")).toBeVisible();
    const before = await page.locator(".preview-image").boundingBox();
    expect(before!.height).toBeGreaterThan(500);
    release();
    await page.waitForLoadState("networkidle");
    const after = await page.locator(".preview-image").boundingBox();
    expect(after!.height).toBe(before!.height);
    const cls = await totalShifts(page);
    expect(cls).toBeLessThan(0.01);
    await info.attach("slow-image-cls", {
      body: JSON.stringify({ cls, before, after }),
      contentType: "application/json",
    });
  } finally {
    release();
  }
});

test("slow page CSS and screenshot do not shift content on cross-page navigation", async ({
  page,
}, info) => {
  await observeShifts(page);
  await page.goto("/en/download", { waitUntil: "networkidle" });
  const initialCls = await totalShifts(page);
  // Measure the navigation, not the initial release API content appearing.
  await page.evaluate(() => {
    const state = window as typeof window & {
      layoutShifts: number[];
      shiftDetails: unknown[];
    };
    state.layoutShifts = [];
    state.shiftDetails = [];
  });
  await page.route("**/assets/home-*.css", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 700));
    await route.continue();
  });
  await page.route("**/images/preview-desktop-*.webp", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 900));
    await route.continue();
  });
  await page.locator('.nav-links a[href*="#features"]').click();
  await expect(page.locator("#features")).toBeVisible();
  await page.waitForLoadState("networkidle");
  const cls = await totalShifts(page);
  const details = await page.evaluate(
    () => (window as typeof window & { shiftDetails: unknown[] }).shiftDetails,
  );
  console.log(
    "Cross-page layout shifts:",
    JSON.stringify({ initialCls, cls, details }),
  );
  await info.attach("cross-page-cls", {
    body: JSON.stringify({ initialCls, cls, details }),
    contentType: "application/json",
  });
  expect(cls).toBeLessThan(0.01);
});

const pages = [
  {
    path: "",
    css: "home",
    selector: ".hero-section",
    property: "text-align",
    value: "center",
  },
  {
    path: "/download",
    css: "download",
    selector: ".download-card",
    property: "border-radius",
    value: "18px",
  },
  {
    path: "/pricing",
    css: "pricing",
    selector: ".tier-card",
    property: "border-radius",
    value: "20px",
  },
  {
    path: "/support",
    css: "support",
    selector: ".support-card",
    property: "border-radius",
    value: "18px",
  },
  ...["terms", "privacy", "refund"].map((path) => ({
    path: `/${path}`,
    css: "legal",
    selector: ".legal-article",
    property: "max-width",
    value: "740px",
  })),
];
async function assertPageTypography(page: Page, css: string) {
  await expect(page.locator(".brand-logo").first()).toHaveCSS(
    "max-width",
    "100%",
  );
  if (css === "home") {
    await expect(page.locator(".hero-section")).toHaveCSS(
      "padding",
      "92px 0px 64px",
    );
    await expect(page.locator(".hero-title")).toHaveCSS("font-size", "56px");
    await expect(page.locator(".hero-title")).toHaveCSS("font-weight", "700");
    await expect(page.locator(".preview-image-frame")).toHaveCSS(
      "border-top-width",
      "1px",
    );
  } else if (css === "download") {
    await expect(page.locator(".download-hero")).toHaveCSS(
      "padding",
      "68px 0px 44px",
    );
    await expect(page.locator(".download-hero h1")).toHaveCSS(
      "font-size",
      "48px",
    );
    await expect(page.locator(".download-card").first()).toHaveCSS(
      "padding",
      "24px",
    );
  } else if (css === "pricing") {
    await expect(page.locator(".tier-card").first()).toHaveCSS(
      "padding",
      "32px",
    );
  } else if (css === "support") {
    await expect(page.locator(".support-card").first()).toHaveCSS(
      "padding",
      "24px",
    );
  } else {
    await expect(page.locator(".legal-main")).toHaveCSS(
      "padding",
      "52px 28px 80px",
    );
    await expect(page.locator(".legal-header h1")).toHaveCSS(
      "font-size",
      "38px",
    );
    await expect(page.locator(".legal-header h1")).toHaveCSS(
      "font-weight",
      "700",
    );
  }
  if (css === "support") {
    await expect(page.locator(".pricing-policy-bar")).toHaveCSS(
      "display",
      "flex",
    );
    await expect(page.locator(".pricing-policy-bar")).toHaveCSS(
      "padding",
      "16px 22px",
    );
    await expect(page.locator(".policy-bar-copy")).toHaveCSS("display", "flex");
    await expect(page.locator(".membership-link")).toHaveCSS(
      "font-size",
      "13px",
    );
    await expect(page.locator(".membership-link")).toHaveCSS(
      "text-decoration-line",
      "underline",
    );
    await expect(page.locator(".membership-link")).toHaveCSS(
      "text-underline-offset",
      "4px",
    );
  }
}

for (const locale of ["zh", "en"]) {
  test(`direct and SPA navigation load only current page CSS: ${locale}`, async ({
    page,
  }) => {
    for (const item of pages) {
      await page.goto(`/${locale}${item.path}`, { waitUntil: "networkidle" });
      await expect(page.locator(item.selector).first()).toHaveCSS(
        item.property,
        item.value,
      );
      await assertPageTypography(page, item.css);
      await expect(page.locator("html")).toHaveAttribute(
        "lang",
        locale === "zh" ? "zh-CN" : "en",
      );
      const styles = await page
        .locator('head link[rel="stylesheet"]')
        .evaluateAll((links) =>
          links.map((link) => (link as HTMLLinkElement).href),
        );
      expect(styles).toHaveLength(2);
      expect(styles.some((href) => href.includes(`/${item.css}-`))).toBe(true);
    }
    await page.goto(`/${locale}`, { waitUntil: "networkidle" });
    await page.evaluate(() => {
      (window as typeof window & { spaMarker: string }).spaMarker =
        "same-document";
    });
    for (const path of [
      "download",
      "pricing",
      "support",
      "terms",
      "privacy",
      "refund",
    ]) {
      await page.locator(`a[href="/${locale}/${path}"]`).first().click();
      await expect(page).toHaveURL(`${baseURL}/${locale}/${path}`);
      const item = pages.find((item) => item.path === `/${path}`)!;
      await expect(page.locator(item.selector).first()).toHaveCSS(
        item.property,
        item.value,
      );
      await assertPageTypography(page, item.css);
      expect(
        await page.evaluate(
          () => (window as typeof window & { spaMarker: string }).spaMarker,
        ),
      ).toBe("same-document");
    }
    await page.locator(".brand-mark").first().click();
    await expect(page.locator(".hero-section")).toHaveCSS(
      "text-align",
      "center",
    );
  });
}

test("mobile page styles keep responsive overrides after route changes", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/en/pricing", { waitUntil: "networkidle" });
  await expect(page.locator(".tier-card").first()).toHaveCSS(
    "padding",
    "24px 20px",
  );
  await page.locator(".nav-toggle").click();
  await page.locator('.nav-links a[href="/en/download"]').click();
  await expect(page.locator(".download-hero")).toHaveCSS(
    "padding",
    "48px 0px 32px",
  );
  const columns = await page
    .locator(".download-grid-3")
    .evaluate((element) =>
      getComputedStyle(element).gridTemplateColumns.split(" "),
    );
  expect(columns).toHaveLength(1);
});

test("public query cache survives navigation through static pages", async ({
  page,
}) => {
  let pricingRequests = 0;
  let releaseRequests = 0;
  await page.route("**/api/v1/pricing", async (route) => {
    pricingRequests++;
    await route.fulfill({ json: mockPricing });
  });
  await page.route("**/api/v1/releases/latest", async (route) => {
    releaseRequests++;
    await route.fulfill({ json: mockRelease });
  });
  await page.goto("/en", { waitUntil: "networkidle" });
  expect(pricingRequests + releaseRequests).toBe(0);
  for (let visit = 0; visit < 2; visit++) {
    await page.locator('.nav-links a[href="/en/pricing"]').click();
    await expect(page.locator(".pricing-pending")).toBeVisible();
    await page.locator('.nav-links a[href="/en/download"]').click();
    await expect(page.locator(".download-release-pill")).toContainText("1.2.3");
    await expect(
      page.locator('a.download-btn[href="https://cdn.example/Lateron.dmg"]'),
    ).toHaveAttribute("download", "Lateron.dmg");
    await page.locator(".brand-mark").first().click();
    await expect(page.locator(".hero-section")).toBeVisible();
  }
  expect(pricingRequests).toBe(0);
  expect(releaseRequests).toBe(1);
});

test("failed downloads show an explicit error without automatic retries", async ({
  page,
}) => {
  let count = 0;
  await page.route("**/api/v1/releases/latest", async (route) => {
    count++;
    await route.fulfill({ status: 500, json: {} });
  });
  await page.goto("/en/download", { waitUntil: "networkidle" });
  await expect(page.locator(".download-status")).toHaveAttribute(
    "data-state",
    "error",
  );
  await expect(page.locator(".download-actions button:disabled")).toHaveCount(
    9,
  );
  expect(count).toBe(1);
});

test("cold homepage request budgets exclude query runtime and unrelated CSS", async ({
  page,
}, info) => {
  const resources: { path: string; raw: number; gzip: number }[] = [];
  const reads: Promise<void>[] = [];
  page.on("response", (response) => {
    const path = new URL(response.url()).pathname;
    if (/\.(js|css|webp)$/.test(path))
      reads.push(
        response.body().then((body) => {
          resources.push({
            path,
            raw: body.length,
            gzip: gzipSync(body).length,
          });
        }),
      );
  });
  await page.goto("/en", { waitUntil: "networkidle" });
  await Promise.all(reads);
  const sum = (extension: string, field: "raw" | "gzip") =>
    resources
      .filter((entry) => entry.path.endsWith(extension))
      .reduce((total, entry) => total + entry[field], 0);
  const metrics = {
    jsRaw: sum(".js", "raw"),
    jsGzip: sum(".js", "gzip"),
    cssRaw: sum(".css", "raw"),
    cssGzip: sum(".css", "gzip"),
    imagesRaw: sum(".webp", "raw"),
  };
  expect(metrics.jsRaw).toBeLessThan(480_000);
  expect(metrics.jsGzip).toBeLessThan(160_000);
  expect(metrics.cssRaw).toBeLessThan(47_000);
  expect(metrics.cssGzip).toBeLessThan(11_000);
  expect(metrics.imagesRaw).toBeLessThan(85_000);
  expect(
    resources.some(({ path }) => /PublicQueryProvider|NotFoundPage/.test(path)),
  ).toBe(false);
  console.log("Cold homepage resources:", JSON.stringify(metrics));
  await info.attach("cold-home-resources", {
    body: JSON.stringify({ metrics, resources }, null, 2),
    contentType: "application/json",
  });
});
