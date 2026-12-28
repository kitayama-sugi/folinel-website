import { createFileRoute, Link } from "@tanstack/react-router";
import { LegalPage } from "../features/legal/LegalPage";
import { buildSocialMeta } from "../lib/site";
import { LEGAL_PUBLICATION } from "../lib/publication";
import * as m from "../paraglide/messages.js";
import pageStyles from "../styles/pages/legal.css?url";

export const Route = createFileRoute("/terms")({
  head: () => ({
    links: [{ rel: "stylesheet", href: pageStyles }],
    meta: buildSocialMeta({
      title: m.terms_meta_title(),
      description: m.terms_meta_description(),
      pathname: "/terms",
      noIndex: LEGAL_PUBLICATION.terms.status !== "approved",
    }),
  }),
  component: TermsPage,
});

function TermsPage() {
  return (
    <LegalPage
      title={m.terms_title()}
      summary={m.terms_summary()}
      active="terms"
    >
      <section>
        <h2>{m.terms_s1_title()}</h2>
        <p>
          {m.terms_s1_p1_prefix()}
          <code>{m.terms_s1_p1_entity()}</code>
          {m.terms_s1_p1_suffix()}
        </p>
        <p>
          {m.terms_s1_p2_prefix()}
          <Link to="/privacy">{m.footer_privacy()}</Link>
          {m.terms_s1_p2_mid()}
          <Link to="/refund">{m.footer_refund()}</Link>
          {m.terms_s1_p2_suffix()}
        </p>
      </section>

      <section>
        <h2>{m.terms_s2_title()}</h2>
        <ul>
          <li>{m.terms_s2_li1()}</li>
          <li>{m.terms_s2_li2()}</li>
          <li>{m.terms_s2_li3()}</li>
          <li>{m.terms_s2_li4()}</li>
        </ul>
      </section>

      <section>
        <h2>{m.terms_s3_title()}</h2>
        <ul>
          <li>{m.terms_s3_li1()}</li>
          <li>{m.terms_s3_li2()}</li>
          <li>{m.terms_s3_li3()}</li>
          <li>{m.terms_s3_li4()}</li>
        </ul>
      </section>

      <section>
        <h2>{m.terms_s4_title()}</h2>
        <ul>
          <li>{m.terms_s4_li1()}</li>
          <li>{m.terms_s4_li2()}</li>
          <li>{m.terms_s4_credit_rules()}</li>
          <li>
            {m.terms_s4_li3_prefix()}
            <Link to="/refund">{m.footer_refund()}</Link>
            {m.terms_s4_li3_suffix()}
          </li>
        </ul>
        <p>{m.terms_s4_delivery()}</p>
        <p>{m.terms_s4_payment()}</p>
        <p>{m.terms_s4_refund_summary()}</p>
      </section>

      <section>
        <h2>{m.terms_s5_title()}</h2>
        <p>{m.terms_s5_intro()}</p>
        <ul>
          <li>{m.terms_s5_li1()}</li>
          <li>{m.terms_s5_li2()}</li>
          <li>{m.terms_s5_li3()}</li>
        </ul>
        <p>{m.terms_s5_outro()}</p>
        <p>
          {m.terms_s5_aup_prefix()}
          <Link to="/aup">{m.footer_aup()}</Link>
          {m.terms_s5_aup_suffix()}
        </p>
      </section>

      <section>
        <h2>{m.terms_s6_title()}</h2>
        <ul>
          <li>{m.terms_s6_li1()}</li>
          <li>{m.terms_s6_li2()}</li>
          <li>{m.terms_s6_li3()}</li>
        </ul>
      </section>

      <section>
        <h2>{m.terms_s7_title()}</h2>
        <p>{m.terms_s7_p1()}</p>
        <p>
          {m.terms_s7_p2_prefix()}
          {m.terms_s7_p2_law()}
          {m.terms_s7_p2_mid()}
          <code>{m.terms_s7_p2_email()}</code>
          {m.terms_s7_p2_suffix()}
        </p>
      </section>
    </LegalPage>
  );
}
