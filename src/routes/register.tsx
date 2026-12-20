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
import { buildSocialMeta } from "../lib/site";
import * as m from "../paraglide/messages.js";

export const Route = createFileRoute("/register")({
  head: () => ({
    meta: buildSocialMeta({
      title: m.register_meta_title(),
      description: m.register_meta_description(),
      pathname: "/register",
      noIndex: true,
    }),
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
        const normalizedEmail = email.trim().toLowerCase();
        const token = await verifyRegistration(email, code, password);
        setPassword("");
        setCode("");
        await completeAuth(token, normalizedEmail);
      } else {
        const delivery =
          action === "resend"
            ? await resendRegistration(email)
            : await requestRegistration(email, password);
        countdown.start(delivery.resendAfter);
        setStep(2);
        setNotice(m.register_code_sent());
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
      title={step === 1 ? m.register_title_step1() : m.register_title_step2()}
      subtitle={
        step === 1
          ? m.register_subtitle_step1()
          : m.register_subtitle_step2({ email: email.trim() })
      }
      footer={
        <>
          <span>{m.register_have_account()}</span>
          <Link to="/login">{m.register_go_login()}</Link>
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
                <span>{m.auth_email_label()}</span>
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
                <label htmlFor="register-password">
                  {m.register_password_label()}
                </label>
                <div className="input-with-action">
                  <input
                    id="register-password"
                    type={showPassword ? "text" : "password"}
                    required
                    minLength={8}
                    maxLength={128}
                    autoComplete="new-password"
                    placeholder={m.auth_password_length_placeholder()}
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                  />
                  <button
                    type="button"
                    className="input-eye-btn"
                    aria-label={
                      showPassword
                        ? m.auth_hide_password()
                        : m.auth_show_password()
                    }
                    aria-pressed={showPassword}
                    onClick={() => setShowPassword((previous) => !previous)}
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
                <small className="field-hint">
                  {m.register_password_hint()}
                </small>
              </div>
            </>
          ) : (
            <>
              <label className="field">
                <span>{m.register_code_label()}</span>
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
                  {m.register_edit_credentials()}
                </button>
                <button
                  type="button"
                  className="text-action-btn"
                  disabled={countdown.remaining > 0}
                  onClick={() => void submit("resend")}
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
                    : m.register_send_code()
                  : m.register_verify_submit()}
            </span>
          </button>
        </fieldset>
      </form>
    </AuthShell>
  );
}
