import { loadAllJurisdictions } from "@/lib/budgets/loader";
import { JurisdictionLevel, isTerritorySlug } from "@/lib/budgets/schema";
import { BASE_URL } from "@/lib/constants";
import {
  detectMacroAnomalies,
  detectMacroAnomaliesFromData,
  sortAnomalies,
} from "./engine";
import { analyzeGranularRecords, detectGranularAnomalies } from "./granular";
import {
  AnomalyCategory,
  AnomalySeverity,
  ContentLeadBrief,
  SpendingAnomaly,
} from "./types";

export * from "./types";
export { detectMacroAnomalies, detectMacroAnomaliesFromData };
export { detectGranularAnomalies, analyzeGranularRecords };
export {
  DEFAULT_WEEKLY_DIGEST_LIMIT,
  X_POST_MAX_LENGTH,
  buildWeeklyDigest,
  formatNewsletterMarkdown,
  formatXPost,
  formatXThread,
  joinXThread,
  selectWeeklyDigestLeads,
  type BriefingOptions,
  type WeeklyDigest,
} from "./briefings";

export interface GenerateContentBriefsOptions {
  includeGranular?: boolean;
  includeDataAudit?: boolean;
  level?: JurisdictionLevel;
  severity?: AnomalySeverity;
  category?: AnomalyCategory;
  limit?: number;
  lang?: string;
}

const CATEGORY_LABELS: Record<AnomalyCategory, string> = {
  yoy_total_spending_jump: "YoY Total Spending Jump",
  yoy_department_surge: "YoY Department Surge",
  per_capita_peer_outlier: "Per-Capita Peer Outlier",
  debt_service_burden: "Debt-Service Burden",
  deficit_pressure: "Deficit Pressure",
  property_tax_outlier: "Property Tax Outlier",
  data_reconciliation_drift: "Data Reconciliation Drift",
  granular_large_award: "Federal Large Award",
  granular_vendor_concentration: "Federal Vendor Concentration",
};

function isGranularCategory(category: AnomalyCategory): boolean {
  return (
    category === "granular_large_award" ||
    category === "granular_vendor_concentration"
  );
}

export async function generateContentBriefs(
  options: GenerateContentBriefsOptions = {},
): Promise<ContentLeadBrief> {
  const macroLeads = detectMacroAnomalies({
    level: options.level,
    severity: options.severity,
    category: options.category,
    includeDataAudit: options.includeDataAudit,
    lang: options.lang,
  });

  let granularLeads: SpendingAnomaly[] = [];
  const shouldFetchGranular =
    Boolean(options.includeGranular) &&
    (!options.level || options.level === "federal") &&
    (!options.category || isGranularCategory(options.category));

  if (shouldFetchGranular) {
    const rawGranular = await detectGranularAnomalies({
      limit: options.limit ? Math.max(options.limit, 15) : 15,
      lang: options.lang,
    });
    granularLeads = rawGranular.filter((lead) => {
      if (options.severity && lead.severity !== options.severity) return false;
      if (options.category && lead.category !== options.category) return false;
      return true;
    });
  }

  const combined = sortAnomalies([...macroLeads, ...granularLeads]);
  const leads =
    options.limit !== undefined && options.limit > 0
      ? combined.slice(0, options.limit)
      : combined;

  const macroLeadsCount = leads.filter(
    (l) => !isGranularCategory(l.category),
  ).length;
  const granularLeadsCount = leads.filter((l) =>
    isGranularCategory(l.category),
  ).length;

  const jurisdictionsAnalyzed = loadAllJurisdictions({
    level: options.level,
  }).length;

  return {
    generatedAt: new Date().toISOString(),
    totalLeads: leads.length,
    macroLeadsCount,
    granularLeadsCount,
    jurisdictionsAnalyzed,
    leads,
  };
}

function isRevenueShareCategory(category: AnomalyCategory): boolean {
  return category === "debt_service_burden" || category === "deficit_pressure";
}

function displayLevelForLead(lead: SpendingAnomaly): string {
  if (lead.level === "provincial") {
    const slug = lead.jurisdictionId.toLowerCase().split("/")[1] ?? "";
    if (isTerritorySlug(slug)) return "territorial";
  }
  return lead.level;
}

export function formatLeadsMarkdown(brief: ContentLeadBrief): string {
  const lines: string[] = [];

  lines.push("# Canada Spends: Spending Anomaly & Content Lead Brief");
  lines.push("");
  lines.push(
    `Generated: ${brief.generatedAt} | Jurisdictions analyzed: ${brief.jurisdictionsAnalyzed} | Leads: ${brief.totalLeads} (${brief.macroLeadsCount} macro, ${brief.granularLeadsCount} granular)`,
  );
  lines.push("");

  if (brief.leads.length === 0) {
    lines.push("No anomalies matched the requested filters.");
    return `${lines.join("\n")}\n`;
  }

  lines.push("## Summary Table");
  lines.push("");
  lines.push(
    "| # | Severity | Jurisdiction | FY | Category | Metric | Baseline | Delta |",
  );
  lines.push("|---:|---|---|---|---|---|---|---:|");

  brief.leads.forEach((lead, idx) => {
    const deltaStr =
      lead.deltaPct !== undefined
        ? isRevenueShareCategory(lead.category)
          ? `${lead.metricValue.toFixed(1)}%`
          : `${lead.deltaPct > 0 ? "+" : ""}${lead.deltaPct.toFixed(1)}%`
        : "—";
    const baseline = lead.baselineFormatted ?? "—";
    const categoryLabel = CATEGORY_LABELS[lead.category] ?? lead.category;
    lines.push(
      `| ${idx + 1} | ${lead.severity.toUpperCase()} | ${lead.jurisdictionName} | ${lead.financialYear} | ${categoryLabel} | ${lead.metricFormatted} | ${baseline} | ${deltaStr} |`,
    );
  });

  lines.push("");
  lines.push("## Detailed Content Leads");
  lines.push("");

  brief.leads.forEach((lead, idx) => {
    const categoryLabel = CATEGORY_LABELS[lead.category] ?? lead.category;
    const canadaSpendsUrl = lead.webPath.startsWith("http")
      ? lead.webPath
      : /^\/(en|fr)(\/|$)/.test(lead.webPath)
        ? `${BASE_URL}${lead.webPath}`
        : `${BASE_URL}/en${lead.webPath.startsWith("/") ? lead.webPath : `/${lead.webPath}`}`;
    const deltaParenthetical =
      lead.deltaPct !== undefined && !isRevenueShareCategory(lead.category)
        ? ` (${lead.deltaPct > 0 ? "+" : ""}${lead.deltaPct.toFixed(1)}%)`
        : "";

    lines.push(
      `### ${idx + 1}. [${lead.severity.toUpperCase()}] ${lead.headline}`,
    );
    lines.push("");
    lines.push(
      `- **Jurisdiction:** ${lead.jurisdictionName} (${displayLevelForLead(lead)}, FY ${lead.financialYear}) | **Category:** ${categoryLabel} | **Score:** ${lead.score}`,
    );
    lines.push(
      `- **Metric:** ${lead.metricFormatted}${lead.baselineFormatted ? ` vs ${lead.baselineFormatted}` : ""}${deltaParenthetical}`,
    );
    lines.push(`- **Summary:** ${lead.summary}`);
    lines.push(`- **Content angle:** ${lead.contentAngle}`);
    lines.push(`- **Caveat:** ${lead.caveat}`);

    const citationParts = lead.citations.map((c) => {
      const idTag = c.recordId ? ` [Record #${c.recordId}]` : "";
      return `[${c.label}](${c.url})${idTag}`;
    });
    if (!lead.citations.some((c) => c.url === canadaSpendsUrl)) {
      citationParts.push(`[Canada Spends page](${canadaSpendsUrl})`);
    }
    lines.push(`- **Sources:** ${citationParts.join(" · ")}`);
    lines.push("");
  });

  return `${lines.join("\n")}\n`;
}
