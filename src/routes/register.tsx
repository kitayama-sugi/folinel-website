import { createFileRoute, Link } from "@tanstack/react-router";
import { Eye, EyeOff } from "lucide-react";
import { useState, type FormEvent } from "react";
import { AuthShell } from "../features/auth/AuthShell";

export const Route = createFileRoute("/register")({
  head: () => ({
    meta: [
      { title: "注册账号 · Folinel" },
      { name: "description", content: "通过邮箱验证码创建 Folinel 账号。" },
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

  function handleNextStep(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (step === 1) {
      setStep(2);
      setNotice("预览模式：未发送真实邮件，此处演示第二步验证码校验流程。");
      return;
    }
    setNotice("网页注册接口暂未开放，当前为界面预览。");
  }

  return (
    <AuthShell
      title={step === 1 ? "创建 Folinel 账号" : "验证你的邮箱"}
      subtitle={
        step === 1
          ? "第 1 步，共 2 步 · 填写邮箱与密码"
          : `第 2 步，共 2 步 · 输入发送至 ${email.trim() || "你邮箱"} 的六位验证码`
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

      <form className="auth-form" onSubmit={handleNextStep} noValidate>
        {step === 1 ? (
          <>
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
              <label htmlFor="register-password">密码</label>
              <div className="input-with-action">
                <input
                  id="register-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  placeholder="8 至 128 个字符"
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
              <small className="field-hint">建议使用字母与数字组合</small>
            </div>
          </>
        ) : (
          <>
            <label className="field">
              <span>六位邮箱验证码</span>
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                placeholder="输入 6 位数字验证码"
                value={code}
                onChange={(e) => setCode(e.target.value)}
              />
            </label>

            <div className="inline-actions-row">
              <button
                type="button"
                className="text-action-btn"
                onClick={() => {
                  setStep(1);
                  setNotice("");
                }}
              >
                返回修改邮箱
              </button>
              <button
                type="button"
                className="text-action-btn"
                onClick={() =>
                  setNotice("网页注册接口暂未开放，暂不发送验证码邮件。")
                }
              >
                重新发送验证码
              </button>
            </div>
          </>
        )}

        {notice && (
          <p className="form-notice" role="status">
            {notice}
          </p>
        )}

        <button type="submit" className="cta-primary auth-submit">
          <span>{step === 1 ? "发送验证码" : "验证并完成注册"}</span>
        </button>
      </form>
    </AuthShell>
  );
}
