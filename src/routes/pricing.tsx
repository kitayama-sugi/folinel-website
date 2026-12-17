import { useConfig } from "../features/status/probes";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Check, Menu, Minus, ShieldCheck, Sparkles, X } from "lucide-react";
import { useState } from "react";

export const Route = createFileRoute("/pricing")({
  head: () => ({
    meta: [
      { title: "定价方案 · Lateron" },
      {
        name: "description",
        content: "Lateron 免费版、Pro 会员与 AI 点数包方案及计费规则说明。",
      },
    ],
  }),
  component: PricingPage,
});

const FREE_HIGHLIGHTS = [
  "收藏数量不限，客户端本地解析并保存 Markdown",
  "本地全文搜索（FTS5）、离线阅读与 md / json 导出",
  "文件夹、标签、划线与想法完整可用",
  "不限设备数量，支持元数据多端同步",
  "「今日 N 篇」每日 3 篇 · 每月赠送 30 点 AI 额度",
];

const PRO_HIGHLIGHTS = [
  "包含 Free 全部本地与基础能力",
  "全文云端备份与跨设备全文搜索",
  "「今日 N 篇」不限量、随机回访与自定义定时重推",
  "智能文件夹、规则引擎、层级标签与批量操作",
  "每月赠送 800 点 AI 额度（优先消耗当月额度）",
];

type CellValue = boolean | string;

const COMPARISON_GROUPS: Array<{
  title: string;
  rows: Array<{ label: string; free: CellValue; pro: CellValue }>;
}> = [
  {
    title: "收藏与阅读",
    rows: [
      { label: "收藏数量", free: "无限", pro: "无限" },
      { label: "客户端解析正文 / 本地存 Markdown", free: true, pro: true },
      { label: "文件夹 / 标签 / 划线 / 想法", free: true, pro: true },
      { label: "离线阅读", free: true, pro: true },
      { label: "导出（Markdown / JSON）", free: true, pro: true },
    ],
  },
  {
    title: "同步与检索",
    rows: [
      { label: "多端设备数量", free: "不限", pro: "不限" },
      { label: "元数据多端同步", free: true, pro: true },
      { label: "本地全文搜索（FTS5）", free: true, pro: true },
      { label: "全文云端备份", free: false, pro: true },
      { label: "跨设备全文搜索", free: false, pro: true },
    ],
  },
  {
    title: "回顾与整理",
    rows: [
      { label: "「今日 N 篇」", free: "3 篇 / 天", pro: "无限量" },
      { label: "随机回访", free: false, pro: true },
      { label: "自定义定时重推", free: false, pro: "不限" },
      { label: "智能文件夹（保存搜索条件）", free: false, pro: true },
      { label: "规则引擎（自动打标 / 自动重推）", free: false, pro: true },
      { label: "层级标签", free: false, pro: true },
      { label: "批量操作", free: false, pro: true },
    ],
  },
  {
    title: "AI 阅读助手",
    rows: [
      { label: "每月赠送 AI 点数", free: "30 点 / 月", pro: "800 点 / 月" },
      { label: "按需购买 AI 点数包", free: true, pro: true },
    ],
  },
];

const AI_PACKS = [
  {
    name: "小包",
    price: "¥6",
    points: "100 点",
    unitPrice: "¥0.06 / 点",
    note: "轻量应急",
    featured: false,
  },
  {
    name: "中包",
    price: "¥18",
    points: "450 点",
    unitPrice: "¥0.04 / 点",
    note: "性价比主推",
    featured: true,
  },
  {
    name: "大包",
    price: "¥48",
    points: "1,400 点",
    unitPrice: "¥0.034 / 点",
    note: "适合重度用户",
    featured: false,
  },
];

const AI_TIERS = [
  { range: "≤ 2,000 字", cost: "1 点" },
  { range: "2,001 – 6,000 字", cost: "2 点" },
  { range: "6,001 – 15,000 字", cost: "3 点" },
  { range: "> 15,000 字", cost: "4 点", hint: "输入截断至 3 万字" },
];

function renderCell(value: CellValue, isPro = false) {
  if (value === true) {
    return (
      <span
        className={`cmp-check ${isPro ? "cmp-check-pro" : ""}`}
        aria-label="支持"
      >
        <Check size={15} aria-hidden="true" />
      </span>
    );
  }
  if (value === false) {
    return (
      <span className="cmp-none" aria-label="不支持">
        <Minus size={15} aria-hidden="true" />
      </span>
    );
  }
  return (
    <span className={`cmp-text ${isPro ? "cmp-text-pro" : ""}`}>{value}</span>
  );
}

function PricingPage() {
  const showStatus = useConfig().data?.page !== false;
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <div className="pricing-shell">
      <header className="nav-bar">
        <div className="nav-inner">
          <Link to="/" className="brand-mark" aria-label="Lateron 首页">
            <img src="/images/lateron-mark.svg" alt="" width={22} height={22} />
            <span>Lateron</span>
          </Link>

          <nav
            className={`nav-links ${menuOpen ? "is-open" : ""}`}
            aria-label="主导航"
          >
            <Link to="/" hash="features" onClick={() => setMenuOpen(false)}>
              功能
            </Link>
            <Link
              to="/pricing"
              className="nav-active"
              onClick={() => setMenuOpen(false)}
            >
              定价
            </Link>
            {showStatus && (
              <Link to="/status" onClick={() => setMenuOpen(false)}>
                服务状态
              </Link>
            )}

            <div className="nav-auth">
              <Link
                to="/login"
                className="nav-login-btn"
                onClick={() => setMenuOpen(false)}
              >
                登录
              </Link>
              <Link
                to="/register"
                className="nav-signup-btn"
                onClick={() => setMenuOpen(false)}
              >
                注册
              </Link>
            </div>
          </nav>

          <button
            type="button"
            className="nav-toggle"
            aria-expanded={menuOpen}
            aria-label={menuOpen ? "关闭导航" : "打开导航"}
            onClick={() => setMenuOpen((open) => !open)}
          >
            {menuOpen ? <X size={19} /> : <Menu size={19} />}
          </button>
        </div>
      </header>

      <main className="pricing-main">
        <section className="pricing-hero">
          <div className="container">
            <span className="pricing-draft-pill">
              方案预览 · 支付与点数包购买尚未开放
            </span>
            <h1>简单透明的定价</h1>
            <p>
              核心本地收藏、阅读与同步免费开放；按需升级 Pro，或按实际用量补充
              AI 点数包。
            </p>
          </div>
        </section>

        <section className="pricing-tiers" aria-label="会员方案">
          <div className="container">
            <div className="tier-grid">
              <article className="tier-card">
                <div className="tier-top">
                  <div className="tier-name-row">
                    <h2>Free</h2>
                    <span className="tier-tag">基础版</span>
                  </div>
                  <p className="tier-desc">
                    满足日常社交媒体解析、离线阅读与多端元数据同步。
                  </p>
                  <div className="tier-price-row">
                    <span className="tier-price">¥0</span>
                    <span className="tier-unit">永久免费</span>
                  </div>
                  <p className="tier-subnote">无需绑卡，注册即可使用</p>
                </div>

                <ul className="tier-list">
                  {FREE_HIGHLIGHTS.map((item) => (
                    <li key={item}>
                      <Check size={15} aria-hidden="true" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>

                <div className="tier-foot">
                  <Link to="/register" className="cta-secondary tier-cta">
                    注册免费账号
                  </Link>
                </div>
              </article>

              <article className="tier-card tier-card-pro">
                <div className="tier-top">
                  <div className="tier-name-row">
                    <h2>Pro</h2>
                    <span className="tier-tag tier-tag-pro">主推 · 早鸟价</span>
                  </div>
                  <p className="tier-desc">
                    面向重度收藏与知识整理，提供全文云端备份、回访重推与高额 AI
                    点数。
                  </p>
                  <div className="tier-price-row">
                    <span className="tier-price">¥48</span>
                    <span className="tier-unit">/ 年</span>
                    <span className="tier-origin">原价 ¥68/年</span>
                  </div>
                  <p className="tier-subnote">
                    早鸟优惠：前 200 名，或首发 30 天内享 ¥48/年
                  </p>
                </div>

                <ul className="tier-list">
                  {PRO_HIGHLIGHTS.map((item) => (
                    <li key={item}>
                      <Check size={15} aria-hidden="true" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>

                <div className="tier-foot">
                  <button
                    type="button"
                    className="cta-primary tier-cta"
                    disabled
                  >
                    在线订阅尚未开放
                  </button>
                </div>
              </article>
            </div>
          </div>
        </section>

        <section className="pricing-compare" aria-label="功能详细对比">
          <div className="container">
            <header className="pricing-section-head">
              <h2>功能对比</h2>
              <p>
                本地基础能力不设限，付费集中在云端备份、回看整理与 AI 额度。
              </p>
            </header>

            <div className="compare-table-wrap">
              <table className="compare-table">
                <thead>
                  <tr>
                    <th scope="col">功能</th>
                    <th scope="col">Free</th>
                    <th scope="col" className="col-pro">
                      Pro
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {COMPARISON_GROUPS.map((group) => (
                    <ComparisonGroupRows
                      key={group.title}
                      title={group.title}
                      rows={group.rows}
                    />
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        <section className="pricing-packs" id="ai-packs" aria-label="AI 点数包">
          <div className="container">
            <header className="pricing-section-head">
              <div className="section-eyebrow">
                <Sparkles size={14} aria-hidden="true" />
                <span>按需加购</span>
              </div>
              <h2>AI 点数包</h2>
              <p>
                当月赠送额度用完后可随时加购，不绑定订阅，Free 与 Pro
                用户均可购买。
              </p>
            </header>

            <div className="pack-grid">
              {AI_PACKS.map((pack) => (
                <article
                  key={pack.name}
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
                  <div className="pack-meta">单点约 {pack.unitPrice}</div>
                </article>
              ))}
            </div>

            <div className="pack-notes" aria-label="点数包使用规则">
              <span>
                <Check size={14} aria-hidden="true" />
                有效期 12 个月
              </span>
              <span>
                <Check size={14} aria-hidden="true" />
                优先消耗当月额度，再消耗点数包
              </span>
              <span>
                <Check size={14} aria-hidden="true" />
                请求失败不扣点
              </span>
            </div>
          </div>
        </section>

        <section className="pricing-rules" aria-label="AI 计费规则">
          <div className="container">
            <header className="pricing-section-head">
              <h2>AI 计费规则</h2>
              <p>按文章字数分档计费，消耗透明可控。</p>
            </header>

            <div className="rules-grid">
              <div className="rules-card">
                <h3>单篇动作阶梯（摘要 / 总结 / 解读 / 问答）</h3>
                <div className="tier-cost-list">
                  {AI_TIERS.map((tier) => (
                    <div key={tier.range} className="tier-cost-row">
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
                <h3>附加规则</h3>
                <ul className="extra-rules-list">
                  <li>
                    <strong>全文翻译</strong>
                    <span>在对应字数阶梯基础上 +2 点</span>
                  </li>
                  <li>
                    <strong>高质量模式</strong>
                    <span>对应操作点数 ×1.5（四舍五入取整）</span>
                  </li>
                  <li>
                    <strong>全库 / 跨文章操作</strong>
                    <span>按涉及篇数累加，单次封顶 30 点，执行前二次确认</span>
                  </li>
                  <li>
                    <strong>异常保障</strong>
                    <span>模型超时或调用失败不扣除任何点数</span>
                  </li>
                </ul>
              </div>
            </div>

            <div className="pricing-policy-bar">
              <div className="policy-bar-copy">
                <ShieldCheck size={16} aria-hidden="true" />
                <span>
                  所有订阅与点数包规则遵循 Lateron{" "}
                  <Link to="/terms">服务条款</Link> 与{" "}
                  <Link to="/refund">退款政策</Link>。
                </span>
              </div>
              <Link to="/account" className="membership-link">
                查看账号中心用量
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="footer-bar">
        <div className="container footer-inner">
          <div className="footer-left">
            <Link to="/" className="brand-mark brand-mark-sm">
              <img
                src="/images/lateron-mark.svg"
                alt=""
                width={18}
                height={18}
              />
              <span>Lateron</span>
            </Link>
            <span className="footer-copy">© 2026 Lateron</span>
          </div>

          <nav className="footer-links" aria-label="页脚链接">
            <Link to="/terms">服务条款</Link>
            <Link to="/privacy">隐私政策</Link>
            <Link to="/refund">退款政策</Link>
            {showStatus && <Link to="/status">服务状态</Link>}
            <button type="button" className="footer-contact-btn">
              联系我们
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
