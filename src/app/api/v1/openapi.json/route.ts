import { NextRequest, NextResponse } from "next/server";
import { resolveOriginFromRequest } from "@/lib/siteUrl";
import {
  CORS_HEADERS,
  PUBLIC_CACHE_CONTROL,
  optionsResponse,
} from "../_shared";
import { buildOpenApiSpec } from "../_spec";

export async function OPTIONS() {
  return optionsResponse();
}

export async function GET(request: NextRequest) {
  const origin = resolveOriginFromRequest(request);
  const spec = buildOpenApiSpec(origin);

  return NextResponse.json(spec, {
    status: 200,
    headers: {
      ...CORS_HEADERS,
      "Cache-Control": PUBLIC_CACHE_CONTROL,
    },
  });
}
