import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowLeft,
  Crown,
  Gift,
  Globe,
  KeyRound,
  LayoutDashboard,
  Mail,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { useState, type FormEvent } from "react";

export const Route = createFileRoute("/account")({
  head: () => ({
    meta: [
      { title: "账号中心 · Folinel" },
      {
        name: "description",
        content: "管理 Folinel 账号安全、会员状态、兑换码核销与 AI 点数用量。",
      },
    ],
  }),
  component: AccountPage,
});

type AccountTab = "overview" | "membership" | "ai" | "security";

const TABS: Array<{ key: AccountTab; label: string; icon: typeof Crown }> = [
  { key: "overview", label: "账号概览", icon: LayoutDashboard },
  { key: "membership", label: "会员与兑换", icon: Crown },
  { key: "ai", label: "AI 点数", icon: Sparkles },
  { key: "security", label: "账号安全", icon: ShieldCheck },
];

/** 预览占位数据，后续对接 `/api/v1/account/*` 接口替换 */
const PREVIEW_ACCOUNT = {
  email: "reader@example.com",
  verified: true,
  planLabel: "Pro",
  expiresAt: "2027-06-30",
  aiPeriod: "2026-12-01 — 2027-01-01",
  aiMonthlyGranted: 800,
  aiMonthlySpent: 240,
  aiMonthlyAvailable: 560,
  aiPackAvailable: 450,
  aiPackExpiresAt: "2027-11-30",
};

function AccountPage() {
  const [tab, setTab] = useState<AccountTab>("overview");
  const [redeemCode, setRedeemCode] = useState("");
  const [redeemNotice, setRedeemNotice] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [nextPassword, setNextPassword] = useState("");
  const [passwordNotice, setPasswordNotice] = useState("");
  const [nextEmail, setNextEmail] = useState("");
  const [emailCode, setEmailCode] = useState("");
  const [emailNotice, setEmailNotice] = useState("");

  const aiUsedPercent = Math.round(
    (PREVIEW_ACCOUNT.aiMonthlySpent / PREVIEW_ACCOUNT.aiMonthlyGranted) * 100,
  );
  const aiTotalAvailable =
    PREVIEW_ACCOUNT.aiMonthlyAvailable + PREVIEW_ACCOUNT.aiPackAvailable;

  function handleRedeem(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setRedeemNotice("兑换码核销接口暂未在网页端接入，当前为界面预览。");
  }

  function handlePasswordUpdate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPasswordNotice("修改密码接口暂未在网页端接入，当前为界面预览。");
  }

  function handleEmailUpdate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setEmailNotice("更换邮箱接口暂未在网页端接入，当前为界面预览。");
  }

  return (
    <div className="account-shell">
      <header className="nav-bar">
        <div className="nav-inner nav-inner-wide">
          <Link to="/" className="brand-mark" aria-label="Folinel 首页">
            <img src="/images/folinel-mark.svg" alt="" width={22} height={22} />
            <span>folinel</span>
          </Link>

          <div className="account-topbar-right">
            <span className="preview-tag">静态界面预览</span>
            <Link to="/" className="nav-link legal-back">
              <ArrowLeft size={15} aria-hidden="true" />
              <span>返回官网</span>
            </Link>
          </div>
        </div>
      </header>

      <main className="account-main">
        <div className="account-container">
          <div className="account-banner" role="note">
            当前展示的是网页账号中心静态预览（示例数据，未连接真实后端）。后续开放网页登录后，可在此查看会员状态、核销兑换码、查询
            AI 月度点数以及修改邮箱与密码。
          </div>

          <div className="account-layout">
            <aside className="account-sidebar" aria-label="账号中心导航">
              <div className="account-identity">
                <div className="account-avatar" aria-hidden="true">
                  R
                </div>
                <div className="account-identity-meta">
                  <strong>{PREVIEW_ACCOUNT.email}</strong>
                  <span>{PREVIEW_ACCOUNT.planLabel} 会员（示例）</span>
                </div>
              </div>

              <nav className="account-nav">
                {TABS.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      className={`account-nav-item ${tab === item.key ? "is-active" : ""}`}
                      onClick={() => setTab(item.key)}
                    >
                      <Icon size={16} aria-hidden="true" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </nav>

              <div className="account-sidebar-foot">
                <Link to="/login" className="account-foot-link">
                  返回登录页
                </Link>
              </div>
            </aside>

            <section className="account-content">
              {tab === "overview" && (
                <div className="account-stack">
                  <header className="account-section-head">
                    <h1>账号概览</h1>
                    <p>集中查看你的会员权益、官方 AI 点数与账号状态。</p>
                  </header>

                  <div className="metric-grid">
                    <div className="metric-card">
                      <span>当前会员</span>
                      <strong>{PREVIEW_ACCOUNT.planLabel}</strong>
                      <small>有效期至 {PREVIEW_ACCOUNT.expiresAt}</small>
                    </div>

                    <div className="metric-card">
                      <span>当前可用 AI 点数</span>
                      <strong>{aiTotalAvailable}</strong>
                      <small>
                        当月 {PREVIEW_ACCOUNT.aiMonthlyAvailable} + 点数包{" "}
                        {PREVIEW_ACCOUNT.aiPackAvailable}
                      </small>
                    </div>

                    <div className="metric-card">
                      <span>绑定邮箱</span>
                      <strong>已验证</strong>
                      <small>{PREVIEW_ACCOUNT.email}</small>
                    </div>
                  </div>

                  <div className="account-panel">
                    <div className="panel-head">
                      <div>
                        <h2>网页阅读端</h2>
                        <p>
                          网页端阅读与内容统计正在规划中；现阶段可先通过账号中心管理会员、点数与安全设置。
                        </p>
                      </div>
                      <span className="panel-status">
                        <Globe size={14} aria-hidden="true" />
                        <span>规划中</span>
                      </span>
                    </div>
                  </div>

                  <div className="account-quick-grid">
                    <button
                      type="button"
                      className="quick-card"
                      onClick={() => setTab("membership")}
                    >
                      <Gift size={17} aria-hidden="true" />
                      <strong>核销会员兑换码</strong>
                      <span>输入兑换码叠加会员有效期</span>
                    </button>
                    <button
                      type="button"
                      className="quick-card"
                      onClick={() => setTab("security")}
                    >
                      <KeyRound size={17} aria-hidden="true" />
                      <strong>修改密码或邮箱</strong>
                      <span>保障跨端登录与同步账号安全</span>
                    </button>
                  </div>
                </div>
              )}

              {tab === "membership" && (
                <div className="account-stack">
                  <header className="account-section-head">
                    <h1>会员与兑换码</h1>
                    <p>查看当前账号的会员状态，或输入兑换码开通/续期。</p>
                  </header>

                  <div className="account-panel">
                    <h2>当前权益状态</h2>
                    <div className="plan-rows">
                      <div className="plan-row">
                        <div>
                          <strong>Pro 年付会员</strong>
                          <span>
                            全文云端备份、跨设备全文搜索、回访与整理增强、每月
                            800 点 AI 额度
                          </span>
                        </div>
                        <span className="plan-state is-active">
                          生效中 · 至 {PREVIEW_ACCOUNT.expiresAt}
                        </span>
                      </div>
                      <div className="plan-row">
                        <div>
                          <strong>AI 点数包余额</strong>
                          <span>
                            优先消耗当月额度，有效期至{" "}
                            {PREVIEW_ACCOUNT.aiPackExpiresAt}
                          </span>
                        </div>
                        <span className="plan-state">
                          剩余 {PREVIEW_ACCOUNT.aiPackAvailable} 点
                        </span>
                      </div>
                    </div>
                    <p className="panel-footnote">
                      <Link to="/pricing">
                        查看 Free / Pro 定价与 AI 点数包
                      </Link>
                    </p>
                  </div>

                  <div className="account-panel">
                    <h2>核销会员兑换码</h2>
                    <p className="panel-desc">
                      兑换码仅限当前登录账号核销，时长将自动累加在现有有效期之后。
                    </p>
                    <form
                      className="inline-form"
                      onSubmit={handleRedeem}
                      noValidate
                    >
                      <input
                        type="text"
                        placeholder="输入兑换码（如 FLN-XXXX-XXXX）"
                        value={redeemCode}
                        onChange={(e) => setRedeemCode(e.target.value)}
                      />
                      <button type="submit" className="cta-primary">
                        核销兑换码
                      </button>
                    </form>
                    {redeemNotice && (
                      <p className="form-notice" role="status">
                        {redeemNotice}
                      </p>
                    )}
                    <p className="panel-footnote">
                      相关规则请参阅 <Link to="/terms">服务条款</Link> 与{" "}
                      <Link to="/refund">退款政策</Link>。
                    </p>
                  </div>
                </div>
              )}

              {tab === "ai" && (
                <div className="account-stack">
                  <header className="account-section-head">
                    <h1>官方 AI 点数</h1>
                    <p>展示当前计费周期内的官方 AI 额度使用情况。</p>
                  </header>

                  <div className="account-panel">
                    <div className="panel-head">
                      <div>
                        <h2>当月赠送额度</h2>
                        <p>
                          周期：{PREVIEW_ACCOUNT.aiPeriod} · 消耗顺序：当月额度
                          → 点数包（失败不扣点）
                        </p>
                      </div>
                      <span className="panel-status">
                        已用 {aiUsedPercent}%
                      </span>
                    </div>

                    <div
                      className="usage-bar"
                      role="progressbar"
                      aria-valuenow={aiUsedPercent}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-label="本月 AI 点数已用比例"
                    >
                      <div
                        className="usage-bar-fill"
                        style={{ width: `${aiUsedPercent}%` }}
                      />
                    </div>

                    <div className="metric-grid metric-grid-compact">
                      <div className="metric-card">
                        <span>当月额度</span>
                        <strong>{PREVIEW_ACCOUNT.aiMonthlyGranted}</strong>
                        <small>已用 {PREVIEW_ACCOUNT.aiMonthlySpent} 点</small>
                      </div>
                      <div className="metric-card">
                        <span>当月剩余</span>
                        <strong>{PREVIEW_ACCOUNT.aiMonthlyAvailable}</strong>
                        <small>优先消耗</small>
                      </div>
                      <div className="metric-card">
                        <span>点数包余额</span>
                        <strong>{PREVIEW_ACCOUNT.aiPackAvailable}</strong>
                        <small>
                          有效期至 {PREVIEW_ACCOUNT.aiPackExpiresAt}
                        </small>
                      </div>
                    </div>
                    <p className="panel-footnote">
                      <Link to="/pricing" hash="ai-packs">
                        查看 AI 点数包与计费规则
                      </Link>
                    </p>
                  </div>
                </div>
              )}

              {tab === "security" && (
                <div className="account-stack">
                  <header className="account-section-head">
                    <h1>账号安全</h1>
                    <p>修改登录密码或更换账号绑定的电子邮箱。</p>
                  </header>

                  <div className="account-panel">
                    <h2>修改登录密码</h2>
                    <form
                      className="account-form"
                      onSubmit={handlePasswordUpdate}
                      noValidate
                    >
                      <label className="field">
                        <span>当前密码</span>
                        <input
                          type="password"
                          autoComplete="current-password"
                          placeholder="输入当前密码"
                          value={currentPassword}
                          onChange={(e) => setCurrentPassword(e.target.value)}
                        />
                      </label>
                      <label className="field">
                        <span>新密码</span>
                        <input
                          type="password"
                          autoComplete="new-password"
                          placeholder="8 至 128 个字符"
                          value={nextPassword}
                          onChange={(e) => setNextPassword(e.target.value)}
                        />
                      </label>
                      {passwordNotice && (
                        <p className="form-notice" role="status">
                          {passwordNotice}
                        </p>
                      )}
                      <div>
                        <button type="submit" className="cta-primary">
                          更新密码
                        </button>
                      </div>
                    </form>
                  </div>

                  <div className="account-panel">
                    <h2>更换绑定邮箱</h2>
                    <p className="panel-desc">
                      当前邮箱：{PREVIEW_ACCOUNT.email}
                      。更换前需向新邮箱发送验证码并验证确认。
                    </p>
                    <form
                      className="account-form"
                      onSubmit={handleEmailUpdate}
                      noValidate
                    >
                      <label className="field">
                        <span>新邮箱地址</span>
                        <div className="inline-form">
                          <input
                            type="email"
                            placeholder="new@example.com"
                            value={nextEmail}
                            onChange={(e) => setNextEmail(e.target.value)}
                          />
                          <button
                            type="button"
                            className="cta-secondary"
                            onClick={() =>
                              setEmailNotice(
                                "更换邮箱验证码接口暂未在网页端接入。",
                              )
                            }
                          >
                            <Mail size={14} aria-hidden="true" />
                            <span>发送验证码</span>
                          </button>
                        </div>
                      </label>

                      <label className="field">
                        <span>新邮箱验证码</span>
                        <input
                          type="text"
                          inputMode="numeric"
                          maxLength={6}
                          placeholder="输入 6 位验证码"
                          value={emailCode}
                          onChange={(e) => setEmailCode(e.target.value)}
                        />
                      </label>

                      {emailNotice && (
                        <p className="form-notice" role="status">
                          {emailNotice}
                        </p>
                      )}
                      <div>
                        <button type="submit" className="cta-primary">
                          确认更换邮箱
                        </button>
                      </div>
                    </form>
                  </div>
                </div>
              )}
            </section>
          </div>
        </div>
      </main>
    </div>
  );
}
