// A missing preference and a blocked browser storage provider need different
// handling for user data such as conversation history.
export function readLocalValue(key: string) {
  if (typeof window === "undefined") return { ok: false, value: null };
  try {
    return { ok: true, value: window.localStorage.getItem(key) };
  } catch {
    return { ok: false, value: null };
  }
}

export function writeLocalValue(key: string, value: string): boolean {
  if (typeof window === "undefined") return false;
  try {
    window.localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}
