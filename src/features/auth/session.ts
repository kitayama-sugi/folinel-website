import { useSyncExternalStore } from "react";

const SESSION_KEY = "lateron.website.session.v1";
let memoryToken: string | null | undefined;
const listeners = new Set<() => void>();

// Only browser state is retained: prerendering must never share a user's session.
export function getSessionToken(): string | null {
  if (typeof window === "undefined") return null;
  if (memoryToken !== undefined) return memoryToken;
  try {
    memoryToken = window.sessionStorage.getItem(SESSION_KEY);
  } catch {
    memoryToken = null;
  }
  return memoryToken;
}

export function setSessionToken(token: string | null) {
  if (typeof window === "undefined") return;
  memoryToken = token;
  try {
    if (token) window.sessionStorage.setItem(SESSION_KEY, token);
    else window.sessionStorage.removeItem(SESSION_KEY);
  } catch {
    // A blocked storage provider still permits a session until this tab closes.
  }
  listeners.forEach((notify) => notify());
}

export function subscribeSession(notify: () => void) {
  listeners.add(notify);
  return () => {
    listeners.delete(notify);
  };
}

export function useSessionToken() {
  return useSyncExternalStore(subscribeSession, getSessionToken, () => null);
}
