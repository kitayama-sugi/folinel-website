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
import { isPrivateQuery } from "../features/auth/queryCache";
import { errorMessage } from "../lib/api";
import { buildSocialMeta } from "../lib/site";
import * as m from "../paraglide/messages.js";

export const Route = createFileRoute("/forgot-password")({
  head: () => ({
    meta: buildSocialMeta({
      title: m.forgot_meta_title(),
      description: m.forgot_meta_description(),
      pathname: "/forgot-password",
      noIndex: true,
    }),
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
        await queryClient.cancelQueries({ predicate: isPrivateQuery });
        queryClient.removeQueries({ predicate: isPrivateQuery });
        setSessionToken(null);
        setNewPassword("");
        setCode("");
        setComplete(true);
        setNotice(m.forgot_reset_success());
      } else {
        const delivery = await requestPasswordReset(email);
        countdown.start(delivery.resendAfter);
        setStep(2);
        setNotice(m.forgot_code_sent());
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
      title={m.forgot_title()}
      subtitle={
        step === 1
          ? m.forgot_subtitle_step1()
          : m.forgot_subtitle_step2({ email: email.trim() })
      }
      footer={
        <>
          <span>{m.forgot_remembered()}</span>
          <Link to="/login">{m.forgot_back_login()}</Link>
        </>
      }
    >
      {complete ? (
        <div className="auth-form">
          <p className="form-notice" role="status">
            {notice}
          </p>
          <Link to="/login" className="cta-primary auth-submit">
            {m.forgot_sign_in_again()}
          </Link>
        </div>
      ) : (
        <form className="auth-form" onSubmit={handleSubmit} aria-busy={busy}>
          <fieldset className="form-fields" disabled={busy}>
            {step === 1 ? (
              <label className="field">
                <span>{m.forgot_email_label()}</span>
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
                  <span>{m.forgot_code_label()}</span>
                  <input
                    type="text"
                    required
                    pattern="[0-9]{6}"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={6}
                    placeholder={m.auth_code_placeholder()}
                    value={code}
                    onChange={(event) => setCode(event.target.value)}
                  />
                </label>
                <label className="field">
                  <span>{m.forgot_new_password_label()}</span>
                  <input
                    type="password"
                    required
                    minLength={8}
                    maxLength={128}
                    autoComplete="new-password"
                    placeholder={m.auth_password_length_placeholder()}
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
                    {m.forgot_change_email()}
                  </button>
                  <button
                    type="button"
                    className="text-action-btn"
                    disabled={countdown.remaining > 0}
                    onClick={() => void submit(false)}
                  >
                    {countdown.remaining
                      ? m.auth_resend_in({ seconds: countdown.remaining })
                      : m.auth_resend_code()}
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
                  ? m.auth_processing()
                  : step === 1
                    ? countdown.remaining
                      ? m.auth_retry_in({ seconds: countdown.remaining })
                      : m.forgot_send_code()
                    : m.forgot_confirm_submit()}
              </span>
            </button>
          </fieldset>
        </form>
      )}
    </AuthShell>
  );
}
