import { createFileRoute, Link } from "@tanstack/react-router";
import { Eye, EyeOff } from "lucide-react";
import { useState, type FormEvent } from "react";
import { AuthShell } from "../features/auth/AuthShell";
import { useMutation } from "@tanstack/react-query";
import { signIn } from "../features/auth/api";
import {
  useAuthCompletion,
  useResendCountdown,
  retrySeconds,
} from "../features/auth/hooks";
import { errorMessage } from "../lib/api";

export const Route = createFileRoute("/login")({
  head: () => ({
    meta: [
      { title: "登录 · Lateron" },
      { name: "description", content: "登录你的 Lateron 账号。" },
    ],
  }),
  component: LoginPage,
});

function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const completeAuth = useAuthCompletion();
  const login = useMutation({
    mutationFn: async () => {
      const token = await signIn(email, password);
      setPassword("");
      await completeAuth(token);
    },
  });
  const countdown = useResendCountdown();

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (login.isPending || countdown.remaining) return;
    try {
      await login.mutateAsync();
    } catch (error) {
      countdown.start(retrySeconds(error));
    }
  }

  return (
    <AuthShell
      title="登录 Lateron"
      subtitle="使用注册邮箱登录，管理账号安全、会员与用量。"
      footer={
        <>
          <span>还没有账号？</span>
          <Link to="/register">创建账号</Link>
        </>
      }
    >
      <form
        className="auth-form"
        onSubmit={handleSubmit}
        aria-busy={login.isPending}
      >
        <fieldset className="form-fields" disabled={login.isPending}>
          <label className="field">
            <span>邮箱</span>
            <input
              type="email"
              required
              maxLength={254}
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
                required
                minLength={8}
                maxLength={128}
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

          {login.error && (
            <p className="form-notice" role="alert">
              {errorMessage(login.error)}
            </p>
          )}

          <button
            type="submit"
            className="cta-primary auth-submit"
            disabled={login.isPending || countdown.remaining > 0}
          >
            <span>
              {login.isPending
                ? "正在登录…"
                : countdown.remaining
                  ? `${countdown.remaining} 秒后重试`
                  : "登录"}
            </span>
          </button>
        </fieldset>
      </form>
    </AuthShell>
  );
}
