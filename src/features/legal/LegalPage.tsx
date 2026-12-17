import { Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import type { ReactNode } from "react";

interface LegalPageProps {
  title: string;
  updatedAt: string;
  summary: string;
  active: "terms" | "privacy" | "refund";
  children: ReactNode;
}

const LEGAL_LINKS = [
  { key: "terms", to: "/terms", label: "服务条款" },
  { key: "privacy", to: "/privacy", label: "隐私政策" },
  { key: "refund", to: "/refund", label: "退款政策" },
] as const;

export function LegalPage({
  title,
  updatedAt,
  summary,
  active,
  children,
}: LegalPageProps) {
  return (
    <div className="legal-shell">
      <header className="nav-bar">
        <div className="nav-inner">
          <Link to="/" className="brand-mark" aria-label="Folinel 首页">
            <img src="/images/folinel-mark.svg" alt="" width={22} height={22} />
            <span>folinel</span>
          </Link>

          <Link to="/" className="nav-link legal-back">
            <ArrowLeft size={15} aria-hidden="true" />
            <span>返回首页</span>
          </Link>
        </div>
      </header>

      <main className="legal-main">
        <article className="legal-article">
          <header className="legal-header">
            <nav className="legal-tabs" aria-label="法律与政策文档">
              {LEGAL_LINKS.map((item) => (
                <Link
                  key={item.key}
                  to={item.to}
                  className={`legal-tab ${active === item.key ? "is-active" : ""}`}
                >
                  {item.label}
                </Link>
              ))}
            </nav>

            <h1>{title}</h1>
            <p className="legal-summary">{summary}</p>
            <p className="legal-meta">
              版本状态：初稿待核对 · 更新日期：{updatedAt}
            </p>
          </header>

          <div className="legal-notice" role="note">
            本文档为上线前参考初稿，涉及运营主体名称、注册地/适用法律及官方联系邮箱的
            <code>[待填写]</code>{" "}
            条目，请在正式开放注册、付费或应用商店送审前替换为实际信息并结合当地法律要求审阅。
          </div>

          <div className="legal-body">{children}</div>
        </article>
      </main>

      <footer className="footer-bar">
        <div className="container footer-inner">
          <div className="footer-left">
            <Link to="/" className="brand-mark brand-mark-sm">
              <img
                src="/images/folinel-mark.svg"
                alt=""
                width={18}
                height={18}
              />
              <span>folinel</span>
            </Link>
            <span className="footer-copy">© 2026 Folinel</span>
          </div>

          <div className="footer-links">
            <Link to="/terms">服务条款</Link>
            <Link to="/privacy">隐私政策</Link>
            <Link to="/refund">退款政策</Link>
            <button type="button" className="footer-contact-btn">
              联系我们
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
