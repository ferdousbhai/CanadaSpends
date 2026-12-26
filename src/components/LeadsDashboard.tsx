"use client";

import { useEffect, useMemo, useState } from "react";
import { Trans, useLingui } from "@lingui/react/macro";
import Link from "next/link";
import {
  ArrowRight,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  ExternalLink as ExternalLinkIcon,
  Plus,
  RefreshCw,
} from "lucide-react";
import { ShareToolkit } from "@/components/ShareToolkit";
import { buildWeeklyDigest, formatXPost } from "@/lib/anomalies/briefings";
import {
  AnomalyCategory,
  AnomalySeverity,
  ContentLeadBrief,
  SpendingAnomaly,
} from "@/lib/anomalies/types";
import { JurisdictionLevel } from "@/lib/budgets/schema";
import { BASE_URL } from "@/lib/constants";
import { formatShare } from "@/lib/format";
import { cleanSourceLabel } from "@/lib/home/budgetView";
import { isLikelyReorganization } from "@/lib/home/findings";
import {
  formatOutlierCitation,
  outlierCardImagePath,
  outlierEmbedPath,
  outlierSharePath,
} from "@/lib/share";
import { cn, localizedPath } from "@/lib/utils";
import { Button } from "@/components/button";

interface LeadsDashboardProps {
  initialLeads: SpendingAnomaly[];
  auditLeads: SpendingAnomaly[];
  jurisdictionsAnalyzed: number;
  generatedAt: string;
  lang: string;
  initialSelectedId?: string;
  initialLevel?: "all" | JurisdictionLevel;
  initialSeverity?: "all" | AnomalySeverity;
  initialCategory?: "all" | AnomalyCategory;
}

const ALL_CATEGORIES: readonly AnomalyCategory[] = [
  "yoy_total_spending_jump",
  "yoy_department_surge",
  "per_capita_peer_outlier",
  "debt_service_burden",
  "deficit_pressure",
  "property_tax_outlier",
  "data_reconciliation_drift",
  "granular_large_award",
  "granular_vendor_concentration",
];

const SEVERITY_ORDER: Record<AnomalySeverity, number> = {
  high: 3,
  medium: 2,
  low: 1,
};

function isGranularCategory(category: AnomalyCategory): boolean {
  return (
    category === "granular_large_award" ||
    category === "granular_vendor_concentration"
  );
}

function escapeCsvCell(value: unknown): string {
  if (value === null || value === undefined) return "";
  const str = String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function buildClientMarkdown(
  brief: ContentLeadBrief,
  categoryLabels: Record<AnomalyCategory, string>,
): string {
  const lines: string[] = [
    "# Canada Spends: Spending Anomaly & Content Lead Brief",
    "",
    `Generated: ${brief.generatedAt} | Jurisdictions analyzed: ${brief.jurisdictionsAnalyzed} | Leads: ${brief.totalLeads} (${brief.macroLeadsCount} macro, ${brief.granularLeadsCount} granular)`,
    "",
  ];

  brief.leads.forEach((lead, idx) => {
    const csUrl = lead.webPath.startsWith("http")
      ? lead.webPath
      : `${BASE_URL}${lead.webPath}`;
    const deltaStr =
      lead.deltaPct !== undefined
        ? ` (${lead.deltaPct > 0 ? "+" : ""}${lead.deltaPct.toFixed(1)}%)`
        : "";
    lines.push(
      `## ${idx + 1}. [${lead.severity.toUpperCase()}] ${lead.headline}`,
    );
    lines.push("");
    lines.push(
      `- **Jurisdiction:** ${lead.jurisdictionName} (${lead.level}, FY ${lead.financialYear}) | **Category:** ${categoryLabels[lead.category] ?? lead.category} | **Score:** ${lead.score}`,
    );
    lines.push(
      `- **Metric:** ${lead.metricFormatted}${lead.baselineFormatted ? ` vs ${lead.baselineFormatted}` : ""}${deltaStr}`,
    );
    lines.push(`- **Summary:** ${lead.summary}`);
    lines.push(`- **Content angle:** ${lead.contentAngle}`);
    lines.push(`- **Caveat:** ${lead.caveat}`);
    const cites = lead.citations.map((c) => {
      const tag = c.recordId ? ` [Record #${c.recordId}]` : "";
      return `[${c.label}](${c.url})${tag}`;
    });
    if (!lead.citations.some((c) => c.url === csUrl)) {
      cites.push(`[Canada Spends page](${csUrl})`);
    }
    lines.push(`- **Sources:** ${cites.join(" · ")}`);
    lines.push("");
  });

  return `${lines.join("\n")}\n`;
}

function triggerDownload(content: string, filename: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function LeadsDashboard({
  initialLeads,
  auditLeads,
  jurisdictionsAnalyzed,
  generatedAt,
  lang,
  initialSelectedId,
  initialLevel = "all",
  initialSeverity = "all",
  initialCategory = "all",
}: LeadsDashboardProps) {
  const { t } = useLingui();

  const categoryLabels: Record<AnomalyCategory, string> = {
    yoy_total_spending_jump: t`Total spending, one-year change`,
    yoy_department_surge: t`Department, one-year change`,
    per_capita_peer_outlier: t`Spending per person`,
    debt_service_burden: t`Debt interest`,
    deficit_pressure: t`Deficit`,
    property_tax_outlier: t`Property tax per person`,
    data_reconciliation_drift: t`Data check`,
    granular_large_award: t`Large federal award`,
    granular_vendor_concentration: t`Federal vendor concentration`,
  };

  const levelLabels: Record<"all" | JurisdictionLevel, string> = {
    all: t`All`,
    federal: t`Federal`,
    provincial: t`Provincial`,
    municipal: t`Municipal`,
  };

  const [levelFilter, setLevelFilter] = useState<"all" | JurisdictionLevel>(
    initialLevel,
  );
  const [severityFilter, setSeverityFilter] = useState<"all" | AnomalySeverity>(
    initialSeverity,
  );
  const [categoryFilter, setCategoryFilter] = useState<"all" | AnomalyCategory>(
    initialCategory &&
      ALL_CATEGORIES.includes(initialCategory as AnomalyCategory)
      ? (initialCategory as AnomalyCategory)
      : "all",
  );
  const [includeAudit, setIncludeAudit] = useState(
    Boolean(
      initialSelectedId?.startsWith("data_reconciliation_drift:") ||
        initialCategory === "data_reconciliation_drift",
    ),
  );
  const [origin, setOrigin] = useState(BASE_URL);

  useEffect(() => {
    setOrigin(window.location.origin);
    if (initialSelectedId) {
      const target = document.getElementById(`lead-${initialSelectedId}`);
      if (target) {
        target.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    }
  }, [initialSelectedId]);

  const [granularLeads, setGranularLeads] = useState<SpendingAnomaly[]>([]);
  const [granularStatus, setGranularStatus] = useState<
    "idle" | "loading" | "loaded" | "error"
  >("idle");
  const [granularNote, setGranularNote] = useState<string | null>(null);
  const [showApiDrawer, setShowApiDrawer] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const allLeads = useMemo(() => {
    const map = new Map<string, SpendingAnomaly>();
    for (const l of initialLeads) map.set(l.id, l);
    if (includeAudit) {
      for (const l of auditLeads) map.set(l.id, l);
    }
    for (const l of granularLeads) map.set(l.id, l);

    return [...map.values()].sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      if (SEVERITY_ORDER[b.severity] !== SEVERITY_ORDER[a.severity]) {
        return SEVERITY_ORDER[b.severity] - SEVERITY_ORDER[a.severity];
      }
      return a.id.localeCompare(b.id);
    });
  }, [initialLeads, auditLeads, includeAudit, granularLeads]);

  const availableCategories = useMemo(() => {
    const present = new Set<AnomalyCategory>(allLeads.map((l) => l.category));
    return ALL_CATEGORIES.filter((cat) => present.has(cat));
  }, [allLeads]);

  const filteredLeads = useMemo(() => {
    return allLeads.filter((lead) => {
      if (levelFilter !== "all" && lead.level !== levelFilter) return false;
      if (severityFilter !== "all" && lead.severity !== severityFilter) {
        return false;
      }
      if (categoryFilter !== "all" && lead.category !== categoryFilter) {
        return false;
      }
      return true;
    });
  }, [allLeads, levelFilter, severityFilter, categoryFilter]);

  const severityCounts = useMemo(() => {
    let high = 0;
    let medium = 0;
    let low = 0;
    for (const l of filteredLeads) {
      if (l.severity === "high") high++;
      else if (l.severity === "medium") medium++;
      else low++;
    }
    return { high, medium, low };
  }, [filteredLeads]);

  const weeklyDigest = useMemo(
    () =>
      buildWeeklyDigest(filteredLeads, {
        lang,
        origin,
        generatedAt,
      }),
    [filteredLeads, lang, origin, generatedAt],
  );

  const handleLoadGranular = async () => {
    setGranularStatus("loading");
    setGranularNote(null);
    try {
      const response = await fetch(
        `/api/v1/anomalies?includeGranular=true&limit=60&lang=${encodeURIComponent(lang)}`,
      );
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      const payload = (await response.json()) as {
        leads?: SpendingAnomaly[];
        anomalies?: SpendingAnomaly[];
        data?: { leads?: SpendingAnomaly[] };
      };
      const returned =
        payload.leads ?? payload.data?.leads ?? payload.anomalies ?? [];
      const liveGranular = returned.filter((l) =>
        isGranularCategory(l.category),
      );

      setGranularLeads(liveGranular);
      setGranularStatus("loaded");
      setGranularNote(
        liveGranular.length > 0
          ? t`${liveGranular.length} federal contracts and grants added.`
          : t`No federal contracts or grants stand out right now.`,
      );
    } catch {
      setGranularStatus("error");
      setGranularNote(
        t`Federal contracts and grants could not be loaded. Try again in a minute.`,
      );
    }
  };

  const buildBriefForExport = (): ContentLeadBrief => {
    const granularCount = filteredLeads.filter((l) =>
      isGranularCategory(l.category),
    ).length;
    return {
      generatedAt,
      totalLeads: filteredLeads.length,
      macroLeadsCount: filteredLeads.length - granularCount,
      granularLeadsCount: granularCount,
      jurisdictionsAnalyzed,
      leads: filteredLeads,
    };
  };

  const handleDownloadMarkdown = () => {
    const brief = buildBriefForExport();
    triggerDownload(
      buildClientMarkdown(brief, categoryLabels),
      "canada-spends-leads.md",
      "text/markdown;charset=utf-8;",
    );
  };

  const handleDownloadWeeklyDigest = () => {
    triggerDownload(
      weeklyDigest.markdown,
      `canada-spends-weekly-${weeklyDigest.lang}.md`,
      "text/markdown;charset=utf-8;",
    );
  };

  const handleDownloadJson = () => {
    const brief = buildBriefForExport();
    triggerDownload(
      `${JSON.stringify(brief, null, 2)}\n`,
      "canada-spends-leads.json",
      "application/json;charset=utf-8;",
    );
  };

  const handleDownloadCsv = () => {
    const cols = [
      "ID",
      "Severity",
      "Score",
      "Level",
      "Jurisdiction",
      "FY",
      "Category",
      "Headline",
      "Metric",
      "Baseline",
      "Delta (%)",
      "Content Angle",
      "Caveat",
      "Primary Source",
      "Canada Spends Path",
    ];
    const rows = filteredLeads.map((l) => [
      l.id,
      l.severity,
      l.score,
      l.level,
      l.jurisdictionName,
      l.financialYear,
      l.category,
      l.headline,
      l.metricFormatted,
      l.baselineFormatted ?? "",
      l.deltaPct ?? "",
      l.contentAngle,
      l.caveat,
      l.citations[0]?.url ?? "",
      l.webPath,
    ]);
    const csv = [
      cols.map(escapeCsvCell).join(","),
      ...rows.map((r) => r.map(escapeCsvCell).join(",")),
    ].join("\n");
    triggerDownload(
      `${csv}\n`,
      "canada-spends-leads.csv",
      "text/csv;charset=utf-8;",
    );
  };

  const handleCopySnippet = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  const resetFilters = () => {
    setLevelFilter("all");
    setSeverityFilter("all");
    setCategoryFilter("all");
  };

  const apiSnippets = [
    {
      key: "anomalies",
      title: t`Outliers`,
      code: `curl -s "${origin}/api/v1/anomalies?includeGranular=true&limit=20"`,
    },
    {
      key: "rss",
      title: "RSS",
      code: `${origin}/feeds/outliers.xml${lang === "fr" ? "?lang=fr" : ""}`,
    },
    {
      key: "compare",
      title: t`Budgets`,
      code: `curl -s "${origin}/api/v1/jurisdictions?level=provincial&latest=true"`,
    },
    {
      key: "mcp",
      title: "MCP",
      code: `${origin}/api/mcp`,
    },
  ];

  const outlineButton =
    "cursor-pointer border-border bg-transparent shadow-none hover:bg-linen-50";
  const filterButton = (active: boolean) =>
    cn(
      "cursor-pointer border-b-2 py-1.5 text-[17px] transition-colors",
      active
        ? "border-primary text-foreground"
        : "border-transparent text-charcoal-700 hover:text-foreground",
    );

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            onClick={handleLoadGranular}
            disabled={granularStatus === "loading"}
            className="cursor-pointer"
          >
            {granularStatus === "idle" ? (
              <Plus />
            ) : (
              <RefreshCw
                className={cn(granularStatus === "loading" && "animate-spin")}
              />
            )}
            {granularLeads.length > 0 ? (
              <Trans>Refresh federal contracts</Trans>
            ) : (
              <Trans>Add federal contracts</Trans>
            )}
          </Button>
          <Button
            variant="outline"
            size="sm"
            aria-expanded={showApiDrawer}
            onClick={() => setShowApiDrawer((prev) => !prev)}
            className={outlineButton}
          >
            API
            {showApiDrawer ? <ChevronUp /> : <ChevronDown />}
          </Button>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Download className="size-4 text-charcoal-700" aria-hidden="true" />
          {[
            { label: "Markdown", onClick: handleDownloadMarkdown },
            { label: "CSV", onClick: handleDownloadCsv },
            { label: "JSON", onClick: handleDownloadJson },
          ].map(({ label, onClick }) => (
            <Button
              key={label}
              variant="outline"
              size="sm"
              aria-label={t`Download ${label}`}
              onClick={onClick}
              className={outlineButton}
            >
              {label}
            </Button>
          ))}
        </div>
      </div>

      <div
        className="mt-3 flex flex-wrap items-center gap-2"
        role="group"
        aria-label={t`Weekly digest`}
      >
        <span className="text-[13px] font-medium text-charcoal-700">
          <Trans>Weekly digest</Trans>
        </span>
        <Button
          variant="outline"
          size="sm"
          disabled={weeklyDigest.leads.length === 0}
          onClick={() => handleCopySnippet("weekly-x", weeklyDigest.xThread)}
          className={outlineButton}
        >
          {copiedKey === "weekly-x" ? (
            <Check className="text-pine-700" aria-hidden="true" />
          ) : (
            <Copy aria-hidden="true" />
          )}
          {copiedKey === "weekly-x" ? (
            <Trans>Copied</Trans>
          ) : (
            <Trans>Copy X thread</Trans>
          )}
        </Button>
        <Button
          variant="outline"
          size="sm"
          disabled={weeklyDigest.leads.length === 0}
          onClick={() => handleCopySnippet("weekly-md", weeklyDigest.markdown)}
          className={outlineButton}
        >
          {copiedKey === "weekly-md" ? (
            <Check className="text-pine-700" aria-hidden="true" />
          ) : (
            <Copy aria-hidden="true" />
          )}
          {copiedKey === "weekly-md" ? (
            <Trans>Copied</Trans>
          ) : (
            <Trans>Copy newsletter</Trans>
          )}
        </Button>
        <Button
          variant="outline"
          size="sm"
          disabled={weeklyDigest.leads.length === 0}
          onClick={handleDownloadWeeklyDigest}
          className={outlineButton}
        >
          <Download aria-hidden="true" />
          <Trans>Download .md</Trans>
        </Button>
      </div>

      {granularNote && (
        <p
          role="status"
          className={cn(
            "mt-4 text-base",
            granularStatus === "error" ? "text-auburn-800" : "text-pine-700",
          )}
        >
          {granularNote}
        </p>
      )}

      {showApiDrawer && (
        <div className="mt-6 grid gap-x-10 gap-y-5 lg:grid-cols-2">
          {apiSnippets.map((item) => (
            <div key={item.key} className="min-w-0">
              <div className="flex items-baseline justify-between gap-2">
                <span className="display text-lg">{item.title}</span>
                <button
                  type="button"
                  onClick={() => handleCopySnippet(item.key, item.code)}
                  className="inline-flex cursor-pointer items-center gap-1 text-[15px] text-primary hover:underline"
                >
                  {copiedKey === item.key ? (
                    <Check className="size-3.5" />
                  ) : (
                    <Copy className="size-3.5" />
                  )}
                  {copiedKey === item.key ? (
                    <Trans>Copied</Trans>
                  ) : (
                    <Trans>Copy</Trans>
                  )}
                </button>
              </div>
              <pre className="mt-1 bg-plate px-4 py-3 text-[13px] leading-5 break-all whitespace-pre-wrap text-linen-100">
                {item.code}
              </pre>
            </div>
          ))}
        </div>
      )}

      <div className="mt-10 flex flex-wrap items-center gap-x-10 gap-y-2 border-b border-foreground pb-3">
        <div className="flex gap-5" role="group" aria-label={t`Level`}>
          {(["all", "federal", "provincial", "municipal"] as const).map(
            (lvl) => (
              <button
                key={lvl}
                type="button"
                aria-pressed={levelFilter === lvl}
                onClick={() => setLevelFilter(lvl)}
                className={filterButton(levelFilter === lvl)}
              >
                {levelLabels[lvl]}
              </button>
            ),
          )}
        </div>
        <select
          aria-label={t`Severity`}
          value={severityFilter}
          onChange={(e) =>
            setSeverityFilter(e.target.value as "all" | AnomalySeverity)
          }
          className="h-9 border-0 border-b border-border bg-transparent pr-8 pl-0 text-[15px]"
        >
          <option value="all">{t`Any severity`}</option>
          <option value="high">{t`High (${severityCounts.high})`}</option>
          <option value="medium">{t`Medium (${severityCounts.medium})`}</option>
          <option value="low">{t`Low (${severityCounts.low})`}</option>
        </select>
        <select
          aria-label={t`Kind`}
          value={categoryFilter}
          onChange={(e) =>
            setCategoryFilter(e.target.value as "all" | AnomalyCategory)
          }
          className="h-9 max-w-full border-0 border-b border-border bg-transparent pr-8 pl-0 text-[15px]"
        >
          <option value="all">{t`Any kind`}</option>
          {availableCategories.map((cat) => (
            <option key={cat} value={cat}>
              {categoryLabels[cat]}
            </option>
          ))}
        </select>
        {auditLeads.length > 0 && (
          <label className="inline-flex cursor-pointer items-center gap-2 text-[15px] select-none">
            <input
              type="checkbox"
              checked={includeAudit}
              onChange={(e) => {
                const checked = e.target.checked;
                setIncludeAudit(checked);
                if (
                  !checked &&
                  categoryFilter === "data_reconciliation_drift"
                ) {
                  setCategoryFilter("all");
                }
              }}
              className="border-charcoal-700 bg-transparent text-primary focus:ring-primary"
            />
            <Trans>Data checks ({auditLeads.length})</Trans>
          </label>
        )}
        <span className="ml-auto font-mono text-sm text-charcoal-700">
          <Trans>
            {filteredLeads.length} of {allLeads.length}
          </Trans>
        </span>
      </div>

      {filteredLeads.length === 0 ? (
        <div className="flex items-center gap-4 py-10">
          <p className="text-lg">
            <Trans>No outliers match these filters.</Trans>
          </p>
          <Button
            variant="outline"
            size="sm"
            onClick={resetFilters}
            className={outlineButton}
          >
            <Trans>Reset filters</Trans>
          </Button>
        </div>
      ) : (
        <ul>
          {filteredLeads.map((lead) => (
            <LeadRow
              key={lead.id}
              lead={lead}
              lang={lang}
              origin={origin}
              categoryLabel={categoryLabels[lead.category] ?? lead.category}
              isSelected={initialSelectedId === lead.id}
            />
          ))}
        </ul>
      )}
    </div>
  );
}

function LeadRow({
  lead,
  lang,
  origin,
  categoryLabel,
  isSelected,
}: {
  lead: SpendingAnomaly;
  lang: string;
  origin: string;
  categoryLabel: string;
  isSelected: boolean;
}) {
  const [copiedXPost, setCopiedXPost] = useState(false);
  const isShare =
    lead.category === "deficit_pressure" ||
    lead.category === "debt_service_burden";
  const figure =
    lead.deltaPct === undefined
      ? lead.metricFormatted
      : isShare
        ? formatShare(lead.metricValue, lang)
        : formatShare(lead.deltaPct, lang, { signed: true });
  const isMacro = !isGranularCategory(lead.category);
  const citationBody = formatOutlierCitation(lead, "");

  const handleCopyXPost = async () => {
    try {
      await navigator.clipboard.writeText(formatXPost(lead, { lang, origin }));
      setCopiedXPost(true);
      setTimeout(() => setCopiedXPost(false), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  const compactActionButton =
    "inline-flex cursor-pointer items-center gap-1.5 border border-border bg-transparent px-2.5 py-1 text-[13px] text-charcoal-800 transition-colors hover:border-foreground hover:bg-linen-50 hover:text-foreground";

  return (
    <li
      id={`lead-${lead.id}`}
      className={cn(
        "border-b border-border",
        isSelected && "border-l-2 border-l-primary pl-4",
      )}
    >
      <details className="group" open={isSelected}>
        <summary className="grid cursor-pointer list-none items-center gap-x-8 gap-y-1 py-4 hover:bg-linen-50 md:grid-cols-[150px_minmax(0,1fr)_20px] [&::-webkit-details-marker]:hidden">
          <span className="display text-[1.75rem] leading-none whitespace-nowrap">
            {figure}
          </span>
          <span>
            <span className="block text-lg leading-7">{lead.headline}</span>
            <span className="block text-[15px] leading-6 text-charcoal-700">
              {categoryLabel}
              {isLikelyReorganization(lead) && (
                <>
                  . <Trans>Programs may have moved between ministries.</Trans>
                </>
              )}
            </span>
          </span>
          <ChevronDown
            aria-hidden="true"
            className="size-5 self-center text-charcoal-700 transition-transform group-open:rotate-180 max-md:hidden"
          />
        </summary>
        <div className="max-w-[72ch] space-y-3 pb-7 text-base leading-relaxed md:ml-[182px]">
          <p>{lead.summary}</p>
          <p>{lead.contentAngle}</p>
          <p className="text-charcoal-700">{lead.caveat}</p>
          <div className="flex flex-wrap gap-x-6 gap-y-1.5 text-[15px]">
            {lead.citations.map((cite, idx) => (
              <a
                key={`${cite.url}-${idx}`}
                href={cite.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-baseline gap-1 underline decoration-border underline-offset-4 hover:text-primary"
              >
                {cleanSourceLabel(cite.label)}
                {cite.recordId && ` (#${cite.recordId})`}
                <ExternalLinkIcon className="size-3 shrink-0" />
              </a>
            ))}
            {!lead.webPath.startsWith("http") && (
              <Link
                href={localizedPath(lead.webPath, lang)}
                className="inline-flex items-center gap-1 text-primary hover:underline"
              >
                {isGranularCategory(lead.category) ? (
                  <Trans>Full record</Trans>
                ) : (
                  <Trans>Full budget</Trans>
                )}
                <ArrowRight className="size-3.5" />
              </Link>
            )}
          </div>
          <div className="flex flex-wrap items-start gap-2 pt-2">
            {isMacro && (
              <ShareToolkit
                compact
                sharePath={outlierSharePath(lead.id, lang)}
                pngPath={outlierCardImagePath(lead.id, lang, {
                  download: true,
                })}
                embedPath={outlierEmbedPath(lead.id, lang)}
                embedTitle={`${lead.headline} | Canada Spends`}
                embedHeight={340}
                citationBody={citationBody}
              />
            )}
            <button
              type="button"
              onClick={handleCopyXPost}
              className={compactActionButton}
            >
              {copiedXPost ? (
                <Check className="size-3.5 text-pine-700" aria-hidden="true" />
              ) : (
                <Copy className="size-3.5" aria-hidden="true" />
              )}
              {copiedXPost ? <Trans>Copied</Trans> : <Trans>X post</Trans>}
            </button>
          </div>
        </div>
      </details>
    </li>
  );
}
