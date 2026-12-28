import * as m from "../../paraglide/messages.js";

export function ComparisonTable() {
  const rows = [
    { key: "membership", label: m.pricing_review_membership() },
    { key: "ai", label: m.pricing_review_ai() },
    { key: "payment", label: m.pricing_review_payment() },
  ];
  return (
    <section
      className="pricing-compare"
      aria-label={m.pricing_review_caption()}
    >
      <div className="container">
        <div className="compare-table-wrap">
          <table className="compare-table">
            <caption>{m.pricing_review_caption()}</caption>
            <thead>
              <tr>
                <th scope="col">{m.pricing_review_item()}</th>
                <th scope="col">{m.pricing_review_status()}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.key}>
                  <th scope="row">{row.label}</th>
                  <td>{m.pricing_review_pending()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
