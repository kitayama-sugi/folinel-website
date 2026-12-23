import { ApiError, apiRequest } from "../../lib/api";
import * as m from "../../paraglide/messages.js";
import { getSessionToken, setSessionToken, verifySessionUser } from "./session";

export interface CodeDelivery {
  expiresAt: string;
  resendAfter: number;
}
export interface AccountUser {
  id: string;
  email: string;
  emailVerified: boolean;
  name?: string;
  role?: string;
}
export interface AccountSession {
  user: AccountUser;
  session: { id: string; expiresAt: string };
}

const emailValue = (email: string) => email.trim().toLowerCase();

export async function signIn(email: string, password: string) {
  const response = await apiRequest<{ token: string; user: AccountUser }>(
    "/api/auth/sign-in/email",
    {
      method: "POST",
      body: { email: emailValue(email), password, rememberMe: false },
    },
  );
  // The native body contains a raw token; only the Bearer plugin's signed header is usable.
  if (!response.authToken)
    throw new ApiError(
      m.auth_error_login_token_missing(),
      502,
      "AUTH_TOKEN_MISSING",
    );
  return response.authToken;
}

export async function requestRegistration(email: string, password: string) {
  return (
    await apiRequest<{ data: CodeDelivery }>("/api/v1/auth/register", {
      method: "POST",
      body: { email: emailValue(email), password },
    })
  ).body.data;
}
export async function resendRegistration(email: string) {
  return (
    await apiRequest<{ data: CodeDelivery }>("/api/v1/auth/resend", {
      method: "POST",
      body: { email: emailValue(email) },
    })
  ).body.data;
}
export async function verifyRegistration(
  email: string,
  otp: string,
  password: string,
) {
  const response = await apiRequest<{
    data: { token: string; user: AccountUser };
  }>("/api/v1/auth/verify-registration", {
    method: "POST",
    body: { email: emailValue(email), otp, password },
  });
  const token = response.authToken ?? response.body.data?.token;
  if (!token)
    throw new ApiError(
      m.auth_error_register_token_missing(),
      502,
      "AUTH_TOKEN_MISSING",
    );
  return token;
}
export async function requestPasswordReset(email: string) {
  return (
    await apiRequest<{ data: CodeDelivery }>(
      "/api/v1/auth/password-reset/request",
      {
        method: "POST",
        body: { email: emailValue(email) },
      },
    )
  ).body.data;
}
export async function confirmPasswordReset(
  email: string,
  otp: string,
  password: string,
) {
  await apiRequest("/api/v1/auth/password-reset/confirm", {
    method: "POST",
    body: { email: emailValue(email), otp, password },
  });
}
export async function getAccountSession(signal?: AbortSignal) {
  const token = getSessionToken();
  const { body } = await apiRequest<AccountSession | null>(
    "/api/auth/get-session",
    { authenticated: true, signal },
  );
  if (body === null) {
    if (getSessionToken() === token) setSessionToken(null);
    throw new ApiError(m.auth_error_session_expired(), 401, "UNAUTHORIZED");
  }
  if (
    typeof body?.user?.id !== "string" ||
    !body.user.id.trim() ||
    !body.user.email ||
    !body.session?.id
  )
    throw new ApiError(m.auth_error_session_invalid(), 502, "INVALID_RESPONSE");
  if (!signal?.aborted) verifySessionUser(token, body.user.id);
  return body;
}
export async function signOut() {
  await apiRequest("/api/auth/sign-out", {
    method: "POST",
    body: {},
    authenticated: true,
  });
}
