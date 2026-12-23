import { getVerifiedUserId } from "../../auth/session";
import { readLocalValue, writeLocalValue } from "../storage";

// Unscoped v1 keys have no verifiable owner. Never read or overwrite them.
function accountKey(base: string, owner: string | null) {
  return owner && owner === getVerifiedUserId() ? `${base}:${owner}` : null;
}

export function readAccountJson(base: string, owner: string | null) {
  const key = accountKey(base, owner);
  if (!key) return { ok: false, value: null };
  try {
    const { ok, value: raw } = readLocalValue(key);
    const value: unknown = raw === null ? null : JSON.parse(raw);
    return { ok, value };
  } catch {
    return { ok: false, value: null };
  }
}

export function writeAccountJson(
  base: string,
  owner: string | null,
  value: unknown,
) {
  const key = accountKey(base, owner);
  if (!key) return false;
  try {
    return writeLocalValue(key, JSON.stringify(value));
  } catch {
    return false;
  }
}
