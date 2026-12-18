import { Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import type { ReactNode } from "react";
import { BrandLogo } from "../../components/BrandLogo";
import { ThemeToggle } from "../../components/ThemeToggle";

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
          <BrandLogo />

          <div className="nav-actions">
            <ThemeToggle />
            <Link to="/" className="nav-link legal-back">
              <ArrowLeft size={15} aria-hidden="true" />
              <span>返回首页</span>
            </Link>
          </div>
        </div>
      </header>

      <main className="auth-main">
        <section className="auth-card">
          <div className="auth-head">
            <img
              src="/images/lateron-app-icon.png"
              alt="Lateron"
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
