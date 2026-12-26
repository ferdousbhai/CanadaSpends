import { NextResponse } from "next/server";
import { API_SOURCE, CORS_HEADERS, PUBLIC_CACHE_CONTROL } from "./_core";

export * from "./_core";

export function jsonEnvelope<T extends Record<string, unknown>>(
  payload: T,
  count: number,
  options?: {
    status?: number;
    cacheControl?: string;
    extraHeaders?: Record<string, string>;
  },
): NextResponse {
  return NextResponse.json(
    {
      source: API_SOURCE,
      generatedAt: new Date().toISOString(),
      count,
      ...payload,
    },
    {
      status: options?.status ?? 200,
      headers: {
        ...CORS_HEADERS,
        "Cache-Control": options?.cacheControl ?? PUBLIC_CACHE_CONTROL,
        ...options?.extraHeaders,
      },
    },
  );
}

export function csvResponse(csv: string, filename: string): NextResponse {
  return new NextResponse(csv, {
    status: 200,
    headers: {
      ...CORS_HEADERS,
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": PUBLIC_CACHE_CONTROL,
    },
  });
}

export function markdownResponse(
  markdown: string,
  filename: string,
): NextResponse {
  return new NextResponse(markdown, {
    status: 200,
    headers: {
      ...CORS_HEADERS,
      "Content-Type": "text/markdown; charset=utf-8",
      "Content-Disposition": `inline; filename="${filename}"`,
      "Cache-Control": PUBLIC_CACHE_CONTROL,
    },
  });
}

export function errorResponse(
  message: string,
  status = 400,
  details?: Record<string, unknown>,
): NextResponse {
  return NextResponse.json(
    {
      source: API_SOURCE,
      generatedAt: new Date().toISOString(),
      error: message,
      ...(details ? { details } : {}),
    },
    {
      status,
      headers: {
        ...CORS_HEADERS,
        "Cache-Control": "no-store",
      },
    },
  );
}

export function optionsResponse(
  methods = "GET, OPTIONS",
  allowedHeaders = "Content-Type, Accept",
): NextResponse {
  return new NextResponse(null, {
    status: 204,
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": methods,
      "Access-Control-Allow-Headers": allowedHeaders,
      "Access-Control-Max-Age": "86400",
    },
  });
}
