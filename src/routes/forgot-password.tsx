import { createFileRoute, Link } from "@tanstack/react-router";
import { useRef, useState, type FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { AuthShell } from "../features/auth/AuthShell";
import {
  confirmPasswordReset,
  requestPasswordReset,
} from "../features/auth/api";
import { useResendCountdown, retrySeconds } from "../features/auth/hooks";
import { setSessionToken } from "../features/auth/session";
import { errorMessage } from "../lib/api";

export const Route = createFileRoute("/forgot-password")({
  head: () => ({
    meta: [
      { title: "重置密码 · Lateron" },
      { name: "description", content: "通过邮箱验证码重置 Lateron 登录密码。" },
    ],
  }),
  component: ForgotPasswordPage,
});

function ForgotPasswordPage() {
  const [step, setStep] = useState<1 | 2>(1);
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [complete, setComplete] = useState(false);
  const inFlight = useRef(false);
  const countdown = useResendCountdown();
  const queryClient = useQueryClient();

  async function submit(reset: boolean) {
    if (inFlight.current || (!reset && countdown.remaining)) return;
    inFlight.current = true;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      if (reset) {
        await confirmPasswordReset(email, code, newPassword);
        await queryClient.cancelQueries({ queryKey: ["account"] });
        queryClient.removeQueries({ queryKey: ["account"] });
        setSessionToken(null);
        setNewPassword("");
        setCode("");
        setComplete(true);
        setNotice("密码已重置，原有登录会话已退出。请使用新密码重新登录。");
      } else {
        const delivery = await requestPasswordReset(email);
        countdown.start(delivery.resendAfter);
        setStep(2);
        setNotice("重置验证码已发送，请检查收件箱与垃圾邮件。");
      }
    } catch (error) {
      setError(errorMessage(error));
      if (!reset) countdown.start(retrySeconds(error));
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void submit(step === 2);
  }

  return (
    <AuthShell
      title="重置登录密码"
      subtitle={
        step === 1
          ? "输入注册邮箱，我们将向你发送六位重置验证码。"
          : `输入 ${email.trim()} 收到的验证码，并设置新的登录密码。`
      }
      footer={
        <>
          <span>想起密码了？</span>
          <Link to="/login">返回登录</Link>
        </>
      }
    >
      {complete ? (
        <div className="auth-form">
          <p className="form-notice" role="status">
            {notice}
          </p>
          <Link to="/login" className="cta-primary auth-submit">
            重新登录
          </Link>
        </div>
      ) : (
        <form className="auth-form" onSubmit={handleSubmit} aria-busy={busy}>
          <fieldset className="form-fields" disabled={busy}>
            {step === 1 ? (
              <label className="field">
                <span>注册邮箱</span>
                <input
                  type="email"
                  required
                  maxLength={254}
                  autoComplete="email"
                  placeholder="name@example.com"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                />
              </label>
            ) : (
              <>
                <label className="field">
                  <span>六位验证码</span>
                  <input
                    type="text"
                    required
                    pattern="[0-9]{6}"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={6}
                    placeholder="输入 6 位数字验证码"
                    value={code}
                    onChange={(event) => setCode(event.target.value)}
                  />
                </label>
                <label className="field">
                  <span>新密码</span>
                  <input
                    type="password"
                    required
                    minLength={8}
                    maxLength={128}
                    autoComplete="new-password"
                    placeholder="8 至 128 个字符"
                    value={newPassword}
                    onChange={(event) => setNewPassword(event.target.value)}
                  />
                </label>
                <div className="inline-actions-row">
                  <button
                    type="button"
                    className="text-action-btn"
                    onClick={() => {
                      setStep(1);
                      setCode("");
                      setNewPassword("");
                      setNotice("");
                      setError("");
                    }}
                  >
                    更改邮箱
                  </button>
                  <button
                    type="button"
                    className="text-action-btn"
                    disabled={countdown.remaining > 0}
                    onClick={() => void submit(false)}
                  >
                    {countdown.remaining
                      ? `${countdown.remaining} 秒后重发`
                      : "重新发送验证码"}
                  </button>
                </div>
              </>
            )}
            {notice && (
              <p className="form-notice" role="status">
                {notice}
              </p>
            )}
            {error && (
              <p className="form-notice" role="alert">
                {error}
              </p>
            )}
            <button
              type="submit"
              className="cta-primary auth-submit"
              disabled={busy || (step === 1 && countdown.remaining > 0)}
            >
              <span>
                {busy
                  ? "正在处理…"
                  : step === 1
                    ? countdown.remaining
                      ? `${countdown.remaining} 秒后重试`
                      : "发送重置验证码"
                    : "确认重置密码"}
              </span>
            </button>
          </fieldset>
        </form>
      )}
    </AuthShell>
  );
}
