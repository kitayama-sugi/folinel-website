import { useSyncExternalStore } from "react";

const SESSION_KEY = "lateron.website.session.v1";
const SESSION_EMAIL_KEY = "lateron.website.session-email.v1";
let memoryToken: string | null | undefined;
let memoryEmail: string | null | undefined;
let verifiedUserId: string | null = null;
let revision = 0;
let storageListenerAttached = false;
const listeners = new Set<() => void>();

function readStorageItem(key: string): string | null {
  if (typeof window === "undefined") return null;
  try {
    const local = window.localStorage?.getItem(key);
    if (local) return local;
  } catch {
    // Ignore storage read failures and try fallback storage.
  }
  try {
    return window.sessionStorage?.getItem(key) ?? null;
  } catch {
    return null;
  }
}

function writeStorageItem(key: string, value: string | null): void {
  if (typeof window === "undefined") return;
  let primary: Storage | undefined;
  try {
    primary = window.localStorage ?? window.sessionStorage;
    if (primary) {
      if (value) primary.setItem(key, value);
      else primary.removeItem(key);
    }
  } catch {
    // A blocked storage provider still permits a session in memory.
  }
  try {
    const legacy = window.sessionStorage;
    if (legacy && legacy !== primary) {
      legacy.removeItem(key);
    }
  } catch {
    // Even accessing a storage property can throw in restricted contexts.
  }
}

function emit(): void {
  listeners.forEach((notify) => notify());
}

function ensureStorageSync(): void {
  if (
    storageListenerAttached ||
    typeof window === "undefined" ||
    typeof window.addEventListener !== "function"
  ) {
    return;
  }
  storageListenerAttached = true;
  window.addEventListener("storage", (event) => {
    if (
      event.key !== null &&
      event.key !== SESSION_KEY &&
      event.key !== SESSION_EMAIL_KEY
    ) {
      return;
    }
    const previous = memoryToken;
    memoryToken = undefined;
    memoryEmail = undefined;
    if (previous !== getSessionToken()) {
      verifiedUserId = null;
      revision++;
    }
    emit();
  });
}

// Only browser state is retained: prerendering must never share a user's session.
export function getSessionToken(): string | null {
  if (typeof window === "undefined") return null;
  ensureStorageSync();
  if (memoryToken !== undefined) return memoryToken;
  memoryToken = readStorageItem(SESSION_KEY);
  return memoryToken;
}

export function getSessionEmail(): string | null {
  if (typeof window === "undefined") return null;
  ensureStorageSync();
  if (!getSessionToken()) return null;
  if (memoryEmail !== undefined) return memoryEmail;
  memoryEmail = readStorageItem(SESSION_EMAIL_KEY);
  return memoryEmail;
}

export function setSessionEmail(email: string | null): void {
  if (typeof window === "undefined") return;
  const normalized = email?.trim() || null;
  if (memoryEmail === normalized) return;
  memoryEmail = normalized;
  writeStorageItem(SESSION_EMAIL_KEY, normalized);
  emit();
}

export function setSessionToken(
  token: string | null,
  email?: string | null,
): void {
  if (typeof window === "undefined") return;
  if (token !== getSessionToken()) {
    revision++;
    verifiedUserId = null;
    email ??= null;
  }
  memoryToken = token;
  writeStorageItem(SESSION_KEY, token);
  if (!token) {
    memoryEmail = null;
    writeStorageItem(SESSION_EMAIL_KEY, null);
  } else if (email !== undefined) {
    const normalized = email?.trim() || null;
    memoryEmail = normalized;
    writeStorageItem(SESSION_EMAIL_KEY, normalized);
  }
  emit();
}

// Scope browser caches without putting credentials in query keys.
export function sessionRevision() {
  return revision;
}

export function verifySessionUser(token: string | null, id: string) {
  if (!token || token !== getSessionToken() || verifiedUserId === id) return;
  verifiedUserId = id;
  emit();
}

export function getVerifiedUserId() {
  return getSessionToken() ? verifiedUserId : null;
}

export function useVerifiedUserId() {
  return useSyncExternalStore(subscribeSession, getVerifiedUserId, () => null);
}

export function subscribeSession(notify: () => void) {
  ensureStorageSync();
  listeners.add(notify);
  return () => {
    listeners.delete(notify);
  };
}

export function useSessionToken() {
  return useSyncExternalStore(subscribeSession, getSessionToken, () => null);
}

export function useSessionEmail() {
  return useSyncExternalStore(subscribeSession, getSessionEmail, () => null);
}
