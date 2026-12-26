import { BASE_URL } from "./constants";

const PRODUCTION_HOSTS: ReadonlySet<string> = new Set([
  "canadaspends.com",
  "www.canadaspends.com",
  "canadaspends.ferdousbhai.com",
]);

const LOCAL_HOSTS: ReadonlySet<string> = new Set([
  "localhost",
  "127.0.0.1",
  "[::1]",
]);

function firstHeaderValue(raw: string | null | undefined): string {
  if (!raw) return "";
  return raw.split(",")[0]?.trim() ?? "";
}

function resolveAllowedOrigin(
  rawHost: string | null | undefined,
  rawProto: string | null | undefined,
): string {
  const candidateHost = firstHeaderValue(rawHost);
  if (!candidateHost) return BASE_URL;

  // Reject whitespace, credentials, path/query/fragment injection, or control chars.
  if (/[\s/@\\?#]/.test(candidateHost)) {
    return BASE_URL;
  }

  let parsed: URL;
  try {
    parsed = new URL(`http://${candidateHost}`);
  } catch {
    return BASE_URL;
  }

  if (
    parsed.username !== "" ||
    parsed.password !== "" ||
    parsed.pathname !== "/" ||
    parsed.search !== "" ||
    parsed.hash !== ""
  ) {
    return BASE_URL;
  }

  const hostname = parsed.hostname.toLowerCase();
  const isProd = PRODUCTION_HOSTS.has(hostname);
  const isLocal = LOCAL_HOSTS.has(hostname);

  if (!isProd && !isLocal) {
    return BASE_URL;
  }

  // Disallow custom ports on production hosts.
  if (isProd && parsed.port !== "") {
    return BASE_URL;
  }

  const candidateProto = firstHeaderValue(rawProto).toLowerCase();
  const clampedProto =
    candidateProto === "http" || candidateProto === "https"
      ? candidateProto
      : null;

  // Production hosts always use https to prevent protocol-downgrade cache poisoning.
  const proto = isProd ? "https" : (clampedProto ?? "http");
  const normalizedHost = parsed.port ? `${hostname}:${parsed.port}` : hostname;
  return `${proto}://${normalizedHost}`;
}

/**
 * Resolve the public origin from an incoming Request (Route Handlers) or an
 * explicit host header, strictly allowlisting known hosts and clamping the
 * protocol to http/https before falling back to BASE_URL.
 */
export function resolveOriginFromRequest(request?: Request | null): string {
  if (!request) return BASE_URL;
  try {
    const url = new URL(request.url);
    const forwardedHost = request.headers.get("x-forwarded-host");
    const rawHost = forwardedHost ?? request.headers.get("host") ?? url.host;
    const rawProto =
      request.headers.get("x-forwarded-proto") ??
      url.protocol.replace(/:$/, "");
    return resolveAllowedOrigin(rawHost, rawProto);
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
  const rawProto = headerList.get("x-forwarded-proto");
  return resolveAllowedOrigin(rawHost, rawProto);
}
