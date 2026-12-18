import { apiRequest } from "../../lib/api";
import { getIntlLocale } from "../../lib/i18n";

export interface MembershipProfile {
  userId: string;
  memberships: Array<{
    plan: "pro" | "pro_plus";
    active: boolean;
    expiresAt: string | null;
  }>;
}
export interface AiPoints {
  eligible: boolean;
  membershipExpiresAt: string | null;
  unitScale: number;
  pricing: {
    version: string;
    inputUnitsPerCharacter: number;
    outputUnitsPerCharacter: number;
  };
  period: null | {
    id: string;
    startsAt: string;
    endsAt: string;
    grantedUnits: number;
    reservedUnits: number;
    spentUnits: number;
    availableUnits: number;
  };
}
const accountPath = "/api/v1/account";
export async function getMemberships(signal?: AbortSignal) {
  return (
    await apiRequest<{ data: MembershipProfile }>(
      `${accountPath}/memberships`,
      { authenticated: true, signal },
    )
  ).body.data;
}
export async function getAiPoints(signal?: AbortSignal) {
  return (
    await apiRequest<{ data: AiPoints }>(`${accountPath}/ai-points`, {
      authenticated: true,
      signal,
    })
  ).body.data;
}
export async function redeemMembership(code: string) {
  return (
    await apiRequest<{
      data: MembershipProfile & { codeId: string; replayed: boolean };
    }>(`${accountPath}/memberships/redeem`, {
      method: "POST",
      authenticated: true,
      body: { code: code.trim() },
    })
  ).body.data;
}
export async function changePassword(
  currentPassword: string,
  newPassword: string,
) {
  await apiRequest(`${accountPath}/password`, {
    method: "PATCH",
    authenticated: true,
    body: { currentPassword, newPassword },
  });
}
export async function requestEmailChange(newEmail: string) {
  return (
    await apiRequest<{ data: { newEmail: string; expiresAt: string } }>(
      `${accountPath}/email-change/request`,
      {
        method: "POST",
        authenticated: true,
        body: { newEmail: newEmail.trim().toLowerCase() },
      },
    )
  ).body.data;
}
export async function confirmEmailChange(newEmail: string, otp: string) {
  return (
    await apiRequest<{
      data: { id: string; email: string; emailVerified: true };
    }>(`${accountPath}/email-change/confirm`, {
      method: "POST",
      authenticated: true,
      body: { newEmail: newEmail.trim().toLowerCase(), otp },
    })
  ).body.data;
}
export function currentMembership(profile?: MembershipProfile) {
  const active =
    profile?.memberships.find(
      (item) => item.plan === "pro_plus" && item.active,
    ) ??
    profile?.memberships.find((item) => item.plan === "pro" && item.active);
  return {
    label: active ? (active.plan === "pro_plus" ? "Pro+" : "Pro") : "Free",
    expiresAt: active?.expiresAt ?? null,
  };
}
export function formatAccountDate(value: string | null | undefined) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat(getIntlLocale(), {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}
export function formatPoints(units: number, scale: number) {
  return new Intl.NumberFormat(getIntlLocale(), {
    maximumFractionDigits: 3,
  }).format(units / scale);
}
