import { createFileRoute, Link } from "@tanstack/react-router";
import { Eye, EyeOff } from "lucide-react";
import { useState, type FormEvent } from "react";
import { AuthShell } from "../features/auth/AuthShell";
import { useMutation } from "@tanstack/react-query";
import { signIn } from "../features/auth/api";
import { validateExtensionCode } from "../features/extension-login/api";
import {
  useAuthCompletion,
  useResendCountdown,
  retrySeconds,
} from "../features/auth/hooks";
import { errorMessage } from "../lib/api";
import { buildSocialMeta } from "../lib/site";
import * as m from "../paraglide/messages.js";

export const Route = createFileRoute("/login")({
  validateSearch: (
    search: Record<string, unknown>,
  ): { extensionCode?: string; library?: string } => ({
    extensionCode: validateExtensionCode(search.extensionCode),
    library:
      typeof search.library === "string" && search.library.length <= 128
        ? search.library
        : undefined,
  }),
  head: () => ({
    meta: [
      { name: "referrer", content: "no-referrer" },
      ...buildSocialMeta({
        title: m.login_meta_title(),
        description: m.login_meta_description(),
        pathname: "/login",
        noIndex: true,
      }),
    ],
  }),
  component: LoginPage,
});

function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const { extensionCode, library } = Route.useSearch();
  const completeAuth = useAuthCompletion(extensionCode, library);
  const login = useMutation({
    mutationFn: async () => {
      const normalizedEmail = email.trim().toLowerCase();
      const token = await signIn(email, password);
      setPassword("");
      await completeAuth(token, normalizedEmail);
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
      title={m.login_title()}
      subtitle={m.login_subtitle()}
      footer={
        <>
          <span>{m.login_no_account()}</span>
          <Link to="/register">{m.login_create_account()}</Link>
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
            <span>{m.auth_email_label()}</span>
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
              <label htmlFor="login-password">{m.auth_password_label()}</label>
              <Link to="/forgot-password" className="field-inline-link">
                {m.login_forgot_password()}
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
                placeholder={m.login_password_placeholder()}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <button
                type="button"
                className="input-eye-btn"
                aria-label={
                  showPassword ? m.auth_hide_password() : m.auth_show_password()
                }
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
                ? m.login_submitting()
                : countdown.remaining
                  ? m.auth_retry_in({ seconds: countdown.remaining })
                  : m.login_submit()}
            </span>
          </button>
        </fieldset>
      </form>
    </AuthShell>
  );
}
