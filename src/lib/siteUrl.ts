import { BASE_URL } from "./constants";

/**
 * Resolve the public origin from an incoming Request (Route Handlers) or an
 * explicit host header, falling back to BASE_URL so unit tests and canonical
 * production defaults remain stable.
 */
export function resolveOriginFromRequest(request?: Request | null): string {
  if (!request) return BASE_URL;
  try {
    const url = new URL(request.url);
    const forwardedHost = request.headers.get("x-forwarded-host");
    const host = (forwardedHost ?? request.headers.get("host") ?? url.host)
      .split(",")[0]
      ?.trim();
    if (!host) return BASE_URL;
    const forwardedProto = request.headers
      .get("x-forwarded-proto")
      ?.split(",")[0]
      ?.trim();
    const isLocal =
      host.startsWith("localhost") ||
      host.startsWith("127.0.0.1") ||
      host.startsWith("[::1]");
    const proto = forwardedProto || (isLocal ? "http" : "https");
    return `${proto}://${host}`;
  } catch {
    return BASE_URL;
  }
}

export function resolveOriginFromHeaders(
  headerList: { get(name: string): string | null } | null | undefined,
): string {
  if (!headerList) return BASE_URL;
  const rawHost =
    headerList.get("x-forwarded-host") ?? headerList.get("host") ?? "";
  const host = rawHost.split(",")[0]?.trim();
  if (!host) return BASE_URL;
  const forwardedProto = headerList
    .get("x-forwarded-proto")
    ?.split(",")[0]
    ?.trim();
  const isLocal =
    host.startsWith("localhost") ||
    host.startsWith("127.0.0.1") ||
    host.startsWith("[::1]");
  const proto = forwardedProto || (isLocal ? "http" : "https");
  return `${proto}://${host}`;
}
