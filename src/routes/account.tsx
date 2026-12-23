import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Crown,
  Gift,
  KeyRound,
  Library,
  LayoutDashboard,
  LogOut,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { useEffect, useState } from "react";
import { BrandLogo } from "../components/BrandLogo";
import { LanguageSwitcher } from "../components/LanguageSwitcher";
import { ThemeToggle } from "../components/ThemeToggle";
import { getAccountSession, signOut } from "../features/auth/api";
import {
  getSessionToken,
  sessionRevision,
  setSessionEmail,
  setSessionToken,
  useSessionToken,
} from "../features/auth/session";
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
import { buildSocialMeta } from "../lib/site";
import * as m from "../paraglide/messages.js";

export const Route = createFileRoute("/account")({
  head: () => ({
    meta: buildSocialMeta({
      title: m.account_meta_title(),
      description: m.account_meta_description(),
      pathname: "/account",
      noIndex: true,
    }),
  }),
  component: AccountPage,
});

type AccountTab = "overview" | "membership" | "ai" | "security";

function AccountPage() {
  const [tab, setTab] = useState<AccountTab>("overview");
  const [ready, setReady] = useState(false);
  const token = useSessionToken();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const session = useQuery({
    queryKey: ["account", "session", sessionRevision()],
    queryFn: ({ signal }) => getAccountSession(signal),
    enabled: !!token,
    retry: false,
    staleTime: 30_000,
  });
  const memberships = useQuery({
    queryKey: ["account", "memberships", sessionRevision()],
    queryFn: ({ signal }) => getMemberships(signal),
    enabled: !!token,
    retry: false,
    staleTime: 30_000,
  });
  const points = useQuery({
    queryKey: ["account", "ai-points", sessionRevision()],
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
      if (token !== getSessionToken()) return;
      await Promise.all([
        queryClient.cancelQueries({ queryKey: ["account"] }),
        queryClient.cancelQueries({ queryKey: ["library"] }),
      ]);
      if (token !== getSessionToken()) return;
      queryClient.removeQueries({ queryKey: ["account"] });
      queryClient.removeQueries({ queryKey: ["library"] });
      setSessionToken(null);
    },
  });
  useEffect(() => {
    setReady(true);
  }, []);
  useEffect(() => {
    if (token && token === getSessionToken() && session.data?.user.email) {
      setSessionEmail(session.data.user.email);
    }
  }, [token, session.data?.user.email]);
  useEffect(() => {
    if (ready && !token) {
      void queryClient.cancelQueries({ queryKey: ["account"] });
      queryClient.removeQueries({ queryKey: ["account"] });
      void queryClient.cancelQueries({ queryKey: ["library"] });
      queryClient.removeQueries({ queryKey: ["library"] });
      void navigate({ to: "/login", replace: true });
    }
  }, [ready, token, navigate, queryClient]);

  const tabs: Array<{ key: AccountTab; label: string; icon: typeof Crown }> = [
    { key: "overview", label: m.account_tab_overview(), icon: LayoutDashboard },
    { key: "membership", label: m.account_tab_membership(), icon: Crown },
    { key: "ai", label: m.account_tab_ai(), icon: Sparkles },
    { key: "security", label: m.account_tab_security(), icon: ShieldCheck },
  ];

  if (!token || session.isPending)
    return (
      <main className="account-loading" role="status">
        {m.account_loading()}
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
          {m.account_reload()}
        </button>
        <p>
          <Link to="/login">{m.account_back_login()}</Link>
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
          <BrandLogo />
          <div className="account-topbar-right">
            <div className="nav-utilities">
              <LanguageSwitcher />
              <ThemeToggle />
            </div>
            <div className="nav-divider" aria-hidden="true" />
            <button
              type="button"
              className="text-action-btn account-logout-btn"
              disabled={logout.isPending}
              onClick={() => logout.mutate()}
            >
              <LogOut size={15} aria-hidden="true" />
              <span>
                {logout.isPending
                  ? m.account_logout_pending()
                  : m.account_logout()}
              </span>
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
            <aside
              className="account-sidebar"
              aria-label={m.account_sidebar_aria()}
            >
              <div className="account-identity">
                <div className="account-avatar" aria-hidden="true">
                  {user.email[0]?.toUpperCase()}
                </div>
                <div className="account-identity-meta">
                  <strong>{user.email}</strong>
                  <span>{m.account_plan_badge({ plan: planLabel })}</span>
                </div>
              </div>
              <nav className="account-nav">
                <Link
                  to="/library"
                  search={{ read: undefined }}
                  className="account-nav-item"
                >
                  <Library size={16} aria-hidden="true" />
                  <span>{m.library_open()}</span>
                </Link>
                {tabs.map(({ key, label, icon: Icon }) => (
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
                  {m.account_view_plans()}
                </Link>
              </div>
            </aside>
            <section className="account-content">
              {tab === "overview" && (
                <div className="account-stack">
                  <header className="account-section-head">
                    <h1>{m.account_overview_title()}</h1>
                    <p>{m.account_overview_desc()}</p>
                  </header>
                  <div className="metric-grid">
                    <div className="metric-card">
                      <span>{m.account_metric_plan()}</span>
                      <strong>{planLabel}</strong>
                      <small>
                        {memberships.data
                          ? plan.expiresAt
                            ? m.account_plan_expires({
                                date: formatAccountDate(plan.expiresAt),
                              })
                            : plan.label === "Free"
                              ? m.account_plan_no_paid()
                              : m.account_plan_lifetime()
                          : m.account_plan_loading()}
                      </small>
                    </div>
                    <div className="metric-card">
                      <span>{m.account_metric_ai()}</span>
                      <strong>{availablePoints}</strong>
                      <small>
                        {ai
                          ? ai.eligible
                            ? m.account_ai_current_period()
                            : m.account_ai_not_eligible()
                          : m.account_ai_waiting()}
                      </small>
                    </div>
                    <div className="metric-card">
                      <span>{m.account_metric_email()}</span>
                      <strong>
                        {user.emailVerified
                          ? m.account_email_verified()
                          : m.account_email_unverified()}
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
                  <div className="account-quick-grid">
                    <button
                      type="button"
                      className="quick-card"
                      onClick={() => setTab("membership")}
                    >
                      <Gift size={17} aria-hidden="true" />
                      <strong>{m.account_quick_redeem_title()}</strong>
                      <span>{m.account_quick_redeem_desc()}</span>
                    </button>
                    <button
                      type="button"
                      className="quick-card"
                      onClick={() => setTab("security")}
                    >
                      <KeyRound size={17} aria-hidden="true" />
                      <strong>{m.account_quick_security_title()}</strong>
                      <span>{m.account_quick_security_desc()}</span>
                    </button>
                  </div>
                </div>
              )}
              {tab === "membership" && (
                <div className="account-stack">
                  <header className="account-section-head">
                    <h1>{m.account_membership_title()}</h1>
                    <p>{m.account_membership_desc()}</p>
                  </header>
                  <div className="account-panel">
                    <h2>{m.account_entitlements_title()}</h2>
                    {memberships.isPending && (
                      <p role="status">{m.account_entitlements_loading()}</p>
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
                              {m.account_plan_row_title({
                                plan: item.plan === "pro_plus" ? "Pro+" : "Pro",
                              })}
                            </strong>
                            <span>{m.account_plan_row_desc()}</span>
                          </div>
                          <span
                            className={`plan-state ${item.active ? "is-active" : ""}`}
                          >
                            {item.active
                              ? m.account_plan_active()
                              : m.account_plan_inactive()}
                            {item.expiresAt
                              ? m.account_plan_until({
                                  date: formatAccountDate(item.expiresAt),
                                })
                              : item.active
                                ? m.account_plan_lifetime_suffix()
                                : ""}
                          </span>
                        </div>
                      ))}
                    </div>
                    <p className="panel-footnote">
                      {m.account_membership_footnote()}
                    </p>
                  </div>
                  <RedeemForm />
                </div>
              )}
              {tab === "ai" && (
                <div className="account-stack">
                  <header className="account-section-head">
                    <h1>{m.account_ai_title()}</h1>
                    <p>{m.account_ai_desc()}</p>
                  </header>
                  {points.isPending && (
                    <p role="status">{m.account_ai_loading()}</p>
                  )}
                  {points.error && (
                    <QueryError
                      error={points.error}
                      retry={() => void points.refetch()}
                    />
                  )}
                  {ai && (
                    <div className="account-panel">
                      <h2>{m.account_ai_period_title()}</h2>
                      <p className="panel-desc">
                        {period
                          ? `${formatAccountDate(period.startsAt)} — ${formatAccountDate(period.endsAt)}`
                          : m.account_ai_no_period()}
                      </p>
                      {period && (
                        <>
                          <div className="metric-grid metric-grid-compact">
                            <div className="metric-card">
                              <span>{m.account_ai_granted()}</span>
                              <strong>
                                {formatPoints(
                                  period.grantedUnits,
                                  ai.unitScale,
                                )}
                              </strong>
                            </div>
                            <div className="metric-card">
                              <span>{m.account_ai_spent()}</span>
                              <strong>
                                {formatPoints(period.spentUnits, ai.unitScale)}
                              </strong>
                            </div>
                            <div className="metric-card">
                              <span>{m.account_ai_reserved()}</span>
                              <strong>
                                {formatPoints(
                                  period.reservedUnits,
                                  ai.unitScale,
                                )}
                              </strong>
                            </div>
                            <div className="metric-card">
                              <span>{m.account_ai_available()}</span>
                              <strong>{availablePoints}</strong>
                            </div>
                          </div>
                          <div
                            className="usage-bar"
                            role="progressbar"
                            aria-label={m.account_ai_progress_aria()}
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
                          ? m.account_ai_footnote_eligible()
                          : m.account_ai_footnote_ineligible()}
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
        {m.account_reload()}
      </button>
    </div>
  );
}
