import { BrandLogo } from "../components/BrandLogo";
import { LanguageSwitcher } from "../components/LanguageSwitcher";
import { NavAuthActions } from "../components/NavAuthActions";
import { ThemeToggle } from "../components/ThemeToggle";
import {
  isExternalActionUrl,
  usePricingCatalog,
  type AiPackKey,
} from "../lib/slots";
import * as m from "../paraglide/messages.js";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  Check,
  ChevronDown,
  Menu,
  Minus,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import { useState } from "react";

export const Route = createFileRoute("/pricing")({
  head: () => ({
    meta: [
      { title: m.pricing_meta_title() },
      {
        name: "description",
        content: m.pricing_meta_description(),
      },
    ],
  }),
  component: PricingPage,
});

type CellValue = boolean | string;

function renderCell(value: CellValue, isPro = false) {
  if (value === true) {
    return (
      <span
        className={`cmp-check ${isPro ? "cmp-check-pro" : ""}`}
        aria-label={m.pricing_cell_supported()}
      >
        <Check size={15} aria-hidden="true" />
      </span>
    );
  }
  if (value === false) {
    return (
      <span className="cmp-none" aria-label={m.pricing_cell_unsupported()}>
        <Minus size={15} aria-hidden="true" />
      </span>
    );
  }
  return (
    <span className={`cmp-text ${isPro ? "cmp-text-pro" : ""}`}>{value}</span>
  );
}

function PricingPage() {
  const [menuOpen, setMenuOpen] = useState(false);
  const pricingOverride = usePricingCatalog();

  const freePrice = pricingOverride?.free?.price ?? "¥0";
  const proPrice = pricingOverride?.pro?.price ?? "¥48";
  const proOriginalPrice =
    pricingOverride?.pro?.originalPrice === undefined
      ? m.pricing_pro_origin()
      : pricingOverride.pro.originalPrice;
  const earlyBirdActive = pricingOverride?.pro?.earlyBirdActive ?? true;
  const proCheckoutUrl = pricingOverride?.pro?.checkoutUrl ?? null;

  const freeHighlights = [
    m.pricing_free_highlight_1(),
    m.pricing_free_highlight_2(),
    m.pricing_free_highlight_3(),
    m.pricing_free_highlight_4(),
    m.pricing_free_highlight_5(),
  ];

  const proHighlights = [
    m.pricing_pro_highlight_1(),
    m.pricing_pro_highlight_2(),
    m.pricing_pro_highlight_3(),
    m.pricing_pro_highlight_4(),
    m.pricing_pro_highlight_5(),
  ];

  const comparisonGroups: Array<{
    key: string;
    title: string;
    rows: Array<{ label: string; free: CellValue; pro: CellValue }>;
  }> = [
    {
      key: "collect",
      title: m.pricing_group_collect(),
      rows: [
        {
          label: m.pricing_row_collect_count(),
          free: m.pricing_val_unlimited(),
          pro: m.pricing_val_unlimited(),
        },
        { label: m.pricing_row_local_parse(), free: true, pro: true },
        { label: m.pricing_row_organize_basic(), free: true, pro: true },
        { label: m.pricing_row_offline(), free: true, pro: true },
        { label: m.pricing_row_export(), free: true, pro: true },
      ],
    },
    {
      key: "sync",
      title: m.pricing_group_sync(),
      rows: [
        {
          label: m.pricing_row_devices(),
          free: m.pricing_val_no_limit(),
          pro: m.pricing_val_no_limit(),
        },
        { label: m.pricing_row_meta_sync(), free: true, pro: true },
        { label: m.pricing_row_local_fts(), free: true, pro: true },
        { label: m.pricing_row_cloud_backup(), free: false, pro: true },
        { label: m.pricing_row_cross_device_search(), free: false, pro: true },
      ],
    },
    {
      key: "review",
      title: m.pricing_group_review(),
      rows: [
        {
          label: m.pricing_row_daily_n(),
          free: m.pricing_val_daily_3(),
          pro: m.pricing_val_unlimited_qty(),
        },
        { label: m.pricing_row_random_review(), free: false, pro: true },
        {
          label: m.pricing_row_custom_resurface(),
          free: false,
          pro: m.pricing_val_no_limit(),
        },
        { label: m.pricing_row_smart_folder(), free: false, pro: true },
        { label: m.pricing_row_rule_engine(), free: false, pro: true },
        { label: m.pricing_row_nested_tags(), free: false, pro: true },
        { label: m.pricing_row_batch_actions(), free: false, pro: true },
      ],
    },
    {
      key: "ai",
      title: m.pricing_group_ai(),
      rows: [
        {
          label: m.pricing_row_monthly_ai(),
          free: m.pricing_val_free_points(),
          pro: m.pricing_val_pro_points(),
        },
        { label: m.pricing_row_addon_packs(), free: true, pro: true },
      ],
    },
  ];

  const basePacks: Array<{
    key: AiPackKey;
    name: string;
    price: string;
    points: string;
    unitPrice: string;
    note: string;
    featured: boolean;
  }> = [
    {
      key: "small",
      name: m.pricing_pack_small_name(),
      price: "¥6",
      points: m.pricing_pack_small_points(),
      unitPrice: m.pricing_pack_small_unit(),
      note: m.pricing_pack_small_note(),
      featured: false,
    },
    {
      key: "medium",
      name: m.pricing_pack_medium_name(),
      price: "¥18",
      points: m.pricing_pack_medium_points(),
      unitPrice: m.pricing_pack_medium_unit(),
      note: m.pricing_pack_medium_note(),
      featured: true,
    },
    {
      key: "large",
      name: m.pricing_pack_large_name(),
      price: "¥48",
      points: m.pricing_pack_large_points(),
      unitPrice: m.pricing_pack_large_unit(),
      note: m.pricing_pack_large_note(),
      featured: false,
    },
  ];

  const aiPacks = basePacks.map((pack) => {
    const override = pricingOverride?.packs?.[pack.key];
    return {
      ...pack,
      price: override?.price ?? pack.price,
      points: override?.points ?? pack.points,
      unitPrice: override?.unitPrice ?? pack.unitPrice,
      featured: override?.featured ?? pack.featured,
      checkoutUrl: override?.checkoutUrl ?? null,
    };
  });

  const aiTiers = [
    {
      key: "t1",
      range: m.pricing_tier_1_range(),
      cost: m.pricing_tier_1_cost(),
    },
    {
      key: "t2",
      range: m.pricing_tier_2_range(),
      cost: m.pricing_tier_2_cost(),
    },
    {
      key: "t3",
      range: m.pricing_tier_3_range(),
      cost: m.pricing_tier_3_cost(),
    },
    {
      key: "t4",
      range: m.pricing_tier_4_range(),
      cost: m.pricing_tier_4_cost(),
      hint: m.pricing_tier_4_hint(),
    },
  ];

  const pricingFaqs = [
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
    <div className="pricing-shell">
      <header className="nav-bar">
        <div className="nav-inner">
          <div className="nav-left">
            <BrandLogo />

            <nav
              className={`nav-links ${menuOpen ? "is-open" : ""}`}
              aria-label={m.nav_main_aria()}
            >
              <Link to="/" hash="features" onClick={() => setMenuOpen(false)}>
                {m.nav_features()}
              </Link>
              <Link to="/download" onClick={() => setMenuOpen(false)}>
                {m.nav_download()}
              </Link>
              <Link
                to="/pricing"
                className="nav-active"
                onClick={() => setMenuOpen(false)}
              >
                {m.nav_pricing()}
              </Link>

              <NavAuthActions
                className="nav-mobile-auth"
                onNavigate={() => setMenuOpen(false)}
              />
            </nav>
          </div>

          <div className="nav-right">
            <div className="nav-utilities">
              <LanguageSwitcher />
              <ThemeToggle />
            </div>

            <NavAuthActions className="nav-auth" />

            <button
              type="button"
              className="nav-toggle"
              aria-expanded={menuOpen}
              aria-label={menuOpen ? m.nav_close_aria() : m.nav_open_aria()}
              onClick={() => setMenuOpen((open) => !open)}
            >
              {menuOpen ? <X size={19} /> : <Menu size={19} />}
            </button>
          </div>
        </div>
      </header>

      <main className="pricing-main">
        <section className="pricing-hero">
          <div className="container">
            <h1>{m.pricing_hero_title()}</h1>
            <p>{m.pricing_hero_desc()}</p>
          </div>
        </section>

        <section className="pricing-tiers" aria-label={m.pricing_tiers_aria()}>
          <div className="container">
            <div className="tier-grid">
              <article className="tier-card">
                <div className="tier-top">
                  <div className="tier-name-row">
                    <h2>Free</h2>
                    <span className="tier-tag">{m.pricing_free_tag()}</span>
                  </div>
                  <p className="tier-desc">{m.pricing_free_desc()}</p>
                  <div className="tier-price-row">
                    <span className="tier-price">{freePrice}</span>
                    <span className="tier-unit">{m.pricing_free_unit()}</span>
                  </div>
                  <p className="tier-subnote">{m.pricing_free_subnote()}</p>
                </div>

                <ul className="tier-list">
                  {freeHighlights.map((item) => (
                    <li key={item}>
                      <Check size={15} aria-hidden="true" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>

                <div className="tier-foot">
                  <Link to="/register" className="cta-secondary tier-cta">
                    {m.pricing_free_cta()}
                  </Link>
                </div>
              </article>

              <article className="tier-card tier-card-pro">
                <div className="tier-top">
                  <div className="tier-name-row">
                    <h2>Pro</h2>
                    <span className="tier-tag tier-tag-pro">
                      {earlyBirdActive
                        ? m.pricing_pro_tag()
                        : m.pricing_pro_tag_standard()}
                    </span>
                  </div>
                  <p className="tier-desc">{m.pricing_pro_desc()}</p>
                  <div className="tier-price-row">
                    <span className="tier-price">{proPrice}</span>
                    <span className="tier-unit">{m.pricing_pro_unit()}</span>
                    {proOriginalPrice && (
                      <span className="tier-origin">{proOriginalPrice}</span>
                    )}
                  </div>
                  {earlyBirdActive && (
                    <p className="tier-subnote">{m.pricing_pro_subnote()}</p>
                  )}
                </div>

                <ul className="tier-list">
                  {proHighlights.map((item) => (
                    <li key={item}>
                      <Check size={15} aria-hidden="true" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>

                <div className="tier-foot">
                  {proCheckoutUrl ? (
                    <a
                      href={proCheckoutUrl}
                      className="cta-primary tier-cta"
                      target={
                        isExternalActionUrl(proCheckoutUrl)
                          ? "_blank"
                          : undefined
                      }
                      rel={
                        isExternalActionUrl(proCheckoutUrl)
                          ? "noopener noreferrer"
                          : undefined
                      }
                    >
                      {m.pricing_pro_cta()}
                    </a>
                  ) : (
                    <button
                      type="button"
                      className="cta-primary tier-cta"
                      onClick={() => {}}
                    >
                      {m.pricing_pro_cta()}
                    </button>
                  )}
                </div>
              </article>
            </div>
          </div>
        </section>

        <section
          className="pricing-compare"
          aria-label={m.pricing_compare_aria()}
        >
          <div className="container">
            <header className="pricing-section-head">
              <h2>{m.pricing_compare_title()}</h2>
              <p>{m.pricing_compare_desc()}</p>
            </header>

            <div className="compare-table-wrap">
              <table className="compare-table">
                <thead>
                  <tr>
                    <th scope="col">{m.pricing_compare_col_feature()}</th>
                    <th scope="col">Free</th>
                    <th scope="col" className="col-pro">
                      Pro
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {comparisonGroups.map((group) => (
                    <ComparisonGroupRows
                      key={group.key}
                      title={group.title}
                      rows={group.rows}
                    />
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        <section
          className="pricing-packs"
          id="ai-packs"
          aria-label={m.pricing_packs_aria()}
        >
          <div className="container">
            <header className="pricing-section-head">
              <div className="section-eyebrow">
                <Sparkles size={14} aria-hidden="true" />
                <span>{m.pricing_packs_eyebrow()}</span>
              </div>
              <h2>{m.pricing_packs_title()}</h2>
              <p>{m.pricing_packs_desc()}</p>
            </header>

            <div className="pack-grid">
              {aiPacks.map((pack) => (
                <article
                  key={pack.key}
                  className={`pack-card ${pack.featured ? "is-featured" : ""}`}
                >
                  <div className="pack-top">
                    <span className="pack-name">{pack.name}</span>
                    <span
                      className={`pack-badge ${pack.featured ? "is-featured" : ""}`}
                    >
                      {pack.note}
                    </span>
                  </div>
                  <div className="pack-price-row">
                    <strong>{pack.price}</strong>
                    <span>{pack.points}</span>
                  </div>
                  <div className="pack-meta">
                    {m.pricing_pack_unit_meta({ unitPrice: pack.unitPrice })}
                  </div>
                  {pack.checkoutUrl && (
                    <a
                      href={pack.checkoutUrl}
                      className="cta-secondary cta-sm pack-cta"
                      target={
                        isExternalActionUrl(pack.checkoutUrl)
                          ? "_blank"
                          : undefined
                      }
                      rel={
                        isExternalActionUrl(pack.checkoutUrl)
                          ? "noopener noreferrer"
                          : undefined
                      }
                    >
                      {m.pricing_pack_buy()}
                    </a>
                  )}
                </article>
              ))}
            </div>

            <div
              className="pack-notes"
              aria-label={m.pricing_pack_notes_aria()}
            >
              <span>
                <Check size={14} aria-hidden="true" />
                {m.pricing_pack_note_1()}
              </span>
              <span>
                <Check size={14} aria-hidden="true" />
                {m.pricing_pack_note_2()}
              </span>
              <span>
                <Check size={14} aria-hidden="true" />
                {m.pricing_pack_note_3()}
              </span>
            </div>
          </div>
        </section>

        <section className="pricing-rules" aria-label={m.pricing_rules_aria()}>
          <div className="container">
            <header className="pricing-section-head">
              <h2>{m.pricing_rules_title()}</h2>
              <p>{m.pricing_rules_desc()}</p>
            </header>

            <div className="rules-grid">
              <div className="rules-card">
                <h3>{m.pricing_rules_tiers_title()}</h3>
                <div className="tier-cost-list">
                  {aiTiers.map((tier) => (
                    <div key={tier.key} className="tier-cost-row">
                      <div>
                        <span>{tier.range}</span>
                        {tier.hint && <small>{tier.hint}</small>}
                      </div>
                      <strong>{tier.cost}</strong>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rules-card">
                <h3>{m.pricing_rules_extra_title()}</h3>
                <ul className="extra-rules-list">
                  <li>
                    <strong>{m.pricing_extra_translate_title()}</strong>
                    <span>{m.pricing_extra_translate_desc()}</span>
                  </li>
                  <li>
                    <strong>{m.pricing_extra_hq_title()}</strong>
                    <span>{m.pricing_extra_hq_desc()}</span>
                  </li>
                  <li>
                    <strong>{m.pricing_extra_library_title()}</strong>
                    <span>{m.pricing_extra_library_desc()}</span>
                  </li>
                  <li>
                    <strong>{m.pricing_extra_fallback_title()}</strong>
                    <span>{m.pricing_extra_fallback_desc()}</span>
                  </li>
                </ul>
              </div>
            </div>

            <div className="pricing-policy-bar">
              <div className="policy-bar-copy">
                <ShieldCheck size={16} aria-hidden="true" />
                <span>
                  {m.pricing_policy_prefix()}
                  <Link to="/terms">{m.footer_terms()}</Link>
                  {m.pricing_policy_and()}
                  <Link to="/refund">{m.footer_refund()}</Link>
                  {m.pricing_policy_suffix()}
                </span>
              </div>
              <Link to="/account" className="membership-link">
                {m.pricing_policy_account_link()}
              </Link>
            </div>
          </div>
        </section>

        <section
          className="pricing-faq"
          id="faq"
          aria-label={m.pricing_faq_aria()}
        >
          <div className="container">
            <header className="pricing-section-head">
              <h2>{m.pricing_faq_title()}</h2>
              <p>{m.pricing_faq_desc()}</p>
            </header>

            <div className="faq-list">
              {pricingFaqs.map((item) => (
                <details key={item.key} className="faq-item">
                  <summary className="faq-summary">
                    <span>{item.question}</span>
                    <ChevronDown
                      size={16}
                      aria-hidden="true"
                      className="faq-chevron"
                    />
                  </summary>
                  <p className="faq-answer">{item.answer}</p>
                </details>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="footer-bar">
        <div className="container footer-inner">
          <div className="footer-left">
            <BrandLogo size="footer" />
            <span className="footer-copy">© 2026 Lateron</span>
          </div>

          <nav className="footer-links" aria-label={m.footer_links_aria()}>
            <Link to="/terms">{m.footer_terms()}</Link>
            <Link to="/privacy">{m.footer_privacy()}</Link>
            <Link to="/refund">{m.footer_refund()}</Link>
            <button type="button" className="footer-contact-btn">
              {m.footer_contact()}
            </button>
          </nav>
        </div>
      </footer>
    </div>
  );
}

function ComparisonGroupRows({
  title,
  rows,
}: {
  title: string;
  rows: Array<{ label: string; free: CellValue; pro: CellValue }>;
}) {
  return (
    <>
      <tr className="compare-group-row">
        <th colSpan={3} scope="colgroup">
          {title}
        </th>
      </tr>
      {rows.map((row) => (
        <tr key={row.label}>
          <td>{row.label}</td>
          <td>{renderCell(row.free)}</td>
          <td className="col-pro">{renderCell(row.pro, true)}</td>
        </tr>
      ))}
    </>
  );
}
