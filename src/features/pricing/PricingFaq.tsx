import { FaqList } from "../../components/ui/FaqList";
import { SectionHeading } from "../../components/ui/SectionHeading";
import * as m from "../../paraglide/messages.js";

export function PricingFaq() {
  const items = [
    {
      key: "expiry",
      question: m.pricing_faq_1_q(),
      answer: m.pricing_faq_1_a(),
    },
    {
      key: "ai_order",
      question: m.pricing_faq_2_q(),
      answer: m.pricing_faq_2_a(),
    },
    {
      key: "local_parse",
      question: m.pricing_faq_3_q(),
      answer: m.pricing_faq_3_a(),
    },
    {
      key: "devices",
      question: m.pricing_faq_4_q(),
      answer: m.pricing_faq_4_a(),
    },
    {
      key: "redeem_refund",
      question: m.pricing_faq_5_q(),
      answer: m.pricing_faq_5_a(),
    },
  ];
  return (
    <section className="pricing-faq" id="faq" aria-label={m.pricing_faq_aria()}>
      <div className="container">
        <SectionHeading
          title={m.pricing_faq_title()}
          description={m.pricing_faq_desc()}
        />
        <FaqList items={items} />
      </div>
    </section>
  );
}
