import { NextRequest, NextResponse } from "next/server";
import {
  CORS_HEADERS,
  PUBLIC_CACHE_CONTROL,
  errorResponse,
  getAnomalyPeerGroup,
  optionsResponse,
  parseLevel,
  parsePositiveInt,
  parseSeverity,
  queryMacroAnomaliesForFilter,
} from "@/app/api/v1/_shared";
import { cleanSourceLabel } from "@/lib/home/budgetView";
import {
  normalizeLang,
  outlierCardImagePath,
  outlierSharePath,
} from "@/lib/share";
import { resolveOriginFromRequest } from "@/lib/siteUrl";

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export async function OPTIONS() {
  return optionsResponse();
}

export async function GET(request: NextRequest) {
  const sp = request.nextUrl.searchParams;
  const lang = normalizeLang(sp.get("lang"));
  const isFr = lang === "fr";

  const levelParsed = parseLevel(sp.get("level"));
  if (levelParsed.error) return errorResponse(levelParsed.error, 400);

  const severityParsed = parseSeverity(sp.get("severity"));
  if (severityParsed.error) return errorResponse(severityParsed.error, 400);

  const limitParsed = parsePositiveInt(sp.get("limit"), {
    defaultValue: 30,
    min: 1,
    max: 100,
    name: "limit",
  });
  if (limitParsed.error) return errorResponse(limitParsed.error, 400);

  const origin = resolveOriginFromRequest(request);
  const leads = queryMacroAnomaliesForFilter({
    level: levelParsed.value,
    severity: severityParsed.value,
    limit: limitParsed.value,
    lang,
  });

  const channelTitle = isFr
    ? "Canada Spends : Écarts budgétaires"
    : "Canada Spends: Spending Outliers";
  const channelDesc = isFr
    ? "Déficits, intérêts sur la dette, variations annuelles et écarts par personne dans les comptes publics canadiens, avec sources officielles."
    : "Deficits, debt interest, one-year swings, and per-person gaps across Canadian Public Accounts, each linked to its primary source.";
  const channelLink = `${origin}/${lang}/leads`;

  const selfParams = new URLSearchParams();
  if (sp.get("lang")) selfParams.set("lang", lang);
  if (levelParsed.value) selfParams.set("level", levelParsed.value);
  if (severityParsed.value) selfParams.set("severity", severityParsed.value);
  if (sp.get("limit")) selfParams.set("limit", String(limitParsed.value));
  const selfQuery = selfParams.toString();
  const selfUrl = `${origin}/feeds/outliers.xml${selfQuery ? `?${selfQuery}` : ""}`;
  const buildDate = new Date().toUTCString();

  const itemsXml = leads
    .map((lead) => {
      const link = `${origin}${outlierSharePath(lead.id, lang)}`;
      const cardUrl = `${origin}${outlierCardImagePath(lead.id, lang)}`;
      const primary = lead.citations[0];
      const sourceNote = primary
        ? `${cleanSourceLabel(primary.label)} (${primary.url})`
        : "";
      const description = [
        lead.summary,
        lead.contentAngle,
        lead.caveat,
        sourceNote ? `Source: ${sourceNote}` : "",
      ]
        .filter(Boolean)
        .join("\n\n");

      return [
        "    <item>",
        `      <title>${escapeXml(lead.headline)}</title>`,
        `      <link>${escapeXml(link)}</link>`,
        `      <guid isPermaLink="true">${escapeXml(link)}</guid>`,
        `      <category>${escapeXml(getAnomalyPeerGroup(lead))}</category>`,
        `      <category>${escapeXml(lead.category)}</category>`,
        `      <description>${escapeXml(description)}</description>`,
        `      <enclosure url="${escapeXml(cardUrl)}" type="image/png" length="0" />`,
        "    </item>",
      ].join("\n");
    })
    .join("\n");

  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">',
    "  <channel>",
    `    <title>${escapeXml(channelTitle)}</title>`,
    `    <link>${escapeXml(channelLink)}</link>`,
    `    <atom:link href="${escapeXml(selfUrl)}" rel="self" type="application/rss+xml" />`,
    `    <description>${escapeXml(channelDesc)}</description>`,
    `    <language>${isFr ? "fr-ca" : "en-ca"}</language>`,
    `    <lastBuildDate>${buildDate}</lastBuildDate>`,
    itemsXml,
    "  </channel>",
    "</rss>",
    "",
  ].join("\n");

  return new NextResponse(xml, {
    status: 200,
    headers: {
      ...CORS_HEADERS,
      "Content-Type": "application/rss+xml; charset=utf-8",
      "Cache-Control": PUBLIC_CACHE_CONTROL,
    },
  });
}
