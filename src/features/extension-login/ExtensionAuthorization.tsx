import { Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { AuthShell } from "../auth/AuthShell";
import { getAccountSession, type AccountSession } from "../auth/api";
import { getSessionToken } from "../auth/session";
import { useResendCountdown, retrySeconds } from "../auth/hooks";
import { ApiError } from "../../lib/api";
import { getLocale } from "../../paraglide/runtime.js";
import * as m from "../../paraglide/messages.js";
import {
  decideExtensionLogin,
  extensionErrorMessage,
  reviewExtensionLogin,
  type ExtensionReview,
} from "./api";

export function ExtensionAuthorization({
  userCode,
  token,
}: {
  userCode?: string;
  token: string | null;
}) {
  const [session, setSession] = useState<AccountSession>();
  const [review, setReview] = useState<ExtensionReview>();
  const [error, setError] = useState<unknown>();
  const [busy, setBusy] = useState(false);
  const [expired, setExpired] = useState(false);
  const controller = useRef<AbortController | null>(null);
  const running = useRef(false);
  const countdown = useResendCountdown();

  function isCurrent(request: AbortController) {
    return (
      !request.signal.aborted &&
      controller.current === request &&
      getSessionToken() === token
    );
  }

  async function load() {
    if (!userCode || !token) return;
    controller.current?.abort();
    const request = new AbortController();
    controller.current = request;
    running.current = true;
    setBusy(true);
    setError(undefined);
    setReview(undefined);
    setSession(undefined);
    try {
      const account = await getAccountSession(request.signal);
      if (!isCurrent(request)) return;
      const data = await reviewExtensionLogin(userCode, request.signal);
      if (!isCurrent(request)) return;
      setSession(account);
      setReview(data);
    } catch (failure) {
      if (isCurrent(request)) {
        setError(failure);
        countdown.start(retrySeconds(failure));
      }
    } finally {
      if (isCurrent(request)) {
        running.current = false;
        setBusy(false);
      }
    }
  }

  useEffect(() => {
    void load();
    return () => controller.current?.abort();
  }, [userCode, token]);

  useEffect(() => {
    if (!review) return;
    const update = () => setExpired(Date.parse(review.expiresAt) <= Date.now());
    update();
    const timer = window.setInterval(update, 1000);
    return () => window.clearInterval(timer);
  }, [review]);

  async function decide(decision: "approve" | "deny") {
    if (
      !userCode ||
      !token ||
      running.current ||
      busy ||
      error ||
      !session ||
      review?.status !== "pending" ||
      Date.parse(review.expiresAt) <= Date.now() ||
      countdown.remaining ||
      getSessionToken() !== token
    )
      return;
    // 决定只由按钮触发；失败后必须重新查看状态，刷新绝不重发决定。
    controller.current?.abort();
    const request = new AbortController();
    controller.current = request;
    running.current = true;
    setBusy(true);
    try {
      const status = await decideExtensionLogin(
        userCode,
        decision,
        request.signal,
      );
      if (isCurrent(request)) setReview({ ...review, status });
    } catch (failure) {
      if (isCurrent(request)) {
        setError(failure);
        setReview(undefined);
        countdown.start(retrySeconds(failure));
      }
    } finally {
      if (isCurrent(request)) {
        running.current = false;
        setBusy(false);
      }
    }
  }

  const done = review && review.status !== "pending";
  const authError =
    error instanceof ApiError &&
    (error.status === 401 ||
      (error.status === 403 && !error.code.startsWith("EXTENSION_LOGIN_")) ||
      error.code === "EXTENSION_LOGIN_APPROVAL_INVALID");

  return (
    <AuthShell title={m.extension_title()} subtitle={m.extension_subtitle()}>
      <div className="auth-form" aria-busy={busy}>
        {!userCode ? (
          <p className="form-notice" role="alert">
            {m.extension_invalid()}
          </p>
        ) : (
          <>
            {(!token || authError) && (
              <>
                <p>{m.extension_auth()}</p>
                <Link
                  className="cta-primary auth-submit"
                  to="/login"
                  search={{ extensionCode: userCode }}
                >
                  {m.extension_login()}
                </Link>
              </>
            )}
            {token && (
              <>
                {busy && <p role="status">{m.account_loading()}</p>}
                {error != null && (
                  <p className="form-notice" role="alert">
                    {extensionErrorMessage(error)}
                  </p>
                )}
                {session && (
                  <p>{m.extension_account({ email: session.user.email })}</p>
                )}
                {review && (
                  <>
                    <p>{m.extension_client({ name: review.clientName })}</p>
                    <p>
                      {m.extension_expiry({
                        date: new Date(review.expiresAt).toLocaleString(
                          getLocale(),
                        ),
                      })}
                    </p>
                    {done ? (
                      <div role="status">
                        <p>
                          {review.status === "approved"
                            ? m.extension_approved()
                            : m.extension_denied()}
                        </p>
                        <p>{m.extension_return()}</p>
                      </div>
                    ) : (
                      <>
                        {expired && (
                          <p className="form-notice" role="alert">
                            {m.extension_expired()}
                          </p>
                        )}
                        <button
                          type="button"
                          className="cta-primary auth-submit"
                          disabled={
                            busy ||
                            expired ||
                            !!error ||
                            countdown.remaining > 0
                          }
                          onClick={() => void decide("approve")}
                        >
                          {m.extension_allow()}
                        </button>
                        <button
                          type="button"
                          className="cta-secondary auth-submit"
                          disabled={
                            busy ||
                            expired ||
                            !!error ||
                            countdown.remaining > 0
                          }
                          onClick={() => void decide("deny")}
                        >
                          {m.extension_refuse()}
                        </button>
                      </>
                    )}
                  </>
                )}
                {error != null && !authError && (
                  <button
                    type="button"
                    className="cta-secondary"
                    disabled={busy || countdown.remaining > 0}
                    onClick={() => void load()}
                  >
                    {countdown.remaining
                      ? m.auth_retry_in({ seconds: countdown.remaining })
                      : m.account_reload()}
                  </button>
                )}
              </>
            )}
          </>
        )}
      </div>
    </AuthShell>
  );
}
