// Shared by the browser, Vite and the Worker; never include account endpoints here.
export const PUBLIC_API_ENDPOINTS = {
  releases: "/api/v1/releases/latest",
  pricing: "/api/v1/pricing",
  notice: "/api/v1/site-notice",
} as const;
export const DEFAULT_PUBLIC_API_ORIGIN = "https://api.whispera.ink";

export function publicApiOrigin(
  value: string,
  { allowLocalHttp = false }: { allowLocalHttp?: boolean } = {},
): string {
  try {
    // An origin only: reject credentials, paths, query/hash and URL parser repairs.
    if (/[\\\s\p{Cc}]/u.test(value) || !/^https?:\/\/[^/?#]+\/?$/i.test(value))
      throw new Error();
    const url = new URL(value);
    const secure = url.protocol === "https:";
    const localHttp =
      allowLocalHttp &&
      url.protocol === "http:" &&
      ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
    if (
      (!secure && !localHttp) ||
      url.username ||
      url.password ||
      url.pathname !== "/" ||
      url.search ||
      url.hash
    )
      throw new Error();
    return url.origin;
  } catch {
    // Configuration can contain secrets by mistake; do not echo it in diagnostics.
    throw new Error(
      "Expected an HTTPS API origin (loopback HTTP is allowed only in development)",
    );
  }
}
