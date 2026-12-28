export function sanitizeActionUrl(
  value: unknown,
  { allowLocalHttp = false }: { allowLocalHttp?: boolean } = {},
): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed || /[\\\p{Cc}]/u.test(trimmed)) return null;
  try {
    if (trimmed.startsWith("/") && !trimmed.startsWith("//")) {
      const decoded = decodeURIComponent(trimmed);
      if (decoded.startsWith("//") || /[\\\p{Cc}]/u.test(decoded)) return null;
      const local = new URL(trimmed, "https://lateron.invalid");
      if (local.pathname.startsWith("//")) return null;
      return `${local.pathname}${local.search}${local.hash}`;
    }
    if (!/^https?:\/\//i.test(trimmed)) return null;
    const url = new URL(trimmed);
    if (url.username || url.password) return null;
    if (
      url.protocol === "https:" ||
      (allowLocalHttp &&
        url.protocol === "http:" &&
        ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname))
    )
      return url.href;
  } catch {
    /* Malformed URLs are unavailable, not executable actions. */
  }
  return null;
}

export function isExternalActionUrl(url: string): boolean {
  return /^https?:\/\//i.test(url);
}
