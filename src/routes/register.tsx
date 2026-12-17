import { createFileRoute, Link } from "@tanstack/react-router";
import { Eye, EyeOff } from "lucide-react";
import { useRef, useState, type FormEvent } from "react";
import { AuthShell } from "../features/auth/AuthShell";
import {
  requestRegistration,
  resendRegistration,
  verifyRegistration,
} from "../features/auth/api";
import {
  useAuthCompletion,
  useResendCountdown,
  retrySeconds,
} from "../features/auth/hooks";
import { errorMessage } from "../lib/api";

export const Route = createFileRoute("/register")({
  head: () => ({
    meta: [
      { title: "注册账号 · Lateron" },
      { name: "description", content: "通过邮箱验证码创建 Lateron 账号。" },
    ],
  }),
  component: RegisterPage,
});

function RegisterPage() {
  const [step, setStep] = useState<1 | 2>(1);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);
  const countdown = useResendCountdown();
  const completeAuth = useAuthCompletion();

  async function submit(action: "request" | "verify" | "resend") {
    if (inFlight.current || (action !== "verify" && countdown.remaining))
      return;
    inFlight.current = true;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      if (action === "verify") {
        const token = await verifyRegistration(email, code, password);
        setPassword("");
        setCode("");
        await completeAuth(token);
      } else {
        const delivery =
          action === "resend"
            ? await resendRegistration(email)
            : await requestRegistration(email, password);
        countdown.start(delivery.resendAfter);
        setStep(2);
        setNotice(
          "验证码已发送，请检查收件箱与垃圾邮件。验证成功后将自动登录。",
        );
      }
    } catch (error) {
      setError(errorMessage(error));
      if (action !== "verify") countdown.start(retrySeconds(error));
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void submit(step === 1 ? "request" : "verify");
  }

  return (
    <AuthShell
      title={step === 1 ? "创建 Lateron 账号" : "验证你的邮箱"}
      subtitle={
        step === 1
          ? "第 1 步，共 2 步 · 填写邮箱与密码"
          : `第 2 步，共 2 步 · 输入 ${email.trim()} 收到的六位验证码`
      }
      footer={
        <>
          <span>已有账号？</span>
          <Link to="/login">直接登录</Link>
        </>
      }
    >
      <div className="step-indicator" aria-hidden="true">
        <span className={step === 1 ? "is-active" : "is-done"} />
        <span className={step === 2 ? "is-active" : ""} />
      </div>
      <form className="auth-form" onSubmit={handleSubmit} aria-busy={busy}>
        <fieldset className="form-fields" disabled={busy}>
          {step === 1 ? (
            <>
              <label className="field">
                <span>邮箱</span>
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
              <div className="field">
                <label htmlFor="register-password">登录密码</label>
                <div className="input-with-action">
                  <input
                    id="register-password"
                    type={showPassword ? "text" : "password"}
                    required
                    minLength={8}
                    maxLength={128}
                    autoComplete="new-password"
                    placeholder="8 至 128 个字符"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                  />
                  <button
                    type="button"
                    className="input-eye-btn"
                    aria-label={showPassword ? "隐藏密码" : "显示密码"}
                    aria-pressed={showPassword}
                    onClick={() => setShowPassword((previous) => !previous)}
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
                <small className="field-hint">
                  密码只在当前页面内暂存，验证码验证成功后才完成注册。
                </small>
              </div>
            </>
          ) : (
            <>
              <label className="field">
                <span>六位邮箱验证码</span>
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
              <div className="inline-actions-row">
                <button
                  type="button"
                  className="text-action-btn"
                  onClick={() => {
                    setStep(1);
                    setCode("");
                    setNotice("");
                    setError("");
                  }}
                >
                  更改邮箱或密码
                </button>
                <button
                  type="button"
                  className="text-action-btn"
                  disabled={countdown.remaining > 0}
                  onClick={() => void submit("resend")}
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
                    : "发送邮箱验证码"
                  : "验证并创建账号"}
            </span>
          </button>
        </fieldset>
      </form>
    </AuthShell>
  );
}
