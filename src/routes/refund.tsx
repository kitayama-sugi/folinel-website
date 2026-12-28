import { createFileRoute } from "@tanstack/react-router";
import { LegalPage } from "../features/legal/LegalPage";
import { buildSocialMeta } from "../lib/site";
import { LEGAL_PUBLICATION } from "../lib/publication";
import * as m from "../paraglide/messages.js";
import pageStyles from "../styles/pages/legal.css?url";

export const Route = createFileRoute("/refund")({
  head: () => ({
    links: [{ rel: "stylesheet", href: pageStyles }],
    meta: buildSocialMeta({
      title: m.refund_meta_title(),
      description: m.refund_meta_description(),
      pathname: "/refund",
      noIndex: LEGAL_PUBLICATION.refund.status !== "approved",
    }),
  }),
  component: RefundPage,
});

function RefundPage() {
  return (
    <LegalPage
      title={m.refund_title()}
      summary={m.refund_summary()}
      active="refund"
    >
      <section>
        <h2>{m.refund_s1_title()}</h2>
        <p>{m.refund_s1_p1()}</p>
      </section>

      <section>
        <h2>{m.refund_s2_title()}</h2>
        <ul>
          <li>
            <strong>{m.refund_s2_li1_label()}</strong>
            {m.refund_s2_li1_prefix()}
            {m.refund_s2_li1_window()}
            {m.refund_s2_li1_suffix()}
          </li>
          <li>
            <strong>{m.refund_s2_li2_label()}</strong>
            {m.refund_s2_li2_body()}
          </li>
          <li>
            <strong>{m.refund_s2_li3_label()}</strong>
            {m.refund_s2_li3_body()}
          </li>
        </ul>
      </section>

      <section>
        <h2>{m.refund_s3_title()}</h2>
        <p>{m.refund_s3_p1()}</p>
        <p>{m.refund_s3_formula()}</p>
        <p>{m.refund_s3_adjustment()}</p>
      </section>

      <section>
        <h2>{m.refund_s4_title()}</h2>
        <ul>
          <li>
            <strong>{m.refund_s4_li1_label()}</strong>
            {m.refund_s4_li1_body()}
          </li>
          <li>
            <strong>{m.refund_s4_li2_label()}</strong>
            {m.refund_s4_li2_body()}
          </li>
        </ul>
      </section>

      <section>
        <h2>{m.refund_s5_title()}</h2>
        <p>
          {m.refund_s5_p1_prefix()}
          <code>{m.refund_s5_p1_email()}</code>
          {m.refund_s5_p1_suffix()}
        </p>
        <ul>
          <li>{m.refund_s5_li1()}</li>
          <li>{m.refund_s5_li2()}</li>
          <li>{m.refund_s5_li3()}</li>
        </ul>
        <p>
          {m.refund_s5_p2_prefix()}
          {m.refund_s5_p2_days()}
          {m.refund_s5_p2_suffix()}
        </p>
      </section>
    </LegalPage>
  );
}
