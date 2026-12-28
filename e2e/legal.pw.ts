import { expect, test } from "@playwright/test";
import zh from "../messages/zh.json" with { type: "json" };
import en from "../messages/en.json" with { type: "json" };
import { LEGAL_PUBLICATION } from "../src/lib/publication";

const catalogs = { zh, en };
const fields = {
  terms: [
    "terms_s1_p1_entity",
    "terms_s4_li1",
    "terms_s4_li2",
    "terms_s4_delivery",
    "terms_s4_payment",
    "terms_s7_p2_email",
    "terms_s4_credit_rules",
    "terms_s4_refund_summary",
  ],
  privacy: [
    "privacy_s1_p1_entity",
    "privacy_s2_li4_body",
    "privacy_s3_li2_strong",
    "privacy_s4_li1",
    "privacy_s4_li2",
    "privacy_s5_li1",
    "privacy_s5_li2",
    "privacy_s6_p1_region",
    "privacy_s6_p2",
    "privacy_s7_children",
    "privacy_s7_changes",
    "privacy_s2_storage",
    "privacy_s3_optional",
    "privacy_s4_training",
    "privacy_s5_moderation",
    "privacy_s5_marketing",
    "privacy_s6_retention_ai",
    "privacy_s6_retention_logs",
    "privacy_s6_retention_support",
    "privacy_s6_retention_orders",
  ],
  refund: [
    "refund_s2_li1_window",
    "refund_s2_li2_body",
    "refund_s2_li3_body",
    "refund_s3_p1",
    "refund_s4_li2_body",
    "refund_s5_p1_email",
    "refund_s5_p2_days",
    "refund_s3_formula",
    "refund_s3_adjustment",
  ],
  aup: [
    "aup_s1_p1_entity",
    "aup_s2_p1",
    "aup_s3_li1",
    "aup_s3_li4",
    "aup_s4_p1",
    "aup_s5_p1_email",
    "aup_s5_timing",
    "aup_s6_p1",
    "aup_s6_p2",
    "aup_s7_p1",
  ],
} as const;

for (const locale of ["zh", "en"] as const) {
  for (const width of [320, 1280]) {
    for (const path of ["terms", "privacy", "refund", "aup"] as const) {
      test(`legal draft ${locale}/${path} at ${width}px`, async ({ page }) => {
        const errors: string[] = [];
        page.on("pageerror", (error) => errors.push(error.message));
        page.on("console", (message) => {
          if (/hydration|hydrating|Minified React error/i.test(message.text()))
            errors.push(message.text());
        });
        await page.route("**/api/v1/**", (route) =>
          route.fulfill({ json: { data: {} } }),
        );
        await page.setViewportSize({ width, height: 820 });
        const response = await page.goto(`/${locale}/${path}`, {
          waitUntil: "networkidle",
        });
        expect(response?.status()).toBe(200);
        const catalog = catalogs[locale];
        await expect(page.locator("h1")).toHaveText(catalog[`${path}_title`]);
        await expect(page.locator(".legal-version")).toContainText(
          LEGAL_PUBLICATION[path].version,
        );
        if (LEGAL_PUBLICATION[path].status === "draft") {
          await expect(page.locator(".legal-notice")).toBeVisible();
          await expect(page.locator(".legal-meta")).toHaveText(
            catalog.legal_draft_status,
          );
          await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
            "content",
            /noindex/,
          );
        }
        await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
          "href",
          `https://whispera.ink/${locale}/${path}`,
        );
        const body = page.locator(".legal-body");
        for (const key of fields[path])
          await expect(body).toContainText(catalog[key]);
        if (path === "privacy") {
          for (const [label, href] of [
            [
              catalog.privacy_deepseek_policy,
              "https://cdn.deepseek.com/policies/zh-CN/deepseek-privacy-policy.html",
            ],
            [
              catalog.privacy_aliyun_policy,
              "https://terms.aliyun.com/legal-agreement/terms/suit_bu1_ali_cloud/suit_bu1_ali_cloud201902141711_54837.html",
            ],
            [
              catalog.privacy_cloudflare_policy,
              "https://www.cloudflare.com/privacypolicy/",
            ],
            [
              catalog.privacy_resend_policy,
              "https://resend.com/legal/privacy-policy",
            ],
            [
              catalog.privacy_resend_regions,
              "https://resend.com/docs/dashboard/domains/regions",
            ],
          ]) {
            await expect(
              body.getByRole("link", { name: label, exact: true }),
            ).toHaveAttribute("href", href);
          }
        }
        await expect(
          body.getByRole("link", { name: catalog.legal_pancake_buyer_terms }),
        ).toHaveAttribute("href", "https://www.waffo.ai/buyer-terms");
        await expect(
          body.getByRole("link", { name: catalog.legal_pancake_privacy }),
        ).toHaveAttribute("href", "https://www.waffo.ai/privacy");
        for (const document of ["terms", "privacy", "refund", "aup"]) {
          await expect(
            page.locator(`.legal-tabs a[href="/${locale}/${document}"]`),
          ).toHaveCount(1);
        }
        await expect(
          page.locator(`.footer-links a[href="/${locale}/aup"]`),
        ).toHaveCount(1);
        expect(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= window.innerWidth + 1,
          ),
        ).toBe(true);
        expect(errors).toEqual([]);
      });
    }
  }
}
