import { ChevronDown } from "lucide-react";

export interface FaqItem {
  key: string;
  question: string;
  answer: string;
}

export function FaqList({ items }: { items: readonly FaqItem[] }) {
  return (
    <div className="faq-list">
      {items.map((item) => (
        <details key={item.key} className="faq-item">
          <summary className="faq-summary">
            <span>{item.question}</span>
            <ChevronDown size={16} aria-hidden="true" className="faq-chevron" />
          </summary>
          <p className="faq-answer">{item.answer}</p>
        </details>
      ))}
    </div>
  );
}
