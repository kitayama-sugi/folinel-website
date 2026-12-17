import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { AuthShell } from "../features/auth/AuthShell";

export const Route = createFileRoute("/forgot-password")({
  head: () => ({
    meta: [
      { title: "重置密码 · Folinel" },
      { name: "description", content: "通过邮箱验证码重置 Folinel 登录密码。" },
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

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (step === 1) {
      setStep(2);
      setNotice("预览模式：未发送真实邮件，此处演示验证码与新密码设置步骤。");
      return;
    }
    setNotice("密码重置接口暂未在网页端开放，当前为界面预览。");
  }

  return (
    <AuthShell
      title="重置登录密码"
      subtitle={
        step === 1
          ? "输入注册邮箱，我们将向你发送六位重置验证码。"
          : "输入收到的验证码，并设置新的登录密码。"
      }
      footer={
        <>
          <span>想起密码了？</span>
          <Link to="/login">返回登录</Link>
        </>
      }
    >
      <form className="auth-form" onSubmit={handleSubmit} noValidate>
        {step === 1 ? (
          <label className="field">
            <span>注册邮箱</span>
            <input
              type="email"
              autoComplete="email"
              placeholder="name@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>
        ) : (
          <>
            <label className="field">
              <span>六位验证码</span>
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                placeholder="输入 6 位数字验证码"
                value={code}
                onChange={(e) => setCode(e.target.value)}
              />
            </label>

            <label className="field">
              <span>新密码</span>
              <input
                type="password"
                autoComplete="new-password"
                placeholder="8 至 128 个字符"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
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
                更改邮箱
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
          <span>{step === 1 ? "发送重置验证码" : "确认重置密码"}</span>
        </button>
      </form>
    </AuthShell>
  );
}
