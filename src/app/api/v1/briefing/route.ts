import { NextRequest, NextResponse } from "next/server";
import {
  DEFAULT_WEEKLY_DIGEST_LIMIT,
  buildWeeklyDigest,
  formatXPost,
} from "@/lib/anomalies";
import { resolveOriginFromRequest } from "@/lib/siteUrl";
import {
  CORS_HEADERS,
  PUBLIC_CACHE_CONTROL,
  enrichAnomalyShareLinks,
  errorResponse,
  jsonEnvelope,
  markdownResponse,
  optionsResponse,
  parseFormat,
  parseLevel,
  parsePositiveInt,
  queryMacroAnomaliesForFilter,
} from "../_shared";

export async function OPTIONS() {
  return optionsResponse();
}

export async function GET(request: NextRequest) {
  const sp = request.nextUrl.searchParams;

  const formatParsed = parseFormat(
    sp.get("format"),
    ["json", "newsletter", "x"] as const,
    "json",
  );
  if (formatParsed.error) {
    return errorResponse(formatParsed.error, 400);
  }

  const langParsed = parseFormat(sp.get("lang"), ["en", "fr"] as const, "en");
  if (langParsed.error) {
    return errorResponse(langParsed.error, 400);
  }

  const levelParsed = parseLevel(sp.get("level"));
  if (levelParsed.error) {
    return errorResponse(levelParsed.error, 400);
  }

  const limitParsed = parsePositiveInt(sp.get("limit"), {
    defaultValue: DEFAULT_WEEKLY_DIGEST_LIMIT,
    min: 1,
    max: 25,
    name: "limit",
  });
  if (limitParsed.error) {
    return errorResponse(limitParsed.error, 400);
  }

  const lang = langParsed.value!;
  const format = formatParsed.value!;
  const limit = limitParsed.value!;
  const origin = resolveOriginFromRequest(request);
  const generatedAt = new Date().toISOString();

  const anomalies = queryMacroAnomaliesForFilter({
    level: levelParsed.value,
    lang,
  });
  const digest = buildWeeklyDigest(anomalies, {
    lang,
    origin,
    limit,
    generatedAt,
  });

  if (format === "newsletter") {
    return markdownResponse(digest.markdown, `canada-spends-weekly-${lang}.md`);
  }

  if (format === "x") {
    return new NextResponse(digest.xThread ? `${digest.xThread}\n` : "", {
      status: 200,
      headers: {
        ...CORS_HEADERS,
        "Content-Type": "text/plain; charset=utf-8",
        "Content-Disposition": `inline; filename="canada-spends-weekly-${lang}.txt"`,
        "Cache-Control": PUBLIC_CACHE_CONTROL,
      },
    });
  }

  const leads = digest.leads.map((lead) => ({
    ...enrichAnomalyShareLinks(lead, lang, origin),
    xPost: formatXPost(lead, { lang, origin }),
  }));

  return jsonEnvelope(
    {
      title: digest.title,
      lang: digest.lang,
      origin: digest.origin,
      filters: {
        level: levelParsed.value ?? null,
        limit,
      },
      posts: digest.posts,
      xThread: digest.xThread,
      markdown: digest.markdown,
      leads,
    },
    leads.length,
  );
}
