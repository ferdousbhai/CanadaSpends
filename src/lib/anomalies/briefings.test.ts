import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import {
  GET as getBriefingRoute,
  OPTIONS as optionsBriefingRoute,
} from "@/app/api/v1/briefing/route";
import {
  LOWER_TIER_CITIES,
  PASS_THROUGH_TAX_CITIES,
  isLikelyReorganization,
} from "@/lib/home/findings";
import { outlierCardImagePath, outlierSharePath } from "@/lib/share";
import {
  X_POST_MAX_LENGTH,
  buildWeeklyDigest,
  detectMacroAnomalies,
  formatNewsletterMarkdown,
  formatXPost,
  formatXThread,
  joinXThread,
  selectWeeklyDigestLeads,
  type SpendingAnomaly,
} from "./index";

const TEST_ORIGIN = "https://canadaspends.ferdousbhai.com";
const TEST_TIMESTAMP = "2026-12-26T08:00:00.000Z";

function makeAnomaly(
  overrides: Partial<SpendingAnomaly> & {
    id: string;
    jurisdictionId: string;
    jurisdictionName: string;
  },
): SpendingAnomaly {
  return {
    id: overrides.id,
    category: overrides.category ?? "yoy_total_spending_jump",
    severity: overrides.severity ?? "high",
    score: overrides.score ?? 80,
    level: overrides.level ?? "provincial",
    jurisdictionId: overrides.jurisdictionId,
    jurisdictionName: overrides.jurisdictionName,
    financialYear: overrides.financialYear ?? "2024-25",
    headline:
      overrides.headline ??
      `${overrides.jurisdictionName} spending rose 10.0% to $20.00B in FY 2024-25`,
    summary:
      overrides.summary ??
      `${overrides.jurisdictionName} consolidated spending moved +$1.82B (+10.0%) in FY 2024-25.`,
    metricValue: overrides.metricValue ?? 20,
    metricFormatted: overrides.metricFormatted ?? "$20.00B",
    baselineValue: overrides.baselineValue ?? 18.18,
    baselineFormatted: overrides.baselineFormatted ?? "$18.18B (FY 2023-24)",
    deltaPct: overrides.deltaPct ?? 10,
    contentAngle:
      overrides.contentAngle ??
      `Track ${overrides.jurisdictionName}'s spending change against inflation.`,
    caveat:
      overrides.caveat ??
      "Public Accounts figures use accrual accounting and include one-time items. Compare against real per-capita spending.",
    citations: overrides.citations ?? [
      {
        label: `${overrides.jurisdictionName} Public Accounts (2024-25)`,
        url: `https://example.gc.ca/${overrides.jurisdictionId}`,
      },
    ],
    webPath: overrides.webPath ?? `/${overrides.jurisdictionId}`,
  };
}

describe("selectWeeklyDigestLeads", () => {
  const liveEn = detectMacroAnomalies({ lang: "en" });
  const liveFr = detectMacroAnomalies({ lang: "fr" });

  it("picks 7 non-overlapping leads across all government levels", () => {
    const selected = selectWeeklyDigestLeads(liveEn, 7);
    expect(selected).toHaveLength(7);

    // Covers all three levels of government
    const levels = new Set(selected.map((l) => l.level));
    expect(levels.has("federal")).toBe(true);
    expect(levels.has("provincial")).toBe(true);
    expect(levels.has("municipal")).toBe(true);

    // At most one lead per jurisdiction
    const jurisdictionKeys = selected.map((l) =>
      l.jurisdictionId.replace(/\/\d{4}$/, ""),
    );
    expect(new Set(jurisdictionKeys).size).toBe(selected.length);
    expect(new Set(selected.map((l) => l.jurisdictionName)).size).toBe(
      selected.length,
    );

    // Balanced across anomaly categories
    const categories = new Set(selected.map((l) => l.category));
    expect(categories.size).toBeGreaterThanOrEqual(5);

    // Sorted by score descending
    for (let i = 1; i < selected.length; i++) {
      expect(selected[i - 1].score).toBeGreaterThanOrEqual(selected[i].score);
    }

    // Never includes reorg artifacts, pass-through or lower-tier city per-capita/property-tax distortions, or audit drifts
    for (const lead of selected) {
      expect(lead.category).not.toBe("data_reconciliation_drift");
      expect(isLikelyReorganization(lead)).toBe(false);
      if (
        lead.category === "per_capita_peer_outlier" ||
        lead.category === "property_tax_outlier"
      ) {
        expect(
          [...PASS_THROUGH_TAX_CITIES, ...LOWER_TIER_CITIES].some((slug) =>
            lead.jurisdictionId.includes(`/${slug}/`),
          ),
        ).toBe(false);
      }
    }
  });

  it("is deterministic across input ordering and selects matching IDs in EN and FR", () => {
    const forward = selectWeeklyDigestLeads(liveEn, 7);
    const reversed = selectWeeklyDigestLeads([...liveEn].reverse(), 7);
    const french = selectWeeklyDigestLeads(liveFr, 7);

    expect(reversed.map((l) => l.id)).toEqual(forward.map((l) => l.id));
    expect(french.map((l) => l.id)).toEqual(forward.map((l) => l.id));
  });

  it("filters out >=75% reorg surges, pass-through and lower-tier city distortions, audit drifts, and duplicate jurisdictions", () => {
    const synthetic: SpendingAnomaly[] = [
      makeAnomaly({
        id: "yoy_department_surge:provincial/alberta/2025:reorg",
        category: "yoy_department_surge",
        level: "provincial",
        jurisdictionId: "provincial/alberta/2025",
        jurisdictionName: "Alberta",
        score: 99,
        deltaPct: 866.5,
      }),
      makeAnomaly({
        id: "per_capita_peer_outlier:municipal/british-columbia/vancouver/2024",
        category: "per_capita_peer_outlier",
        level: "municipal",
        jurisdictionId: "municipal/british-columbia/vancouver/2024",
        jurisdictionName: "Vancouver",
        score: 98,
        deltaPct: 56.1,
      }),
      makeAnomaly({
        id: "property_tax_outlier:municipal/nova-scotia/halifax/2025",
        category: "property_tax_outlier",
        level: "municipal",
        jurisdictionId: "municipal/nova-scotia/halifax/2025",
        jurisdictionName: "Halifax",
        score: 97,
        deltaPct: 35.0,
      }),
      makeAnomaly({
        id: "property_tax_outlier:municipal/ontario/brampton/2024",
        category: "property_tax_outlier",
        level: "municipal",
        jurisdictionId: "municipal/ontario/brampton/2024",
        jurisdictionName: "Brampton",
        score: 96.8,
        deltaPct: -55.9,
      }),
      makeAnomaly({
        id: "per_capita_peer_outlier:municipal/ontario/mississauga/2024",
        category: "per_capita_peer_outlier",
        level: "municipal",
        jurisdictionId: "municipal/ontario/mississauga/2024",
        jurisdictionName: "Mississauga",
        score: 96.5,
        deltaPct: -60.0,
      }),
      makeAnomaly({
        id: "data_reconciliation_drift:provincial/ontario/2025:check",
        category: "data_reconciliation_drift",
        level: "provincial",
        jurisdictionId: "provincial/ontario/2025",
        jurisdictionName: "Ontario",
        score: 96,
      }),
      makeAnomaly({
        id: "deficit_pressure:provincial/ontario/2025",
        category: "deficit_pressure",
        level: "provincial",
        jurisdictionId: "provincial/ontario/2025",
        jurisdictionName: "Ontario",
        score: 90,
        deltaPct: -10.0,
      }),
      makeAnomaly({
        id: "yoy_total_spending_jump:provincial/ontario/2024",
        category: "yoy_total_spending_jump",
        level: "provincial",
        jurisdictionId: "provincial/ontario/2024",
        jurisdictionName: "Ontario",
        score: 88,
        deltaPct: 9.0,
      }),
      makeAnomaly({
        id: "debt_service_burden:federal/canada/2025",
        category: "debt_service_burden",
        level: "federal",
        jurisdictionId: "federal/canada/2025",
        jurisdictionName: "Government of Canada",
        score: 91,
        metricValue: 10.4,
        deltaPct: 10.4,
      }),
      makeAnomaly({
        id: "per_capita_peer_outlier:municipal/ontario/toronto/2024",
        category: "per_capita_peer_outlier",
        level: "municipal",
        jurisdictionId: "municipal/ontario/toronto/2024",
        jurisdictionName: "Toronto",
        score: 85,
        deltaPct: 46.1,
      }),
    ];

    const picked = selectWeeklyDigestLeads(synthetic, 5);
    expect(picked.map((l) => l.id)).toEqual([
      "debt_service_burden:federal/canada/2025",
      "deficit_pressure:provincial/ontario/2025",
      "per_capita_peer_outlier:municipal/ontario/toronto/2024",
    ]);
    expect(selectWeeklyDigestLeads(synthetic, 0)).toEqual([]);
  });
});

describe("formatXPost and formatXThread", () => {
  const liveEn = detectMacroAnomalies({ lang: "en" });
  const liveFr = detectMacroAnomalies({ lang: "fr" });

  it("keeps every single live anomaly X post <= 280 chars in EN and FR with shareUrl and zero em dashes", () => {
    for (const [lang, leads] of [
      ["en", liveEn],
      ["fr", liveFr],
    ] as const) {
      for (const lead of leads) {
        const post = formatXPost(lead, { lang, origin: TEST_ORIGIN });
        expect(post.length).toBeLessThanOrEqual(X_POST_MAX_LENGTH);
        expect(post).not.toContain("\u2014");
        expect(post).toContain(
          `${TEST_ORIGIN}${outlierSharePath(lead.id, lang)}`,
        );
      }
    }
  });

  it("handles extreme long headlines and source labels with em dashes strictly within 280 chars", () => {
    const extreme = makeAnomaly({
      id: "yoy_department_surge:provincial/british-columbia/2025:ministry-of-emergency-management-and-climate-readiness",
      category: "yoy_department_surge",
      jurisdictionId: "provincial/british-columbia/2025",
      jurisdictionName: "British Columbia",
      headline:
        "British Columbia Ministry of Emergency Management and Climate Readiness \u2014 spending fell 26.7% to $435.1M in FY 2024-25",
      metricFormatted: "$435.1M",
      deltaPct: -26.7,
      citations: [
        {
          label:
            "British Columbia Public Accounts \u2014 Volume 1 Consolidated Statements",
          url: "https://example.gc.ca/bc",
        },
      ],
    });

    const post = formatXPost(extreme, { lang: "en", origin: TEST_ORIGIN });
    expect(post.length).toBeLessThanOrEqual(X_POST_MAX_LENGTH);
    expect(post).not.toContain("\u2014");
    expect(post).toContain("$435.1M");
    expect(post).toContain(
      `${TEST_ORIGIN}${outlierSharePath(extreme.id, "en")}`,
    );
  });

  it("formats a numbered 1/N..N/N bilingual X thread where every post is <= 280 chars", () => {
    for (const [lang, pool] of [
      ["en", liveEn],
      ["fr", liveFr],
    ] as const) {
      const selected = selectWeeklyDigestLeads(pool, 7);
      const posts = formatXThread(selected, {
        lang,
        origin: TEST_ORIGIN,
        generatedAt: TEST_TIMESTAMP,
      });

      const expectedCount = selected.length + 2;
      expect(posts).toHaveLength(expectedCount);

      posts.forEach((post, index) => {
        expect(post.length).toBeLessThanOrEqual(X_POST_MAX_LENGTH);
        expect(post).not.toContain("\u2014");
        expect(post.startsWith(`${index + 1}/${expectedCount} `)).toBe(true);
      });

      // Hook post
      expect(posts[0]).toContain(
        lang === "fr" ? "Canada Spends Hebdo" : "Canada Spends Weekly",
      );
      expect(posts[0]).not.toContain("Canada Dépense");
      expect(posts[0]).toContain(`${TEST_ORIGIN}/${lang}/leads`);

      // Each lead post contains its share URL
      selected.forEach((lead, idx) => {
        expect(posts[idx + 1]).toContain(
          `${TEST_ORIGIN}${outlierSharePath(lead.id, lang)}`,
        );
      });

      // Closing post
      const closing = posts[posts.length - 1];
      expect(closing).toContain(lang === "fr" ? "Méthodologie" : "Methodology");
      expect(closing).not.toContain("taxes de transfert");
      expect(closing).toContain(`${TEST_ORIGIN}/${lang}/leads`);

      const joined = joinXThread(posts);
      expect(joined.split("\n\n---\n\n")).toEqual(posts);
    }
  });

  it("returns an empty array for formatXThread when given no leads", () => {
    expect(formatXThread([], { lang: "en", origin: TEST_ORIGIN })).toEqual([]);
  });
});

describe("formatNewsletterMarkdown and buildWeeklyDigest", () => {
  const liveEn = detectMacroAnomalies({ lang: "en" });
  const liveFr = detectMacroAnomalies({ lang: "fr" });

  it("builds ready-to-publish English and French newsletter Markdown with cards, tables, caveats, and sources", () => {
    for (const [lang, pool] of [
      ["en", liveEn],
      ["fr", liveFr],
    ] as const) {
      const digest = buildWeeklyDigest(pool, {
        lang,
        origin: TEST_ORIGIN,
        limit: 7,
        generatedAt: TEST_TIMESTAMP,
      });

      const md = digest.markdown;
      expect(JSON.stringify(digest)).not.toContain("\u2014");
      expect(md).not.toContain("\u2014");
      expect(md).toContain(
        lang === "fr" ? "# Canada Spends Hebdo" : "# Canada Spends Weekly",
      );
      expect(md).not.toContain("Canada Dépense");
      expect(md).not.toContain("taxes de transfert");
      expect(md).toContain("2026-12-26");
      expect(md).toContain(`${TEST_ORIGIN}/${lang}/leads`);
      expect(md).toContain("|---:|---|---|---|---|---|---|---:|");

      for (const lead of digest.leads) {
        const cardUrl = `${TEST_ORIGIN}${outlierCardImagePath(lead.id, lang)}`;
        const shareUrl = `${TEST_ORIGIN}${outlierSharePath(lead.id, lang)}`;
        expect(md).toContain(`](${cardUrl})`);
        expect(md).toContain(lead.metricFormatted);
        expect(md).toContain(`](${shareUrl})`);
        expect(md).toContain(`](${lead.citations[0].url})`);
      }

      // One-line caveats with boilerplate prefix stripped
      const caveatPrefix = lang === "fr" ? "*Précaution : " : "*Caveat: ";
      const caveatLines = md
        .split("\n")
        .filter((line) => line.startsWith(caveatPrefix));
      expect(caveatLines).toHaveLength(digest.leads.length);
      for (const line of caveatLines) {
        expect(line).not.toContain("Figures are drawn from");
        expect(line).not.toContain("Chiffres tirés des annexes");
      }

      // Deterministic across repeated calls
      expect(
        formatNewsletterMarkdown(digest.leads, {
          lang,
          origin: TEST_ORIGIN,
          generatedAt: TEST_TIMESTAMP,
        }),
      ).toBe(md);
    }
  });

  it("renders Territorial instead of Provincial for Yukon, NWT, and Nunavut in tables and summaries", () => {
    const territoryLeads = [
      makeAnomaly({
        id: "yoy_total_spending_jump:provincial/yukon/2025",
        level: "provincial",
        jurisdictionId: "provincial/yukon/2025",
        jurisdictionName: "Yukon",
      }),
      makeAnomaly({
        id: "yoy_total_spending_jump:provincial/nunavut/2025",
        level: "provincial",
        jurisdictionId: "provincial/nunavut/2025",
        jurisdictionName: "Nunavut",
      }),
    ];

    for (const lang of ["en", "fr"] as const) {
      const md = formatNewsletterMarkdown(territoryLeads, {
        lang,
        origin: TEST_ORIGIN,
      });
      expect(md).toContain("| Territorial | Yukon |");
      expect(md).toContain("| Territorial | Nunavut |");
      expect(md).toContain(
        lang === "fr" ? "Territorial, 2024-25" : "Territorial, FY 2024-25",
      );
      expect(md).not.toContain("| Provincial | Yukon |");
      expect(md).not.toContain("| Provincial | Nunavut |");
    }
  });

  it("renders a clean empty-state newsletter when no leads match", () => {
    const md = formatNewsletterMarkdown([], {
      lang: "en",
      origin: TEST_ORIGIN,
    });
    expect(md).toContain("# Canada Spends Weekly");
    expect(md).toContain(`${TEST_ORIGIN}/en/leads`);
    expect(md).not.toContain("\u2014");
  });
});

describe("GET /api/v1/briefing", () => {
  it("returns structured JSON digest with posts, markdown, and enriched leads", async () => {
    const res = await getBriefingRoute(
      new NextRequest(`${TEST_ORIGIN}/api/v1/briefing?format=json&limit=5`),
    );
    expect(res.status).toBe(200);
    expect(res.headers.get("Access-Control-Allow-Origin")).toBe("*");
    expect(res.headers.get("Content-Type")).toContain("application/json");

    const body = (await res.json()) as {
      title: string;
      lang: string;
      origin: string;
      count: number;
      posts: string[];
      xThread: string;
      markdown: string;
      leads: Array<{
        id: string;
        shareUrl: string;
        cardImageUrl: string;
        embedUrl: string;
        xPost: string;
      }>;
    };

    expect(body.title).toBe("Canada Spends Weekly");
    expect(body.lang).toBe("en");
    expect(body.origin).toBe(TEST_ORIGIN);
    expect(body.count).toBe(5);
    expect(body.leads).toHaveLength(5);
    expect(body.posts).toHaveLength(7);
    expect(JSON.stringify(body)).not.toContain("\u2014");
    for (const post of body.posts) {
      expect(post.length).toBeLessThanOrEqual(X_POST_MAX_LENGTH);
      expect(post).not.toContain("\u2014");
    }
    expect(body.markdown).toContain("# Canada Spends Weekly");
    expect(body.leads[0].shareUrl).toContain(`${TEST_ORIGIN}/en/leads?id=`);
    expect(body.leads[0].cardImageUrl).toContain(
      `${TEST_ORIGIN}/en/og/outlier?id=`,
    );
    expect(body.leads[0].xPost.length).toBeLessThanOrEqual(X_POST_MAX_LENGTH);
  });

  it("returns French newsletter markdown and plain-text X threads", async () => {
    const mdRes = await getBriefingRoute(
      new NextRequest(
        `${TEST_ORIGIN}/api/v1/briefing?format=newsletter&lang=fr&limit=5`,
      ),
    );
    expect(mdRes.status).toBe(200);
    expect(mdRes.headers.get("Content-Type")).toBe(
      "text/markdown; charset=utf-8",
    );
    const mdText = await mdRes.text();
    expect(mdText).toContain("# Canada Spends Hebdo");
    expect(mdText).not.toContain("Canada Dépense");
    expect(mdText).toContain(`${TEST_ORIGIN}/fr/og/outlier?id=`);
    expect(mdText).not.toContain("\u2014");

    const xRes = await getBriefingRoute(
      new NextRequest(
        `${TEST_ORIGIN}/api/v1/briefing?format=x&lang=en&level=provincial&limit=4`,
      ),
    );
    expect(xRes.status).toBe(200);
    expect(xRes.headers.get("Content-Type")).toBe("text/plain; charset=utf-8");
    const xText = (await xRes.text()).trim();
    const posts = xText.split("\n\n---\n\n");
    expect(posts).toHaveLength(6);
    for (const post of posts) {
      expect(post.length).toBeLessThanOrEqual(X_POST_MAX_LENGTH);
      expect(post).not.toContain("\u2014");
    }
  });

  it("handles CORS preflight and rejects invalid query params with 400", async () => {
    const optRes = await optionsBriefingRoute();
    expect(optRes.status).toBe(204);
    expect(optRes.headers.get("Access-Control-Allow-Origin")).toBe("*");

    const badFormat = await getBriefingRoute(
      new NextRequest(`${TEST_ORIGIN}/api/v1/briefing?format=xml`),
    );
    expect(badFormat.status).toBe(400);

    const badLang = await getBriefingRoute(
      new NextRequest(`${TEST_ORIGIN}/api/v1/briefing?lang=es`),
    );
    expect(badLang.status).toBe(400);

    const badLevel = await getBriefingRoute(
      new NextRequest(`${TEST_ORIGIN}/api/v1/briefing?level=county`),
    );
    expect(badLevel.status).toBe(400);

    const badLimit = await getBriefingRoute(
      new NextRequest(`${TEST_ORIGIN}/api/v1/briefing?limit=999`),
    );
    expect(badLimit.status).toBe(400);
  });
});
