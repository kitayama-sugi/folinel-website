import { Link } from "@tanstack/react-router";
import { ShieldCheck } from "lucide-react";
import { FaqList } from "../../components/ui/FaqList";
import { SectionHeading } from "../../components/ui/SectionHeading";
import * as m from "../../paraglide/messages.js";

export function SupportFaq() {
  const items = [
    {
      key: "parse",
      question: m.support_faq_1_q(),
      answer: m.support_faq_1_a(),
    },
    { key: "sync", question: m.support_faq_2_q(), answer: m.support_faq_2_a() },
    { key: "auth", question: m.support_faq_3_q(), answer: m.support_faq_3_a() },
    {
      key: "refund",
      question: m.support_faq_4_q(),
      answer: m.support_faq_4_a(),
    },
    {
      key: "export",
      question: m.support_faq_5_q(),
      answer: m.support_faq_5_a(),
    },
    { key: "web", question: m.support_web_q(), answer: m.support_web_a() },
    {
      key: "extension",
      question: m.support_extension_q(),
      answer: m.support_extension_a(),
    },
  ];
  return (
    <section className="support-faq" id="faq" aria-label={m.support_faq_aria()}>
      <div className="container">
        <SectionHeading
          title={m.support_faq_title()}
          description={m.support_faq_desc()}
        />
        <FaqList items={items} />
        <div className="pricing-policy-bar support-policy-bar">
          <div className="policy-bar-copy">
            <ShieldCheck size={16} aria-hidden="true" />
            <span>
              {m.support_legal_bar()}{" "}
              <Link to="/terms">{m.footer_terms()}</Link>
              {" · "}
              <Link to="/privacy">{m.footer_privacy()}</Link>
              {" · "}
              <Link to="/refund">{m.footer_refund()}</Link>
            </span>
          </div>
          <Link to="/pricing" className="membership-link">
            {m.nav_pricing()}
          </Link>
        </div>
      </div>
    </section>
  );
}
