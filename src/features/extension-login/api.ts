import { ApiError, apiRequest } from "../../lib/api";
import * as m from "../../paraglide/messages.js";

export function validateExtensionCode(value: unknown): string | undefined {
  return typeof value === "string" &&
    /^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{32}$/.test(value)
    ? value
    : undefined;
}

export function authCompletionDestination(extensionCode?: string) {
  const user_code = validateExtensionCode(extensionCode);
  return user_code
    ? { to: "/extension-authorize" as const, search: { user_code } }
    : { to: "/account" as const };
}

export interface ExtensionReview {
  userCode: string;
  clientName: string;
  status: "pending" | "approved" | "denied";
  expiresAt: string;
}

function requireCode(userCode: string) {
  if (!validateExtensionCode(userCode))
    throw new ApiError(m.extension_invalid(), 404, "EXTENSION_LOGIN_INVALID");
}
function invalidResponse(): never {
  throw new ApiError(m.extension_response(), 502, "INVALID_RESPONSE");
}

export async function reviewExtensionLogin(
  userCode: string,
  signal?: AbortSignal,
) {
  requireCode(userCode);
  const { body } = await apiRequest<{ data: ExtensionReview }>(
    "/api/v1/account/extension-login/review",
    { method: "POST", body: { userCode }, authenticated: true, signal },
  );
  const data = body?.data;
  if (
    !data ||
    data.userCode !== userCode ||
    typeof data.clientName !== "string" ||
    !data.clientName.trim() ||
    !["pending", "approved", "denied"].includes(data.status) ||
    typeof data.expiresAt !== "string" ||
    !Number.isFinite(Date.parse(data.expiresAt))
  )
    invalidResponse();
  return data;
}

export async function decideExtensionLogin(
  userCode: string,
  decision: "approve" | "deny",
  signal?: AbortSignal,
) {
  requireCode(userCode);
  const { body } = await apiRequest<{
    data: { status: "approved" | "denied" };
  }>(`/api/v1/account/extension-login/${decision}`, {
    method: "POST",
    body: { userCode },
    authenticated: true,
    signal,
  });
  const expected = decision === "approve" ? "approved" : "denied";
  if (body?.data?.status !== expected) invalidResponse();
  return body.data.status;
}

export function extensionErrorMessage(error: unknown) {
  if (!(error instanceof ApiError)) return m.extension_network();
  switch (error.code) {
    case "EXTENSION_LOGIN_INVALID":
      return m.extension_invalid();
    case "EXTENSION_LOGIN_EXPIRED":
      return m.extension_expired();
    case "EXTENSION_LOGIN_CLAIMED":
      return m.extension_claimed();
    case "EXTENSION_LOGIN_DENIED":
      return m.extension_denied();
    case "EXTENSION_LOGIN_APPROVAL_INVALID":
      return m.extension_approval_invalid();
    case "EXTENSION_LOGIN_PROCESSED":
      return m.extension_processed();
    case "RATE_LIMITED":
      return m.extension_rate();
    case "INVALID_RESPONSE":
      return m.extension_response();
  }
  if (error.status === 401 || error.status === 403) return m.extension_auth();
  return m.extension_network();
}
