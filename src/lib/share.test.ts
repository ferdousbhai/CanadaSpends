import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { GET as getOutliersFeed } from "@/app/feeds/outliers.xml/route";
import { GET as getAnomaliesRoute } from "@/app/api/v1/anomalies/route";
import { GET as getCompareRoute } from "@/app/api/v1/compare/route";
import { GET as getJurisdictionsRoute } from "@/app/api/v1/jurisdictions/route";
import { detectMacroAnomalies } from "@/lib/anomalies/engine";
import { loadAllJurisdictions } from "@/lib/budgets/loader";
import {
  budgetCardImagePath,
  budgetEmbedPath,
  buildIframeSnippet,
  compareCardImagePath,
  compareEmbedPath,
  comparePagePath,
  filterByCompareScope,
  formatBudgetCitation,
  formatCompareCitation,
  formatOutlierCitation,
  outlierCardImagePath,
  outlierEmbedPath,
  outlierSharePath,
  parseCompareUrlState,
  serializeCompareQuery,
} from "./share";
import { resolveOriginFromHeaders, resolveOriginFromRequest } from "./siteUrl";

describe("share URL and citation helpers", () => {
  it("parses and round-trips compare URL state with scope-valid metrics", () => {
    expect(parseCompareUrlState(new URLSearchParams())).toEqual({
      scope: "provincial",
      metric: "perCapitaSpendingCad",
      a: undefined,
      b: undefined,
      view: undefined,
    });

    const parsed = parseCompareUrlState(
      new URLSearchParams(
        "scope=municipal&metric=propertyTaxPerCapitaCad&a=municipal/ontario/toronto/2024&b=municipal/quebec/montreal/2024&view=head2head",
      ),
    );
    expect(parsed).toEqual({
      scope: "municipal",
      metric: "propertyTaxPerCapitaCad",
      a: "municipal/ontario/toronto/2024",
      b: "municipal/quebec/montreal/2024",
      view: "head2head",
    });

    // Rejects provincial-only metric on municipal scope
    const sanitized = parseCompareUrlState(
      new URLSearchParams(
        "scope=municipal&metric=debtInterestShareOfRevenuePct",
      ),
    );
    expect(sanitized.metric).toBe("perCapitaSpendingCad");

    // Supports territorial scope with debt-interest metric and legacy territory URLs
    const territorial = parseCompareUrlState(
      new URLSearchParams(
        "scope=territorial&metric=debtInterestShareOfRevenuePct&a=provincial/yukon/2025&b=provincial/nunavut/2025",
      ),
    );
    expect(territorial).toEqual({
      scope: "territorial",
      metric: "debtInterestShareOfRevenuePct",
      a: "provincial/yukon/2025",
      b: "provincial/nunavut/2025",
      view: undefined,
    });
    expect(serializeCompareQuery(territorial)).toContain("scope=territorial");

    const inferredTerritorial = parseCompareUrlState(
      new URLSearchParams("a=provincial/yukon/2025&b=provincial/nunavut/2025"),
    );
    expect(inferredTerritorial.scope).toBe("territorial");

    const latest = loadAllJurisdictions({ latestOnly: true });
    expect(filterByCompareScope(latest, "provincial")).toHaveLength(10);
    expect(filterByCompareScope(latest, "territorial")).toHaveLength(3);
    expect(
      filterByCompareScope(latest, "municipal").length,
    ).toBeGreaterThanOrEqual(14);
    expect(
      filterByCompareScope(latest, "provincial").some((j) =>
        ["yukon", "northwest-territories", "nunavut"].includes(j.slug),
      ),
    ).toBe(false);

    expect(serializeCompareQuery(parsed)).toContain("scope=municipal");
    expect(comparePagePath(parsed, "fr")).toContain("/fr/compare?");
    expect(compareCardImagePath(parsed, "en", { download: true })).toContain(
      "/en/og/compare?",
    );
    expect(compareCardImagePath(parsed, "en", { download: true })).toContain(
      "download=1",
    );
    expect(compareEmbedPath(parsed, "en")).toContain("/en/embed/compare?");
  });

  it("builds budget and outlier share, PNG, embed, and iframe helpers", () => {
    expect(budgetCardImagePath("provincial/ontario/2025", "en")).toBe(
      "/en/og/budget?id=provincial%2Fontario%2F2025",
    );
    expect(budgetEmbedPath("provincial/ontario/2025", "fr")).toBe(
      "/fr/embed/budget?id=provincial%2Fontario%2F2025",
    );
    expect(
      outlierSharePath("deficit_pressure:provincial/ontario/2025", "en"),
    ).toBe("/en/leads?id=deficit_pressure%3Aprovincial%2Fontario%2F2025");
    expect(
      outlierCardImagePath("deficit_pressure:provincial/ontario/2025", "fr", {
        download: true,
      }),
    ).toContain("/fr/og/outlier?");
    expect(
      outlierEmbedPath("deficit_pressure:provincial/ontario/2025", "en"),
    ).toContain("/en/embed/outlier?");

    const iframe = buildIframeSnippet(
      "https://canadaspends.ferdousbhai.com/en/embed/budget?id=federal%2Fcanada%2F2024",
      'Canada "2024" Budget',
      460,
    );
    expect(iframe).toContain(
      '<iframe src="https://canadaspends.ferdousbhai.com/en/embed/budget?id=federal%2Fcanada%2F2024"',
    );
    expect(iframe).toContain('title="Canada &quot;2024&quot; Budget"');
    expect(iframe).toContain('height="460"');
  });

  it("formats bilingual source-cited citations cleanly without em dashes", () => {
    const provinces = loadAllJurisdictions({
      level: "provincial",
      latestOnly: true,
    });
    expect(provinces.length).toBeGreaterThanOrEqual(2);

    const budgetEn = formatBudgetCitation(
      provinces[0],
      "https://canadaspends.ferdousbhai.com/en/provincial/alberta/2025",
      "en",
    );
    const budgetFr = formatBudgetCitation(
      provinces[0],
      "https://canadaspends.ferdousbhai.com/fr/provincial/alberta/2025",
      "fr",
    );
    expect(budgetEn).toContain("Source:");
    expect(budgetEn).toContain("Canada Spends:");
    expect(budgetEn).not.toContain("—");
    expect(budgetFr).toContain("Canada Spends:");
    expect(budgetFr).not.toContain("—");

    const compareEn = formatCompareCitation(
      provinces[0],
      provinces[1],
      "https://canadaspends.ferdousbhai.com/en/compare",
      "en",
    );
    expect(compareEn).toContain("vs");
    expect(compareEn).toContain("Sources:");

    const leads = detectMacroAnomalies({ lang: "en" });
    const outlierCite = formatOutlierCitation(
      leads[0],
      "https://canadaspends.ferdousbhai.com/en/leads?id=test",
    );
    expect(outlierCite).toContain(leads[0].headline);
    expect(outlierCite).toContain("Canada Spends:");
  });
});

describe("siteUrl origin resolution", () => {
  it("resolves forwarded host headers, request origins, and BASE_URL fallback", () => {
    const req = new Request(
      "https://canadaspends.ferdousbhai.com/api/v1/anomalies",
    );
    expect(resolveOriginFromRequest(req)).toBe(
      "https://canadaspends.ferdousbhai.com",
    );

    const forwarded = new Headers({
      "x-forwarded-host": "canadaspends.ferdousbhai.com",
      "x-forwarded-proto": "https",
    });
    expect(resolveOriginFromHeaders(forwarded)).toBe(
      "https://canadaspends.ferdousbhai.com",
    );

    expect(resolveOriginFromHeaders(new Headers())).toBe(
      "https://canadaspends.com",
    );
  });
});

describe("RSS feed and API share enrichment", () => {
  it("serves valid RSS 2.0 XML with PNG enclosures in English and French", async () => {
    const enRes = await getOutliersFeed(
      new NextRequest(
        "https://canadaspends.ferdousbhai.com/feeds/outliers.xml?limit=5",
      ),
    );
    expect(enRes.status).toBe(200);
    expect(enRes.headers.get("Content-Type")).toBe(
      "application/rss+xml; charset=utf-8",
    );
    const enXml = await enRes.text();
    expect(enXml).toContain('<rss version="2.0"');
    expect(enXml).toContain("<language>en-ca</language>");
    expect(enXml).toContain(
      "https://canadaspends.ferdousbhai.com/en/og/outlier?id=",
    );
    expect(enXml).toContain('type="image/png"');

    const frRes = await getOutliersFeed(
      new NextRequest(
        "https://canadaspends.ferdousbhai.com/feeds/outliers.xml?lang=fr&limit=3",
      ),
    );
    expect(frRes.status).toBe(200);
    const frXml = await frRes.text();
    expect(frXml).toContain("<language>fr-ca</language>");
    expect(frXml).toContain(
      "https://canadaspends.ferdousbhai.com/fr/og/outlier?id=",
    );
  });

  it("attaches cardImageUrl, embedUrl, and shareUrl to REST responses", async () => {
    const jRes = await getJurisdictionsRoute(
      new NextRequest(
        "https://canadaspends.ferdousbhai.com/api/v1/jurisdictions?level=provincial&latest=true",
      ),
    );
    const jBody = (await jRes.json()) as {
      jurisdictions: Array<{ cardImageUrl: string; embedUrl: string }>;
    };
    expect(jBody.jurisdictions[0].cardImageUrl).toContain(
      "https://canadaspends.ferdousbhai.com/en/og/budget?id=",
    );
    expect(jBody.jurisdictions[0].embedUrl).toContain(
      "https://canadaspends.ferdousbhai.com/en/embed/budget?id=",
    );

    const aRes = await getAnomaliesRoute(
      new NextRequest(
        "https://canadaspends.ferdousbhai.com/api/v1/anomalies?limit=3",
      ),
    );
    const aBody = (await aRes.json()) as {
      feedUrl: string;
      leads: Array<{
        shareUrl: string;
        cardImageUrl: string;
        embedUrl: string;
      }>;
    };
    expect(aBody.feedUrl).toBe(
      "https://canadaspends.ferdousbhai.com/feeds/outliers.xml",
    );
    expect(aBody.leads[0].shareUrl).toContain("/en/leads?id=");
    expect(aBody.leads[0].cardImageUrl).toContain("/en/og/outlier?id=");
    expect(aBody.leads[0].embedUrl).toContain("/en/embed/outlier?id=");

    const cRes = await getCompareRoute(
      new NextRequest(
        "https://canadaspends.ferdousbhai.com/api/v1/compare?ids=provincial/ontario/2025,provincial/alberta/2025",
      ),
    );
    const cBody = (await cRes.json()) as {
      shareUrl?: string;
      cardImageUrl?: string;
      embedUrl?: string;
    };
    expect(cBody.shareUrl).toContain("/en/compare?");
    expect(cBody.cardImageUrl).toContain("/en/og/compare?");
    expect(cBody.embedUrl).toContain("/en/embed/compare?");

    const tRes = await getCompareRoute(
      new NextRequest(
        "https://canadaspends.ferdousbhai.com/api/v1/compare?ids=provincial/yukon/2025,provincial/nunavut/2025",
      ),
    );
    const tBody = (await tRes.json()) as {
      shareUrl?: string;
      cardImageUrl?: string;
    };
    expect(tBody.shareUrl).toContain("scope=territorial");
    expect(tBody.cardImageUrl).toContain("scope=territorial");

    // Mixed-tier comparisons (e.g. federal + provincial or province + territory) must not emit single-scale share cards
    const mixedRes = await getCompareRoute(
      new NextRequest(
        "https://canadaspends.ferdousbhai.com/api/v1/compare?ids=federal/canada/2026,provincial/ontario/2025",
      ),
    );
    const mixedBody = (await mixedRes.json()) as {
      shareUrl?: string;
      cardImageUrl?: string;
    };
    expect(mixedBody.shareUrl).toBeUndefined();
    expect(mixedBody.cardImageUrl).toBeUndefined();

    const provTerrRes = await getCompareRoute(
      new NextRequest(
        "https://canadaspends.ferdousbhai.com/api/v1/compare?ids=provincial/ontario/2025,provincial/nunavut/2025",
      ),
    );
    const provTerrBody = (await provTerrRes.json()) as {
      shareUrl?: string;
    };
    expect(provTerrBody.shareUrl).toBeUndefined();
  });
});
