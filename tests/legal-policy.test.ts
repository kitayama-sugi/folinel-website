import { describe, expect, test } from "bun:test";
import zh from "../messages/zh.json";
import en from "../messages/en.json";
import { publicationIssues } from "../scripts/check-release";
import {
  COMMERCIAL_PUBLICATION,
  LEGAL_PUBLICATION,
} from "../src/lib/publication";
import { SITE_CONFIG } from "../src/lib/site";

const catalogs = { zh, en };
const placeholder = /\[(?:待填写|TBD)[^\]]*\]/;
const guide = await Bun.file(
  new URL("../docs/legal-policy-fill-guide.md", import.meta.url),
).text();

for (const [locale, catalog] of Object.entries(catalogs)) {
  describe(`personal-operator policy: ${locale}`, () => {
    test("memberships and separate AI packs are non-recurring", () => {
      if (locale === "zh") {
        expect(catalog.terms_s4_li1).toContain("月会员和年会员");
        expect(catalog.terms_s4_li1).toContain("一次性付款");
        expect(catalog.terms_s4_li1).toContain("会员到期后不会自动扣款");
        expect(catalog.terms_s4_li2).toContain("AI 额度包独立销售");
        expect(catalog.terms_s4_li2).toContain("不自动续购或自动充值");
        expect(catalog.refund_s2_li3_body).toContain("无需取消续费");
      } else {
        expect(catalog.terms_s4_li1).toContain("Monthly and annual");
        expect(catalog.terms_s4_li1).toContain("one-time purchases");
        expect(catalog.terms_s4_li1).toContain("not auto-renewing");
        expect(catalog.terms_s4_li2).toContain("sold separately");
        expect(catalog.terms_s4_li2).toContain(
          "no automatic repurchase or top-up",
        );
        expect(catalog.refund_s2_li3_body).toContain("no renewal to cancel");
      }
      const refund = Object.entries(catalog)
        .filter(([key]) => key.startsWith("refund_"))
        .map(([, value]) => value)
        .join("\n");
      expect(refund).not.toMatch(
        /App Store|Google Play|周期性订阅|recurring subscriptions/i,
      );
    });

    test("the individual operator and contact remain consistent across policies", () => {
      expect(catalog.terms_s1_p1_entity).toBe(catalog.privacy_s1_p1_entity);
      expect(catalog.terms_s7_p2_email).toBe(catalog.privacy_s7_p1_email);
      expect(catalog.terms_s7_p2_email).toBe(catalog.refund_s5_p1_email);
      expect(catalog.terms_s1_p1_entity).toBe(catalog.aup_s1_p1_entity);
      expect(catalog.terms_s7_p2_email).toBe(catalog.aup_s5_p1_email);
      expect(catalog.terms_s1_p1_suffix).toContain("https://whispera.ink");
      expect(catalog.terms_s1_p1_suffix).toContain("https://read.whispera.ink");
      expect(catalog.privacy_s1_p1_suffix).toContain(
        "https://read.whispera.ink",
      );
      expect(catalog.terms_s4_payment).toContain("Merchant of Record");
      expect(catalog.privacy_s5_li3).toContain("Waffo.com Limited");
    });

    test("platform application rights are not an unconditional refund guarantee", () => {
      expect(catalog.refund_s4_li2_body).toContain("120");
      expect(catalog.refund_s4_li2_body).toMatch(
        /并非 120 天无条件退款|not an unconditional 120-day/,
      );
      expect(catalog.refund_s2_li1_suffix).toMatch(
        /不限制法定或支付平台|not statutory or payment-platform/,
      );
    });

    test("refund guarantees have explicit periods, calculations and order scope", () => {
      expect(catalog.refund_s2_li1_window).toMatch(
        /7 (?:个自然日|calendar days)/,
      );
      expect(catalog.refund_s2_li1_window).toMatch(
        /每笔会员订单|each membership order/,
      );
      expect(catalog.refund_s2_li1_window).not.toMatch(placeholder);
      expect(catalog.refund_s2_li2_body).toMatch(/全额退款|full refund/);
      expect(catalog.refund_s2_li2_body).toMatch(
        /已消耗部分不另行扣费|consumed included credits incur no additional deduction/i,
      );
      expect(catalog.refund_s3_p1).toMatch(/7 (?:个自然日|calendar days)/);
      expect(catalog.refund_s3_formula).toMatch(/×.*÷/);
      expect(catalog.refund_s3_formula).toMatch(/赠送额度|Promotional credits/);
      expect(catalog.refund_s3_adjustment).toMatch(/其他订单|other orders/);
      expect(catalog.refund_s5_p2_days).toBe(
        locale === "zh" ? "2 个工作日" : "2 business days",
      );
      expect(catalog.terms_s4_refund_summary).toMatch(
        /7 (?:个自然日|calendar days)/,
      );
    });

    test("AI policy preserves lawful reading, appeals and non-excludable rights", () => {
      expect(catalog.aup_s1_p1_suffix).toMatch(
        /全部阅读库|entire reading library/,
      );
      expect(catalog.aup_s2_p1).toMatch(/研究|research/);
      expect(catalog.aup_s3_li1).toMatch(/未成年|minor/);
      expect(catalog.aup_s3_li4).toMatch(/冒用|Impersonation/);
      expect(catalog.aup_s4_p1).toMatch(/人工复核|human review/);
      expect(catalog.aup_s4_p1).toMatch(
        /没有自动输入／输出审核|without automated input\/output moderation/,
      );
      expect(catalog.aup_s5_p1_suffix).toMatch(/访问令牌|access tokens/);
      expect(catalog.aup_s6_p1).toMatch(/申诉|appeals/i);
      expect(catalog.aup_s6_p2).toMatch(
        /法定或平台退款权利|statutory or platform refund rights/,
      );
      expect(catalog.privacy_s5_moderation).toMatch(/人工复核|human review/);
      expect(catalog.privacy_s5_moderation).not.toMatch(placeholder);
    });

    test("confirmed identity, age, contact and credit rules are filled", () => {
      expect(catalog.terms_s1_p1_entity).toContain("丁示例");
      expect(catalog.terms_s1_p1_entity).not.toMatch(placeholder);
      expect(catalog.terms_s7_p2_email).toBe(SITE_CONFIG.supportEmail);
      expect(catalog.terms_s2_li3).toContain("18");
      expect(catalog.terms_s2_li3).not.toMatch(placeholder);
      expect(catalog.terms_s7_p2_law).toMatch(
        /中国大陆法律|mainland Chinese law/,
      );
      expect(catalog.terms_s7_p2_law).toMatch(/不是.*前提|not a prerequisite/);
      expect(catalog.terms_s4_delivery).toContain("24");
      expect(catalog.terms_s4_credit_rules).toMatch(
        /活动赠送额度优先.*会员附带额度.*独立购买额度|promotional credits first.*membership-included credits next.*separately purchased credits last/,
      );
      expect(catalog.terms_s4_credit_rules).toMatch(
        /开通日起算|measured from activation/,
      );
      expect(catalog.terms_s4_credit_rules).toMatch(
        /无时间有效期限制|no time-based expiry/,
      );
    });

    test("AI paths, provider regions and deletion commitments are not conflated", () => {
      expect(catalog.privacy_s4_li1).toContain("DeepSeek");
      expect(catalog.privacy_s4_li1).toMatch(placeholder);
      expect(catalog.privacy_s4_li2).toMatch(
        /不经 Lateron 服务器中转|without passing through Lateron's server/,
      );
      expect(catalog.privacy_s4_li2).toMatch(
        /保存在用户设备本地|stay on the user's device/,
      );
      expect(catalog.privacy_s3_li2_strong).toMatch(
        /不上传至 Lateron 服务器|not uploaded to Lateron's servers/,
      );
      expect(catalog.privacy_s4_training).toMatch(
        /不将.*用于模型训练|does not use.*for model training/,
      );
      expect(catalog.privacy_s5_li1).toMatch(/东京|Tokyo/);
      expect(catalog.privacy_s5_li1).toMatch(
        /存储在美国|stored in the United States/,
      );
      expect(catalog.privacy_s6_p1_region).toMatch(/青岛|Qingdao/);
      expect(catalog.privacy_s6_p2).toMatch(/7 个自然日|7-calendar-day/);
      expect(catalog.privacy_s6_p2).toMatch(/30 天|30 days/);
      expect(catalog.privacy_s6_retention_ai).toContain("90");
      expect(catalog.privacy_s6_retention_logs).toContain("14");
      expect(catalog.privacy_s6_retention_logs).toContain("180");
      expect(catalog.privacy_s6_retention_logs).toMatch(
        /不少于六个月|at least six months/,
      );
      expect(catalog.privacy_s6_retention_orders).toMatch(
        /仍可能关联账号或个人|may still link to an account or person/,
      );
      expect(catalog.privacy_s6_retention_orders).toMatch(
        /不等同于匿名化|not equivalent to anonymization/,
      );
      for (const value of [
        catalog.privacy_s7_p1_suffix,
        catalog.aup_s5_timing,
      ]) {
        expect(value).toMatch(/3 个工作日|3 business days/);
        expect(value).toMatch(/15 个工作日|15 business days/);
      }
    });

    test("confirmed sync, tracking, retention and human-only actions are filled", () => {
      for (const value of [
        catalog.privacy_s2_li4_body,
        catalog.privacy_s2_storage,
        catalog.privacy_s3_optional,
        catalog.privacy_s6_retention_orders,
        catalog.aup_s6_p1,
      ])
        expect(value).not.toMatch(placeholder);
      expect(catalog.privacy_s2_storage).toMatch(/SSE.*HTTP/);
      expect(catalog.privacy_s2_storage).toMatch(
        /不随上述同步上传|not uploaded through this sync/,
      );
      expect(catalog.privacy_s2_li4_body).toMatch(
        /没有其他日志字段|no other log fields/,
      );
      expect(catalog.privacy_s3_optional).toMatch(
        /不使用第三方统计脚本、广告追踪|no third-party analytics scripts, advertising trackers/,
      );
      expect(catalog.privacy_s4_training).toMatch(
        /不额外记录官方 AI 转发请求或响应|does not additionally record official AI forwarding requests or responses/,
      );
      expect(catalog.privacy_s4_training).toMatch(/90 天|90-day/);
      expect(catalog.privacy_s6_retention_orders).toMatch(
        /较晚之日起 3 年|3 years from the latest/,
      );
      expect(catalog.privacy_s6_retention_orders).toMatch(
        /不可逆的匿名化|irreversibly anonymized/,
      );
      for (const value of [catalog.aup_s6_p1, catalog.terms_s5_outro]) {
        expect(value).toMatch(/邮件|email/);
        expect(value).toMatch(/警告|warning/);
        expect(value).toMatch(/人工复核|human review/);
        expect(value).toMatch(
          /不宣称.*具备|do not claim.*(?:have|restrictions)/,
        );
      }
      expect(catalog.privacy_s5_li2).toContain("Workers Assets");
      expect(catalog.privacy_s5_li2).toContain("60");
      expect(catalog.privacy_s5_li2).toMatch(
        /仅说明本官网配置|only the website configuration/,
      );
    });

    test("every unfinished policy field is documented and rejected by the gate", () => {
      const issues = publicationIssues({
        legal: LEGAL_PUBLICATION,
        commercial: COMMERCIAL_PUBLICATION,
        catalogs: { [locale]: catalog },
        pricingHtml: {
          [locale]: '<main><div class="pricing-pending">Pending</div></main>',
        },
      });
      for (const [key, value] of Object.entries(catalog)) {
        if (
          !/^(terms|privacy|refund|aup)_/.test(key) ||
          !placeholder.test(value)
        )
          continue;
        expect(guide, key).toContain(`\`${key}\``);
        expect(issues).toContain(
          `${locale}.${key}: unresolved publication placeholder`,
        );
      }
    });
  });
}

test("unfinished fields have matching keys in both languages", () => {
  const keys = (catalog: Record<string, string>) =>
    Object.entries(catalog)
      .filter(
        ([key, value]) =>
          !key.startsWith("legal_draft_") && placeholder.test(value),
      )
      .map(([key]) => key)
      .sort();
  expect(keys(zh)).toEqual(keys(en));
  expect(keys(zh)).toEqual([
    "privacy_s4_li1",
    "privacy_s5_li2",
    "privacy_s6_p1_suffix",
  ]);
});

test("all legal messages, including inline placeholders, are rendered by a policy page", async () => {
  const sources = await Promise.all(
    [
      "src/routes/terms.tsx",
      "src/routes/privacy.tsx",
      "src/routes/refund.tsx",
      "src/routes/aup.tsx",
      "src/features/legal/LegalPage.tsx",
    ].map((path) => Bun.file(new URL(`../${path}`, import.meta.url)).text()),
  );
  for (const key of Object.keys(zh).filter((key) =>
    /^(terms|privacy|refund|aup|legal)_/.test(key),
  )) {
    expect(sources.join("\n"), key).toContain(`m.${key}(`);
  }
});

test("AI policy stays draft, is routable, and is linked from terms and footer", async () => {
  expect(LEGAL_PUBLICATION.aup).toEqual({
    status: "draft",
    revisedAt: null,
    version: "1.0",
  });
  const config = await Bun.file(
    new URL("../src/lib/siteConfig.ts", import.meta.url),
  ).text();
  expect(config).toContain('"/aup"');
  for (const path of [
    "src/components/layout/SiteFooter.tsx",
    "src/routes/terms.tsx",
  ])
    expect(
      await Bun.file(new URL(`../${path}`, import.meta.url)).text(),
    ).toContain('<Link to="/aup">');
  const issues = publicationIssues({
    legal: LEGAL_PUBLICATION,
    commercial: COMMERCIAL_PUBLICATION,
    catalogs: {},
    pricingHtml: {},
  });
  expect(issues).toContain("aup: legal review has not been approved");
  expect(issues).toContain("aup: verified revision date is missing or invalid");
});
