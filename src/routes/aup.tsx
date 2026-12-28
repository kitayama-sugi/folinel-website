import { createFileRoute, Link } from "@tanstack/react-router";
import { LegalPage } from "../features/legal/LegalPage";
import { LEGAL_PUBLICATION } from "../lib/publication";
import { buildSocialMeta } from "../lib/site";
import * as m from "../paraglide/messages.js";
import pageStyles from "../styles/pages/legal.css?url";

export const Route = createFileRoute("/aup")({
  head: () => ({
    links: [{ rel: "stylesheet", href: pageStyles }],
    meta: buildSocialMeta({
      title: m.aup_meta_title(),
      description: m.aup_meta_description(),
      pathname: "/aup",
      noIndex: LEGAL_PUBLICATION.aup.status !== "approved",
    }),
  }),
  component: AcceptableUsePage,
});

function AcceptableUsePage() {
  return (
    <LegalPage title={m.aup_title()} summary={m.aup_summary()} active="aup">
      <section>
        <h2>{m.aup_s1_title()}</h2>
        <p>
          {m.aup_s1_p1_prefix()}
          <code>{m.aup_s1_p1_entity()}</code>
          {m.aup_s1_p1_suffix()}
        </p>
        <p>
          {m.aup_s1_links_prefix()}
          <Link to="/terms">{m.footer_terms()}</Link>
          {m.aup_s1_links_mid()}
          <Link to="/privacy">{m.footer_privacy()}</Link>
          {m.aup_s1_links_mid()}
          <Link to="/refund">{m.footer_refund()}</Link>
          {m.aup_s1_links_suffix()}
        </p>
      </section>

      <section>
        <h2>{m.aup_s2_title()}</h2>
        <p>{m.aup_s2_p1()}</p>
      </section>

      <section>
        <h2>{m.aup_s3_title()}</h2>
        <p>{m.aup_s3_intro()}</p>
        <ul>
          <li>{m.aup_s3_li1()}</li>
          <li>{m.aup_s3_li2()}</li>
          <li>{m.aup_s3_li3()}</li>
          <li>{m.aup_s3_li4()}</li>
          <li>{m.aup_s3_li5()}</li>
          <li>{m.aup_s3_li6()}</li>
          <li>{m.aup_s3_li7()}</li>
        </ul>
      </section>

      <section>
        <h2>{m.aup_s4_title()}</h2>
        <p>{m.aup_s4_p1()}</p>
        <p>{m.aup_s4_p2()}</p>
      </section>

      <section>
        <h2>{m.aup_s5_title()}</h2>
        <p>
          {m.aup_s5_p1_prefix()}
          <code>{m.aup_s5_p1_email()}</code>
          {m.aup_s5_p1_suffix()}
        </p>
        <p>{m.aup_s5_timing()}</p>
      </section>

      <section>
        <h2>{m.aup_s6_title()}</h2>
        <p>{m.aup_s6_p1()}</p>
        <p>{m.aup_s6_p2()}</p>
      </section>

      <section>
        <h2>{m.aup_s7_title()}</h2>
        <p>{m.aup_s7_p1()}</p>
      </section>
    </LegalPage>
  );
}
