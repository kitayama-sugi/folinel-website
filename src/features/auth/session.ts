import { useSyncExternalStore } from "react";

const SESSION_KEY = "lateron.website.session.v1";
const SESSION_EMAIL_KEY = "lateron.website.session-email.v1";
let memoryToken: string | null | undefined;
let memoryEmail: string | null | undefined;
let storageListenerAttached = false;
const listeners = new Set<() => void>();

function getStorage(): Storage | null {
  if (typeof window === "undefined") return null;
  return window.localStorage ?? window.sessionStorage ?? null;
}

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
  const primary = getStorage();
  try {
    if (primary) {
      if (value) primary.setItem(key, value);
      else primary.removeItem(key);
    }
  } catch {
    // A blocked storage provider still permits a session in memory.
  }
  if (
    window.localStorage &&
    window.sessionStorage &&
    primary === window.localStorage &&
    window.sessionStorage !== window.localStorage
  ) {
    try {
      window.sessionStorage.removeItem(key);
    } catch {
      // Ignore cleanup errors for legacy sessionStorage entries.
    }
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
    memoryToken = undefined;
    memoryEmail = undefined;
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
