/*
 * Locale negotiation middleware for en / fr path prefixes.
 */
import { type NextRequest, NextResponse } from "next/server";
import { locales } from "./locales";

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  const pathnameHasLocale = locales.some(
    (locale) => pathname.startsWith(`/${locale}/`) || pathname === `/${locale}`,
  );

  const pathnameIsPostHog = pathname === "/ph" || pathname.startsWith("/ph/");
  const pathnameIsApi = pathname.startsWith("/api/");
  const pathnameIsFeeds = pathname.startsWith("/feeds/");
  const pathnameIsSitemap = pathname === "/sitemap.xml";
  const pathnameIsRobots = pathname === "/robots.txt";
  const pathnameIsLlms = pathname === "/llms.txt";

  if (
    pathnameHasLocale ||
    pathnameIsPostHog ||
    pathnameIsApi ||
    pathnameIsFeeds ||
    pathnameIsSitemap ||
    pathnameIsRobots ||
    pathnameIsLlms
  )
    return;

  // Redirect if there is no locale
  const locale = getRequestLocale(request.headers);
  request.nextUrl.pathname = `/${locale}${pathname}`;
  return NextResponse.redirect(request.nextUrl);
}

/**
 * Parse RFC 9110 Accept-Language header and return the highest-priority supported locale.
 */
export function pickLocaleFromHeader(
  acceptLanguage: string | null | undefined,
  supported: readonly string[] = locales,
): string {
  const fallback = supported[0] ?? "en";
  if (!acceptLanguage) return fallback;

  const supportedLower = new Map(supported.map((l) => [l.toLowerCase(), l]));
  const parsed = acceptLanguage
    .split(",")
    .map((part, index) => {
      const [rawTag, ...params] = part.trim().split(";");
      const tag = rawTag.trim().toLowerCase();
      let q = 1;
      for (const param of params) {
        const [k, v] = param.trim().split("=");
        if (k === "q" && v !== undefined) {
          const n = Number.parseFloat(v);
          if (Number.isFinite(n)) q = n;
        }
      }
      return { tag, q, index };
    })
    .filter((item) => item.tag && item.q > 0)
    .sort((a, b) => b.q - a.q || a.index - b.index);

  for (const { tag } of parsed) {
    const exact = supportedLower.get(tag);
    if (exact) return exact;
    const primary = tag.split("-")[0];
    const baseMatch = supportedLower.get(primary);
    if (baseMatch) return baseMatch;
  }

  return fallback;
}

function getRequestLocale(requestHeaders: Headers): string {
  return pickLocaleFromHeader(requestHeaders.get("accept-language"), locales);
}

export const config = {
  matcher: [
    /*
     * Match all request paths except:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - api/ (API routes)
     * - ph and ph/ (PostHog proxy)
     * - en, en/, fr, fr/ (already-localized routes)
     * - llms.txt, robots.txt, sitemap.xml, favicon.ico
     * - static assets & machine-readable files
     */
    "/((?!_next/static|_next/image|api/|feeds/|ph(?:/|$)|(?:en|fr)(?:/|$)|llms\\.txt|robots\\.txt|sitemap\\.xml|favicon\\.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|avif|ico|woff2?|txt|xml|json|webmanifest)$).*)",
  ],
};
