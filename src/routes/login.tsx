import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Eye, EyeOff } from "lucide-react";
import { useState, type FormEvent } from "react";
import { AuthShell } from "../features/auth/AuthShell";

export const Route = createFileRoute("/login")({
  head: () => ({
    meta: [
      { title: "登录 · Folinel" },
      { name: "description", content: "登录你的 Folinel 账号。" },
    ],
  }),
  component: LoginPage,
});

function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [notice, setNotice] = useState("");

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNotice("网页登录接口暂未开放，当前为界面预览。");
  }

  return (
    <AuthShell
      title="登录 Folinel"
      subtitle="使用注册邮箱登录，管理账号安全、会员与用量。"
      footer={
        <>
          <span>还没有账号？</span>
          <Link to="/register">创建账号</Link>
        </>
      }
    >
      <form className="auth-form" onSubmit={handleSubmit} noValidate>
        <label className="field">
          <span>邮箱</span>
          <input
            type="email"
            autoComplete="email"
            placeholder="name@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>

        <div className="field">
          <div className="field-label-row">
            <label htmlFor="login-password">密码</label>
            <Link to="/forgot-password" className="field-inline-link">
              忘记密码？
            </Link>
          </div>
          <div className="input-with-action">
            <input
              id="login-password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              placeholder="输入登录密码"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <button
              type="button"
              className="input-eye-btn"
              aria-label={showPassword ? "隐藏密码" : "显示密码"}
              onClick={() => setShowPassword((prev) => !prev)}
            >
              {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
        </div>

        {notice && (
          <p className="form-notice" role="status">
            {notice}
          </p>
        )}

        <button type="submit" className="cta-primary auth-submit">
          <span>登录</span>
        </button>

        <div className="auth-preview-bar">
          <Link to="/account" className="auth-preview-link">
            <span>预览账号中心界面</span>
            <ArrowRight size={14} aria-hidden="true" />
          </Link>
        </div>
      </form>
    </AuthShell>
  );
}
