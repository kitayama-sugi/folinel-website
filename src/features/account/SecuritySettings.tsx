import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Mail } from "lucide-react";
import { useState, type FormEvent } from "react";
import { useResendCountdown, retrySeconds } from "../auth/hooks";
import { sessionRevision, setSessionEmail } from "../auth/session";
import { errorMessage } from "../../lib/api";
import * as m from "../../paraglide/messages.js";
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
      setPasswordNotice(m.security_password_updated());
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
      setEmailNotice(m.security_email_code_sent({ email: delivery.newEmail }));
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
      const revision = sessionRevision();
      const user = await confirmEmail.mutateAsync();
      if (sessionRevision() !== revision) return;
      queryClient.setQueryData(
        ["account", "session", revision],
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
      setSessionEmail(user.email);
      setEmailCode("");
      setSentEmail("");
      setNextEmail("");
      setEmailNotice(m.security_email_updated());
    } catch {
      /* The mutation error is displayed below. */
    }
  }

  return (
    <div className="account-stack">
      <header className="account-section-head">
        <h1>{m.security_title()}</h1>
        <p>{m.security_desc()}</p>
      </header>
      <div className="account-panel">
        <h2>{m.security_password_title()}</h2>
        <form
          className="account-form"
          onSubmit={handlePassword}
          aria-busy={password.isPending}
        >
          <fieldset className="form-fields" disabled={password.isPending}>
            <label className="field">
              <span>{m.security_current_password()}</span>
              <input
                type="password"
                required
                maxLength={128}
                autoComplete="current-password"
                placeholder={m.security_current_password_placeholder()}
                value={currentPassword}
                onChange={(event) => setCurrentPassword(event.target.value)}
              />
            </label>
            <label className="field">
              <span>{m.security_new_password()}</span>
              <input
                type="password"
                required
                minLength={8}
                maxLength={128}
                autoComplete="new-password"
                placeholder={m.auth_password_length_placeholder()}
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
                {password.isPending
                  ? m.security_password_updating()
                  : m.security_password_submit()}
              </button>
            </div>
          </fieldset>
        </form>
      </div>
      <div className="account-panel">
        <h2>{m.security_email_title()}</h2>
        <p className="panel-desc">{m.security_email_desc({ email })}</p>
        <form
          className="account-form"
          onSubmit={handleSendEmail}
          aria-busy={emailBusy}
        >
          <fieldset className="form-fields" disabled={emailBusy}>
            <label className="field">
              <span>{m.security_new_email_label()}</span>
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
                      ? m.security_email_sending()
                      : countdown.remaining
                        ? m.auth_resend_in({ seconds: countdown.remaining })
                        : m.security_email_send_code()}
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
              <span>{m.security_email_code_label()}</span>
              <input
                type="text"
                required
                pattern="[0-9]{6}"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                placeholder={m.security_email_code_placeholder()}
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
                {confirmEmail.isPending
                  ? m.security_email_confirming()
                  : m.security_email_confirm_submit()}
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
