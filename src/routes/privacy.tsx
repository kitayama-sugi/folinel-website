import { createFileRoute } from "@tanstack/react-router";
import { LegalPage } from "../features/legal/LegalPage";
import { buildSocialMeta } from "../lib/site";
import { LEGAL_PUBLICATION } from "../lib/publication";
import * as m from "../paraglide/messages.js";
import pageStyles from "../styles/pages/legal.css?url";

export const Route = createFileRoute("/privacy")({
  head: () => ({
    links: [{ rel: "stylesheet", href: pageStyles }],
    meta: buildSocialMeta({
      title: m.privacy_meta_title(),
      description: m.privacy_meta_description(),
      pathname: "/privacy",
      noIndex: LEGAL_PUBLICATION.privacy.status !== "approved",
    }),
  }),
  component: PrivacyPage,
});

function PrivacyPage() {
  return (
    <LegalPage
      title={m.privacy_title()}
      summary={m.privacy_summary()}
      active="privacy"
    >
      <section>
        <h2>{m.privacy_s1_title()}</h2>
        <p>
          {m.privacy_s1_p1_prefix()}
          <code>{m.privacy_s1_p1_entity()}</code>
          {m.privacy_s1_p1_suffix()}
        </p>
      </section>

      <section>
        <h2>{m.privacy_s2_title()}</h2>
        <ul>
          <li>
            <strong>{m.privacy_s2_li1_label()}</strong>
            {m.privacy_s2_li1_body()}
          </li>
          <li>
            <strong>{m.privacy_s2_li2_label()}</strong>
            {m.privacy_s2_li2_body()}
          </li>
          <li>
            <strong>{m.privacy_s2_li3_label()}</strong>
            {m.privacy_s2_li3_body()}
          </li>
          <li>
            <strong>{m.privacy_s2_li4_label()}</strong>
            {m.privacy_s2_li4_body()}
          </li>
        </ul>
        <p>{m.privacy_s2_storage()}</p>
      </section>

      <section>
        <h2>{m.privacy_s3_title()}</h2>
        <ul>
          <li>
            {m.privacy_s3_li1_prefix()}
            <strong>{m.privacy_s3_li1_strong()}</strong>
            {m.privacy_s3_li1_suffix()}
          </li>
          <li>
            {m.privacy_s3_li2_prefix()}
            <strong>{m.privacy_s3_li2_strong()}</strong>
            {m.privacy_s3_li2_suffix()}
          </li>
        </ul>
        <p>{m.privacy_s3_optional()}</p>
      </section>

      <section>
        <h2>{m.privacy_s4_title()}</h2>
        <p>{m.privacy_s4_p1()}</p>
        <ul>
          <li>{m.privacy_s4_li1()}</li>
          <li>{m.privacy_s4_li2()}</li>
          <li>{m.privacy_s4_training()}</li>
        </ul>
      </section>

      <section>
        <h2>{m.privacy_s5_title()}</h2>
        <p>{m.privacy_s5_p1()}</p>
        <ul>
          <li>{m.privacy_s5_li1()}</li>
          <li>{m.privacy_s5_li2()}</li>
          <li>{m.privacy_s5_li3()}</li>
          <li>{m.privacy_s5_li4()}</li>
          <li>{m.privacy_s5_moderation()}</li>
        </ul>
        <p>{m.privacy_s5_marketing()}</p>
        <h3>{m.privacy_s5_references_title()}</h3>
        <ul>
          <li>
            <a href="https://cdn.deepseek.com/policies/zh-CN/deepseek-privacy-policy.html">
              {m.privacy_deepseek_policy()}
            </a>
          </li>
          <li>
            <a href="https://terms.aliyun.com/legal-agreement/terms/suit_bu1_ali_cloud/suit_bu1_ali_cloud201902141711_54837.html">
              {m.privacy_aliyun_policy()}
            </a>
          </li>
          <li>
            <a href="https://www.cloudflare.com/privacypolicy/">
              {m.privacy_cloudflare_policy()}
            </a>
          </li>
          <li>
            <a href="https://resend.com/legal/privacy-policy">
              {m.privacy_resend_policy()}
            </a>
          </li>
          <li>
            <a href="https://resend.com/docs/dashboard/domains/regions">
              {m.privacy_resend_regions()}
            </a>
          </li>
        </ul>
      </section>

      <section>
        <h2>{m.privacy_s6_title()}</h2>
        <p>
          {m.privacy_s6_p1_prefix()}
          {m.privacy_s6_p1_region()}
          {m.privacy_s6_p1_suffix()}
        </p>
        <p>{m.privacy_s6_p2()}</p>
        <p>{m.privacy_s6_retention_ai()}</p>
        <p>{m.privacy_s6_retention_logs()}</p>
        <p>{m.privacy_s6_retention_support()}</p>
        <p>{m.privacy_s6_retention_orders()}</p>
        <p>{m.privacy_s6_incident()}</p>
      </section>

      <section>
        <h2>{m.privacy_s7_title()}</h2>
        <p>
          {m.privacy_s7_p1_prefix()}
          <code>{m.privacy_s7_p1_email()}</code>
          {m.privacy_s7_p1_suffix()}
        </p>
        <p>{m.privacy_s7_children()}</p>
        <p>{m.privacy_s7_changes()}</p>
      </section>
    </LegalPage>
  );
}
