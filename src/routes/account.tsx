import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  Crown,
  Gift,
  Globe,
  KeyRound,
  LayoutDashboard,
  LogOut,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { useEffect, useState } from "react";
import { getAccountSession, signOut } from "../features/auth/api";
import { setSessionToken, useSessionToken } from "../features/auth/session";
import {
  currentMembership,
  formatAccountDate,
  formatPoints,
  getAiPoints,
  getMemberships,
} from "../features/account/api";
import { RedeemForm } from "../features/account/RedeemForm";
import { SecuritySettings } from "../features/account/SecuritySettings";
import { ApiError, errorMessage } from "../lib/api";

export const Route = createFileRoute("/account")({
  head: () => ({
    meta: [
      { title: "账号中心 · Lateron" },
      {
        name: "description",
        content: "管理 Lateron 账号安全、会员状态、兑换码核销与 AI 点数用量。",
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

function AccountPage() {
  const [tab, setTab] = useState<AccountTab>("overview");
  const [ready, setReady] = useState(false);
  const token = useSessionToken();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const session = useQuery({
    queryKey: ["account", "session"],
    queryFn: ({ signal }) => getAccountSession(signal),
    enabled: !!token,
    retry: false,
    staleTime: 30_000,
  });
  const memberships = useQuery({
    queryKey: ["account", "memberships"],
    queryFn: ({ signal }) => getMemberships(signal),
    enabled: !!token,
    retry: false,
    staleTime: 30_000,
  });
  const points = useQuery({
    queryKey: ["account", "ai-points"],
    queryFn: ({ signal }) => getAiPoints(signal),
    enabled: !!token,
    retry: false,
    staleTime: 30_000,
  });
  const logout = useMutation({
    mutationFn: async () => {
      try {
        await signOut();
      } catch (error) {
        if (!(error instanceof ApiError && error.status === 401)) throw error;
      }
      await queryClient.cancelQueries({ queryKey: ["account"] });
      queryClient.removeQueries({ queryKey: ["account"] });
      setSessionToken(null);
    },
  });
  useEffect(() => {
    setReady(true);
  }, []);
  useEffect(() => {
    if (ready && !token) {
      void queryClient.cancelQueries({ queryKey: ["account"] });
      queryClient.removeQueries({ queryKey: ["account"] });
      void navigate({ to: "/login", replace: true });
    }
  }, [ready, token, navigate, queryClient]);

  if (!token || session.isPending)
    return (
      <main className="account-loading" role="status">
        正在验证登录状态…
      </main>
    );
  if (!session.data)
    return (
      <main className="account-loading">
        <p role="alert">{errorMessage(session.error)}</p>
        <button
          type="button"
          className="cta-secondary"
          onClick={() => void session.refetch()}
        >
          重新加载
        </button>
        <p>
          <Link to="/login">返回登录</Link>
        </p>
      </main>
    );

  const user = session.data.user;
  const plan = currentMembership(memberships.data);
  const planLabel = memberships.data ? plan.label : "—";
  const ai = points.data;
  const period = ai?.period;
  const usedPercent =
    period && period.grantedUnits > 0
      ? Math.min(
          100,
          Math.round(
            ((period.spentUnits + period.reservedUnits) / period.grantedUnits) *
              100,
          ),
        )
      : 0;
  const availablePoints =
    ai && period
      ? formatPoints(period.availableUnits, ai.unitScale)
      : ai
        ? "0"
        : "—";

  return (
    <div className="account-shell">
      <header className="nav-bar">
        <div className="nav-inner nav-inner-wide">
          <Link to="/" className="brand-mark" aria-label="Lateron 首页">
            <img src="/images/lateron-mark.svg" alt="" width={22} height={22} />
            <span>Lateron</span>
          </Link>
          <div className="account-topbar-right">
            <Link to="/" className="nav-link legal-back">
              <ArrowLeft size={15} aria-hidden="true" />
              <span>返回官网</span>
            </Link>
            <button
              type="button"
              className="text-action-btn"
              disabled={logout.isPending}
              onClick={() => logout.mutate()}
            >
              <LogOut size={15} aria-hidden="true" />
              {logout.isPending ? "正在退出…" : "退出登录"}
            </button>
          </div>
        </div>
      </header>
      <main className="account-main">
        <div className="account-container">
          {logout.error && (
            <p className="form-notice" role="alert">
              {errorMessage(logout.error)}
            </p>
          )}
          <div className="account-layout">
            <aside className="account-sidebar" aria-label="账号中心导航">
              <div className="account-identity">
                <div className="account-avatar" aria-hidden="true">
                  {user.email[0]?.toUpperCase()}
                </div>
                <div className="account-identity-meta">
                  <strong>{user.email}</strong>
                  <span>{planLabel} 会员</span>
                </div>
              </div>
              <nav className="account-nav">
                {TABS.map(({ key, label, icon: Icon }) => (
                  <button
                    key={key}
                    type="button"
                    className={`account-nav-item ${tab === key ? "is-active" : ""}`}
                    aria-current={tab === key ? "page" : undefined}
                    onClick={() => setTab(key)}
                  >
                    <Icon size={16} aria-hidden="true" />
                    <span>{label}</span>
                  </button>
                ))}
              </nav>
              <div className="account-sidebar-foot">
                <Link to="/pricing" className="account-foot-link">
                  查看会员方案
                </Link>
              </div>
            </aside>
            <section className="account-content">
              {tab === "overview" && (
                <div className="account-stack">
                  <header className="account-section-head">
                    <h1>账号概览</h1>
                    <p>会员状态与 AI 点数来自当前登录账号的实时接口。</p>
                  </header>
                  <div className="metric-grid">
                    <div className="metric-card">
                      <span>当前会员</span>
                      <strong>{planLabel}</strong>
                      <small>
                        {memberships.data
                          ? plan.expiresAt
                            ? `有效期至 ${formatAccountDate(plan.expiresAt)}`
                            : plan.label === "Free"
                              ? "当前没有有效付费会员"
                              : "长期有效"
                          : "正在读取会员状态"}
                      </small>
                    </div>
                    <div className="metric-card">
                      <span>当前可用 AI 点数</span>
                      <strong>{availablePoints}</strong>
                      <small>
                        {ai
                          ? ai.eligible
                            ? "当前服务端计费周期"
                            : "当前账号暂无官方 AI 点数资格"
                          : "等待服务端返回点数"}
                      </small>
                    </div>
                    <div className="metric-card">
                      <span>绑定邮箱</span>
                      <strong>
                        {user.emailVerified ? "已验证" : "未验证"}
                      </strong>
                      <small>{user.email}</small>
                    </div>
                  </div>
                  {memberships.error && (
                    <QueryError
                      error={memberships.error}
                      retry={() => void memberships.refetch()}
                    />
                  )}
                  {points.error && (
                    <QueryError
                      error={points.error}
                      retry={() => void points.refetch()}
                    />
                  )}
                  <div className="account-panel">
                    <div className="panel-head">
                      <div>
                        <h2>网页阅读端</h2>
                        <p>
                          网页端阅读与内容统计正在规划中，当前可管理会员、点数与安全设置。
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
                      <span>输入兑换码开通或续期会员</span>
                    </button>
                    <button
                      type="button"
                      className="quick-card"
                      onClick={() => setTab("security")}
                    >
                      <KeyRound size={17} aria-hidden="true" />
                      <strong>修改密码或邮箱</strong>
                      <span>管理当前账号的登录安全</span>
                    </button>
                  </div>
                </div>
              )}
              {tab === "membership" && (
                <div className="account-stack">
                  <header className="account-section-head">
                    <h1>会员与兑换码</h1>
                    <p>查看当前账号的会员状态，或输入兑换码开通与续期。</p>
                  </header>
                  <div className="account-panel">
                    <h2>当前权益状态</h2>
                    {memberships.isPending && (
                      <p role="status">正在读取会员状态…</p>
                    )}
                    {memberships.error && (
                      <QueryError
                        error={memberships.error}
                        retry={() => void memberships.refetch()}
                      />
                    )}
                    <div className="plan-rows">
                      {memberships.data?.memberships.map((item) => (
                        <div key={item.plan} className="plan-row">
                          <div>
                            <strong>
                              {item.plan === "pro_plus" ? "Pro+" : "Pro"} 会员
                            </strong>
                            <span>会员状态与有效期以服务端记录为准</span>
                          </div>
                          <span
                            className={`plan-state ${item.active ? "is-active" : ""}`}
                          >
                            {item.active ? "生效中" : "未生效"}
                            {item.expiresAt
                              ? ` · 至 ${formatAccountDate(item.expiresAt)}`
                              : item.active
                                ? " · 长期有效"
                                : ""}
                          </span>
                        </div>
                      ))}
                    </div>
                    <p className="panel-footnote">
                      当前可使用会员兑换码；在线支付与 AI 点数包充值尚未开放。
                    </p>
                  </div>
                  <RedeemForm />
                </div>
              )}
              {tab === "ai" && (
                <div className="account-stack">
                  <header className="account-section-head">
                    <h1>AI 点数</h1>
                    <p>
                      展示服务端记录的当前计费周期、已消耗、预留和可用点数。
                    </p>
                  </header>
                  {points.isPending && <p role="status">正在读取 AI 点数…</p>}
                  {points.error && (
                    <QueryError
                      error={points.error}
                      retry={() => void points.refetch()}
                    />
                  )}
                  {ai && (
                    <div className="account-panel">
                      <h2>当前周期额度</h2>
                      <p className="panel-desc">
                        {period
                          ? `${formatAccountDate(period.startsAt)} — ${formatAccountDate(period.endsAt)}`
                          : "当前没有可用的官方 AI 计费周期"}
                      </p>
                      {period && (
                        <>
                          <div className="metric-grid metric-grid-compact">
                            <div className="metric-card">
                              <span>已发放</span>
                              <strong>
                                {formatPoints(
                                  period.grantedUnits,
                                  ai.unitScale,
                                )}
                              </strong>
                            </div>
                            <div className="metric-card">
                              <span>已消耗</span>
                              <strong>
                                {formatPoints(period.spentUnits, ai.unitScale)}
                              </strong>
                            </div>
                            <div className="metric-card">
                              <span>调用预留</span>
                              <strong>
                                {formatPoints(
                                  period.reservedUnits,
                                  ai.unitScale,
                                )}
                              </strong>
                            </div>
                            <div className="metric-card">
                              <span>可用</span>
                              <strong>{availablePoints}</strong>
                            </div>
                          </div>
                          <div
                            className="usage-bar"
                            role="progressbar"
                            aria-label="已消耗及预留点数比例"
                            aria-valuemin={0}
                            aria-valuemax={100}
                            aria-valuenow={usedPercent}
                          >
                            <div
                              className="usage-bar-fill"
                              style={{ width: `${usedPercent}%` }}
                            />
                          </div>
                        </>
                      )}
                      <p className="panel-footnote">
                        {ai.eligible
                          ? "额度与计费规则按服务端当前配置执行。"
                          : "当前账号暂无官方 AI 点数资格。"}{" "}
                        点数包购买接口尚未开放。
                      </p>
                    </div>
                  )}
                </div>
              )}
              {tab === "security" && <SecuritySettings email={user.email} />}
            </section>
          </div>
        </div>
      </main>
    </div>
  );
}

function QueryError({ error, retry }: { error: unknown; retry: () => void }) {
  return (
    <div className="form-notice">
      <p role="alert">{errorMessage(error)}</p>
      <button type="button" className="text-action-btn" onClick={retry}>
        重新加载
      </button>
    </div>
  );
}
