// Map only requests originating at this Vite server, never arbitrary origins.
export function apiProxyOrigin(
  origin: string | undefined,
  host: string | undefined,
  target: string,
) {
  return origin && host && origin === `http://${host}`
    ? new URL(target).origin
    : origin;
}
