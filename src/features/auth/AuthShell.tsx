import { Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import type { ReactNode } from "react";

interface AuthShellProps {
  title: string;
  subtitle: string;
  children: ReactNode;
  footer?: ReactNode;
}

export function AuthShell({
  title,
  subtitle,
  children,
  footer,
}: AuthShellProps) {
  return (
    <div className="auth-shell">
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

      <main className="auth-main">
        <section className="auth-card">
          <div className="auth-head">
            <img
              src="/images/folinel-app-icon.png"
              alt="Folinel"
              className="auth-icon"
              width={44}
              height={44}
            />
            <h1>{title}</h1>
            <p>{subtitle}</p>
          </div>

          {children}

          {footer && <div className="auth-footer">{footer}</div>}
        </section>

        <p className="auth-legal">
          继续即表示你同意 <Link to="/terms">服务条款</Link> 与{" "}
          <Link to="/privacy">隐私政策</Link>
        </p>
      </main>
    </div>
  );
}
