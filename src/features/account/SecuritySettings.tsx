import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Mail } from "lucide-react";
import { useState, type FormEvent } from "react";
import { useResendCountdown, retrySeconds } from "../auth/hooks";
import { errorMessage } from "../../lib/api";
import { changePassword, confirmEmailChange, requestEmailChange } from "./api";

export function SecuritySettings({ email }: { email: string }) {
  const [currentPassword, setCurrentPassword] = useState("");
  const [nextPassword, setNextPassword] = useState("");
  const [passwordNotice, setPasswordNotice] = useState("");
  const [nextEmail, setNextEmail] = useState("");
  const [emailCode, setEmailCode] = useState("");
  const [sentEmail, setSentEmail] = useState("");
  const [emailNotice, setEmailNotice] = useState("");
  const queryClient = useQueryClient();
  const countdown = useResendCountdown();
  const password = useMutation({
    mutationFn: () => changePassword(currentPassword, nextPassword),
  });
  const sendEmail = useMutation({
    mutationFn: () => requestEmailChange(nextEmail),
  });
  const confirmEmail = useMutation({
    mutationFn: () => confirmEmailChange(sentEmail, emailCode),
  });
  const emailBusy = sendEmail.isPending || confirmEmail.isPending;
  const targetEmail = nextEmail.trim().toLowerCase();

  async function handlePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (password.isPending) return;
    setPasswordNotice("");
    try {
      await password.mutateAsync();
      setCurrentPassword("");
      setNextPassword("");
      setPasswordNotice(
        "密码已更新，其他设备的登录会话已退出，当前会话保持登录。",
      );
    } catch {
      /* The mutation error is displayed below. */
    }
  }

  async function handleSendEmail(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (emailBusy || countdown.remaining) return;
    setEmailNotice("");
    confirmEmail.reset();
    try {
      const delivery = await sendEmail.mutateAsync();
      setSentEmail(delivery.newEmail);
      setEmailCode("");
      countdown.start(60);
      setEmailNotice(
        `验证码已发送至 ${delivery.newEmail}，验证成功前不会更换原邮箱。`,
      );
    } catch (error) {
      countdown.start(retrySeconds(error));
    }
  }

  async function handleConfirmEmail(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (emailBusy || !sentEmail || targetEmail !== sentEmail) return;
    setEmailNotice("");
    sendEmail.reset();
    try {
      const user = await confirmEmail.mutateAsync();
      queryClient.setQueryData(
        ["account", "session"],
        (old: { user: Record<string, unknown> } | undefined) =>
          old
            ? {
                ...old,
                user: {
                  ...old.user,
                  email: user.email,
                  emailVerified: user.emailVerified,
                },
              }
            : old,
      );
      void queryClient.invalidateQueries({ queryKey: ["account", "session"] });
      setEmailCode("");
      setSentEmail("");
      setNextEmail("");
      setEmailNotice("绑定邮箱已更换，其他登录会话已退出。当前会话保持登录。");
    } catch {
      /* The mutation error is displayed below. */
    }
  }

  return (
    <div className="account-stack">
      <header className="account-section-head">
        <h1>账号安全</h1>
        <p>修改登录密码或更换账号绑定的电子邮箱。</p>
      </header>
      <div className="account-panel">
        <h2>修改登录密码</h2>
        <form
          className="account-form"
          onSubmit={handlePassword}
          aria-busy={password.isPending}
        >
          <fieldset className="form-fields" disabled={password.isPending}>
            <label className="field">
              <span>当前密码</span>
              <input
                type="password"
                required
                maxLength={128}
                autoComplete="current-password"
                placeholder="输入当前密码"
                value={currentPassword}
                onChange={(event) => setCurrentPassword(event.target.value)}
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
                value={nextPassword}
                onChange={(event) => setNextPassword(event.target.value)}
              />
            </label>
            {passwordNotice && (
              <p className="form-notice" role="status">
                {passwordNotice}
              </p>
            )}
            {password.error && (
              <p className="form-notice" role="alert">
                {errorMessage(password.error)}
              </p>
            )}
            <div>
              <button
                type="submit"
                className="cta-primary"
                disabled={password.isPending}
              >
                {password.isPending ? "正在更新…" : "更新密码"}
              </button>
            </div>
          </fieldset>
        </form>
      </div>
      <div className="account-panel">
        <h2>更换绑定邮箱</h2>
        <p className="panel-desc">
          当前邮箱：{email}。为保护账号，需要在登录后的 15
          分钟内申请并确认；如提示登录过久，请重新登录。
        </p>
        <form
          className="account-form"
          onSubmit={handleSendEmail}
          aria-busy={emailBusy}
        >
          <fieldset className="form-fields" disabled={emailBusy}>
            <label className="field">
              <span>新邮箱地址</span>
              <div className="inline-form">
                <input
                  type="email"
                  required
                  maxLength={254}
                  autoComplete="email"
                  placeholder="new@example.com"
                  value={nextEmail}
                  onChange={(event) => {
                    setNextEmail(event.target.value);
                    setEmailNotice("");
                  }}
                />
                <button
                  type="submit"
                  className="cta-secondary"
                  disabled={emailBusy || countdown.remaining > 0}
                >
                  <Mail size={14} aria-hidden="true" />
                  <span>
                    {sendEmail.isPending
                      ? "正在发送…"
                      : countdown.remaining
                        ? `${countdown.remaining} 秒后重发`
                        : "发送验证码"}
                  </span>
                </button>
              </div>
            </label>
          </fieldset>
        </form>
        <form
          className="account-form"
          onSubmit={handleConfirmEmail}
          aria-busy={emailBusy}
        >
          <fieldset
            className="form-fields"
            disabled={emailBusy || !sentEmail || targetEmail !== sentEmail}
          >
            <label className="field">
              <span>新邮箱验证码</span>
              <input
                type="text"
                required
                pattern="[0-9]{6}"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                placeholder="输入 6 位验证码"
                value={emailCode}
                onChange={(event) => setEmailCode(event.target.value)}
              />
            </label>
            <div>
              <button
                type="submit"
                className="cta-primary"
                disabled={emailBusy || !sentEmail || targetEmail !== sentEmail}
              >
                {confirmEmail.isPending ? "正在确认…" : "确认更换邮箱"}
              </button>
            </div>
          </fieldset>
        </form>
        {emailNotice && (
          <p className="form-notice" role="status">
            {emailNotice}
          </p>
        )}
        {(sendEmail.error || confirmEmail.error) && (
          <p className="form-notice" role="alert">
            {errorMessage(sendEmail.error ?? confirmEmail.error)}
          </p>
        )}
      </div>
    </div>
  );
}
