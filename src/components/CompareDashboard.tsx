"use client";

import { useEffect, useMemo, useState } from "react";
import { Trans, useLingui } from "@lingui/react/macro";
import Link from "next/link";
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  ArrowUpDown,
  Check,
  Copy,
  Download,
} from "lucide-react";
import { ShareToolkit } from "@/components/ShareToolkit";
import { NormalizedJurisdiction } from "@/lib/budgets/schema";
import { useDataLabels } from "@/lib/dataLabels";
import {
  formatBudgetAmount,
  formatCount,
  formatPerPerson,
  formatShare,
} from "@/lib/format";
import { cleanFlowName } from "@/lib/home/budgetView";
import {
  compareCardImagePath,
  compareEmbedPath,
  comparePagePath,
  filterByCompareScope,
  formatCompareCitation,
  type CompareMetricKey,
  type CompareScope,
  type CompareUrlState,
} from "@/lib/share";
import { cn, localizedPath } from "@/lib/utils";
import { Button } from "@/components/button";

type MetricKey = CompareMetricKey;

type SortColumn =
  | "name"
  | "spendingBillions"
  | "revenueBillions"
  | "surplusDeficitBillions"
  | "perCapitaSpendingCad"
  | "debtInterestShareOfRevenuePct"
  | "netDebtPerCapitaCad"
  | "propertyTaxPerCapitaCad"
  | "totalEmployees";

interface CompareDashboardProps {
  jurisdictions: NormalizedJurisdiction[];
  lang: string;
  initialState?: CompareUrlState;
}

function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1
    ? sorted[mid]
    : (sorted[mid - 1] + sorted[mid]) / 2;
}

function escapeCsvCell(value: unknown): string {
  if (value === null || value === undefined) return "";
  const str = String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function CompareDashboard({
  jurisdictions,
  lang,
  initialState,
}: CompareDashboardProps) {
  const { t } = useLingui();
  const label = useDataLabels();

  const formatCad = (value: number | null): string => {
    if (value === null || !Number.isFinite(value)) return "—";
    return formatPerPerson(value, lang);
  };

  const formatMoney = (value: number): string =>
    formatBudgetAmount(value, lang);

  const formatBalance = (value: number): string =>
    formatBudgetAmount(value, lang, { signed: true });

  const formatPct = (value: number | null): string => {
    if (value === null || !Number.isFinite(value)) return "—";
    return formatShare(value, lang);
  };

  const formatDeltaPct = (a: number | null, b: number | null): string => {
    if (a === null || b === null || a === 0) return "—";
    const pct = ((b - a) / Math.abs(a)) * 100;
    return formatShare(pct, lang, { signed: true });
  };

  const formatPoints = (value: number): string => {
    const number = new Intl.NumberFormat(lang === "fr" ? "fr-CA" : "en-CA", {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    }).format(Math.abs(Number(value.toFixed(1))));
    const sign = value > 0 ? "+" : value < 0 ? "-" : "";
    const unit = lang === "fr" ? "pt" : "pts";
    return `${sign}${number} ${unit}`;
  };

  const provinces = useMemo(
    () => filterByCompareScope(jurisdictions, "provincial"),
    [jurisdictions],
  );
  const territories = useMemo(
    () => filterByCompareScope(jurisdictions, "territorial"),
    [jurisdictions],
  );
  const municipalities = useMemo(
    () => filterByCompareScope(jurisdictions, "municipal"),
    [jurisdictions],
  );

  const [scope, setScope] = useState<CompareScope>(
    initialState?.scope ?? "provincial",
  );
  const [chartMetric, setChartMetric] = useState<MetricKey>(
    initialState?.metric ?? "perCapitaSpendingCad",
  );
  const [sortCol, setSortCol] = useState<SortColumn>("perCapitaSpendingCad");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [copiedApi, setCopiedApi] = useState(false);

  const activeList =
    scope === "provincial"
      ? provinces
      : scope === "territorial"
        ? territories
        : municipalities;
  const isMunicipalScope = scope === "municipal";

  const pickInitialPair = (
    targetScope: CompareScope,
    list: NormalizedJurisdiction[],
  ): [string, string] => {
    const a =
      initialState?.scope === targetScope &&
      initialState.a &&
      list.some((j) => j.id === initialState.a)
        ? initialState.a
        : (list[0]?.id ?? "");
    const b =
      initialState?.scope === targetScope &&
      initialState.b &&
      list.some((j) => j.id === initialState.b)
        ? initialState.b
        : (list[1]?.id ?? list[0]?.id ?? "");
    return [a, b];
  };

  const [pairByScope, setPairByScope] = useState<
    Record<CompareScope, [string, string]>
  >(() => ({
    provincial: pickInitialPair("provincial", provinces),
    territorial: pickInitialPair("territorial", territories),
    municipal: pickInitialPair("municipal", municipalities),
  }));

  const [selectedAId, selectedBId] = pairByScope[scope];
  const jurisdictionA =
    activeList.find((j) => j.id === selectedAId) ?? activeList[0] ?? null;
  const jurisdictionB =
    activeList.find((j) => j.id === selectedBId) ??
    activeList[1] ??
    activeList[0] ??
    null;

  useEffect(() => {
    const nextPath = comparePagePath(
      {
        scope,
        metric: chartMetric,
        a: jurisdictionA?.id,
        b: jurisdictionB?.id,
      },
      lang,
    );
    const current = `${window.location.pathname}${window.location.search}`;
    if (nextPath !== current) {
      window.history.replaceState(null, "", nextPath);
    }
  }, [scope, chartMetric, jurisdictionA?.id, jurisdictionB?.id, lang]);

  const handleScopeChange = (next: CompareScope) => {
    setScope(next);
    if (next !== "municipal" && chartMetric === "propertyTaxPerCapitaCad") {
      setChartMetric("perCapitaSpendingCad");
    } else if (
      next === "municipal" &&
      chartMetric === "debtInterestShareOfRevenuePct"
    ) {
      setChartMetric("perCapitaSpendingCad");
    }
    if (
      next !== "municipal" &&
      (sortCol === "propertyTaxPerCapitaCad" || sortCol === "totalEmployees")
    ) {
      setSortCol("perCapitaSpendingCad");
    } else if (
      next === "municipal" &&
      (sortCol === "debtInterestShareOfRevenuePct" ||
        sortCol === "netDebtPerCapitaCad")
    ) {
      setSortCol("perCapitaSpendingCad");
    }
  };

  const handleSort = (col: SortColumn) => {
    if (sortCol === col) {
      setSortDir((prev) => (prev === "desc" ? "asc" : "desc"));
    } else {
      setSortCol(col);
      setSortDir(col === "name" ? "asc" : "desc");
    }
  };

  const sortedRows = useMemo(() => {
    return [...activeList].sort((a, b) => {
      if (sortCol === "name") {
        return sortDir === "asc"
          ? a.name.localeCompare(b.name)
          : b.name.localeCompare(a.name);
      }
      const av = a[sortCol];
      const bv = b[sortCol];
      if (av === null && bv === null) return a.name.localeCompare(b.name);
      if (av === null) return 1;
      if (bv === null) return -1;
      return sortDir === "asc" ? av - bv : bv - av;
    });
  }, [activeList, sortCol, sortDir]);

  const metricTabs: Array<{ key: MetricKey; label: string }> = !isMunicipalScope
    ? [
        { key: "perCapitaSpendingCad", label: t`Spending per person` },
        { key: "spendingBillions", label: t`Total spending` },
        { key: "surplusDeficitBillions", label: t`Balance` },
        {
          key: "debtInterestShareOfRevenuePct",
          label: t`Debt interest, % of revenue`,
        },
      ]
    : [
        { key: "perCapitaSpendingCad", label: t`Spending per person` },
        { key: "spendingBillions", label: t`Total spending` },
        { key: "surplusDeficitBillions", label: t`Balance` },
        { key: "propertyTaxPerCapitaCad", label: t`Property tax per person` },
      ];

  const barData = useMemo(() => {
    const items = activeList.map((j) => {
      const value = j[chartMetric];
      return {
        jurisdiction: j,
        value:
          typeof value === "number" && Number.isFinite(value) ? value : null,
      };
    });

    items.sort((a, b) => {
      if (a.value === null && b.value === null) {
        return a.jurisdiction.name.localeCompare(b.jurisdiction.name);
      }
      if (a.value === null) return 1;
      if (b.value === null) return -1;
      return b.value - a.value;
    });

    const numericValues = items
      .map((i) => i.value)
      .filter((v): v is number => v !== null);
    const maxAbs = Math.max(...numericValues.map((v) => Math.abs(v)), 1);
    const peerMedian = median(numericValues);

    return { items, maxAbs, peerMedian };
  }, [activeList, chartMetric]);

  const formatMetricValue = (key: MetricKey, value: number | null): string => {
    if (value === null) return t`N/A`;
    if (key === "perCapitaSpendingCad" || key === "propertyTaxPerCapitaCad") {
      return formatCad(value);
    }
    if (key === "spendingBillions") return formatMoney(value);
    if (key === "surplusDeficitBillions") return formatBalance(value);
    return formatPct(value);
  };

  const rankState: CompareUrlState = {
    scope,
    metric: chartMetric,
    view: "rank",
  };
  const head2HeadState: CompareUrlState = {
    scope,
    metric: chartMetric,
    a: jurisdictionA?.id,
    b: jurisdictionB?.id,
    view: "head2head",
  };
  const activeMetricLabel =
    metricTabs.find((tab) => tab.key === chartMetric)?.label ?? "";
  const scopeLabel =
    scope === "provincial"
      ? t`Provinces`
      : scope === "territorial"
        ? t`Territories`
        : t`Cities`;
  const rankLeader = barData.items.find((i) => i.value !== null);
  const rankCitationBody = rankLeader
    ? `${activeMetricLabel} (${scopeLabel}): ${label(rankLeader.jurisdiction.name)} ${formatMetricValue(chartMetric, rankLeader.value)}${barData.peerMedian !== null ? ` (${t`Median`} ${formatMetricValue(chartMetric, barData.peerMedian)})` : ""}.`
    : `${activeMetricLabel} (${scopeLabel}).`;
  const pairCitationBody =
    jurisdictionA && jurisdictionB
      ? formatCompareCitation(jurisdictionA, jurisdictionB, "", lang)
      : "";

  const handleDownloadCsv = () => {
    const headers = !isMunicipalScope
      ? [
          "Jurisdiction",
          "Fiscal Year",
          "Spending ($B)",
          "Revenue ($B)",
          "Surplus/Deficit ($B)",
          "Population",
          "Per-Capita Spending ($)",
          "Debt Interest ($B)",
          "Debt Interest (% Revenue)",
          "Net debt per person ($)",
          "Primary Source",
        ]
      : [
          "Municipality",
          "Province",
          "Fiscal Year",
          "Spending ($B)",
          "Revenue ($B)",
          "Balance ($B)",
          "Population",
          "Per-Capita Spending ($)",
          "Property Tax / Capita ($)",
          "Employees",
          "Primary Source",
        ];

    const rows = sortedRows.map((j) =>
      !isMunicipalScope
        ? [
            j.name,
            j.financialYear,
            j.spendingBillions.toFixed(3),
            j.revenueBillions.toFixed(3),
            j.surplusDeficitBillions.toFixed(3),
            j.population ?? "",
            j.perCapitaSpendingCad ?? "",
            j.debtInterestBillions ?? "",
            j.debtInterestShareOfRevenuePct ?? "",
            j.netDebtPerCapitaCad ?? "",
            j.sourceUrl,
          ]
        : [
            j.name,
            j.province,
            j.financialYear,
            j.spendingBillions.toFixed(3),
            j.revenueBillions.toFixed(3),
            j.surplusDeficitBillions.toFixed(3),
            j.population ?? "",
            j.perCapitaSpendingCad ?? "",
            j.propertyTaxPerCapitaCad ?? "",
            j.totalEmployees ?? "",
            j.sourceUrl,
          ],
    );

    const csv = [
      headers.map(escapeCsvCell).join(","),
      ...rows.map((r) => r.map(escapeCsvCell).join(",")),
    ].join("\n");

    const blob = new Blob([`${csv}\n`], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `canada-spends-${scope}-comparison.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleCopyApiUrl = async () => {
    const apiUrl = isMunicipalScope
      ? `${window.location.origin}/api/v1/jurisdictions?level=municipal&latest=true`
      : `${window.location.origin}/api/v1/compare?ids=${activeList.map((j) => j.id).join(",")}`;
    try {
      await navigator.clipboard.writeText(apiUrl);
      setCopiedApi(true);
      setTimeout(() => setCopiedApi(false), 2000);
    } catch {
      // Fallback ignored if clipboard blocked
    }
  };

  const SortIcon = ({ col }: { col: SortColumn }) => {
    if (sortCol !== col) {
      return <ArrowUpDown className="h-3.5 w-3.5 opacity-45" />;
    }
    return sortDir === "desc" ? (
      <ArrowDown className="h-3.5 w-3.5 text-primary" />
    ) : (
      <ArrowUp className="h-3.5 w-3.5 text-primary" />
    );
  };

  return (
    <div className="space-y-14">
      {/* Scope toggle & export actions */}
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div
          className="flex flex-wrap gap-x-6 gap-y-2"
          role="tablist"
          aria-label={t`Jurisdiction level`}
        >
          <button
            type="button"
            role="tab"
            aria-selected={scope === "provincial"}
            onClick={() => handleScopeChange("provincial")}
            className={cn(
              "cursor-pointer border-b-2 py-1.5 text-xl transition-colors",
              scope === "provincial"
                ? "border-primary text-foreground"
                : "border-transparent text-charcoal-700 hover:text-foreground",
            )}
          >
            <Trans>Provinces</Trans> ({provinces.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={scope === "territorial"}
            onClick={() => handleScopeChange("territorial")}
            className={cn(
              "cursor-pointer border-b-2 py-1.5 text-xl transition-colors",
              scope === "territorial"
                ? "border-primary text-foreground"
                : "border-transparent text-charcoal-700 hover:text-foreground",
            )}
          >
            <Trans>Territories</Trans> ({territories.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={scope === "municipal"}
            onClick={() => handleScopeChange("municipal")}
            className={cn(
              "cursor-pointer border-b-2 py-1.5 text-xl transition-colors",
              scope === "municipal"
                ? "border-primary text-foreground"
                : "border-transparent text-charcoal-700 hover:text-foreground",
            )}
          >
            <Trans>Cities</Trans> ({municipalities.length})
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={handleDownloadCsv}
            className="cursor-pointer border-border bg-transparent shadow-none hover:bg-linen-50"
          >
            <Download className="h-4 w-4" />
            <Trans>Download CSV</Trans>
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={handleCopyApiUrl}
            className="cursor-pointer border-border bg-transparent shadow-none hover:bg-linen-50"
          >
            {copiedApi ? (
              <>
                <Check className="h-4 w-4 text-pine-700" />
                <Trans>Copied</Trans>
              </>
            ) : (
              <>
                <Copy className="h-4 w-4" />
                <Trans>Copy API URL</Trans>
              </>
            )}
          </Button>
        </div>
      </div>

      {/* Horizontal comparison bars */}
      <div className="border-t border-foreground pt-6">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <div className="flex flex-wrap gap-1.5">
            {metricTabs.map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setChartMetric(tab.key)}
                className={cn(
                  "cursor-pointer border px-3 py-1.5 text-[15px] transition-colors",
                  chartMetric === tab.key
                    ? "border-foreground bg-foreground text-linen-50"
                    : "border-border text-charcoal-800 hover:bg-linen-50",
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-6 text-sm font-mono text-charcoal-700">
            {barData.peerMedian !== null && (
              <span>
                <Trans>Median</Trans>{" "}
                <strong className="font-normal text-foreground">
                  {formatMetricValue(chartMetric, barData.peerMedian)}
                </strong>
              </span>
            )}
          </div>
        </div>

        <div>
          {barData.items.map(({ jurisdiction: j, value }) => {
            const isDiverging = chartMetric === "surplusDeficitBillions";
            const pctWidth =
              value !== null
                ? Math.max(2, (Math.abs(value) / barData.maxAbs) * 100)
                : 0;
            const medianPosPct =
              !isDiverging &&
              barData.peerMedian !== null &&
              barData.peerMedian > 0
                ? Math.min(100, (barData.peerMedian / barData.maxAbs) * 100)
                : null;

            const barColor = isDiverging
              ? value !== null && value < 0
                ? "bg-primary"
                : "bg-pine-600"
              : "bg-primary";

            const medianLabel = formatMetricValue(
              chartMetric,
              barData.peerMedian,
            );

            return (
              <div
                key={j.id}
                className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-2 py-3 sm:grid-cols-[260px_1fr_110px] sm:py-2"
              >
                <div className="flex items-baseline gap-2">
                  <Link
                    href={localizedPath(j.webPath, lang)}
                    className="display text-lg hover:text-primary hover:underline"
                  >
                    {label(j.name)}
                  </Link>
                  <span className="shrink-0 font-mono text-[13px] text-charcoal-700">
                    {j.financialYear}
                  </span>
                </div>

                <div className="relative h-3.5 max-sm:order-last max-sm:col-span-2">
                  {value !== null ? (
                    <div
                      className={cn(
                        "h-full transition-[width] duration-300",
                        barColor,
                      )}
                      style={{ width: `${pctWidth}%` }}
                    />
                  ) : (
                    <div className="h-full flex items-center text-sm text-charcoal-700">
                      <Trans>Not reported</Trans>
                    </div>
                  )}
                  {medianPosPct !== null && (
                    <div
                      className="pointer-events-none absolute -inset-y-1 border-l-[1.5px] sm:-inset-y-[15px] border-dashed border-foreground"
                      style={{ left: `${medianPosPct}%` }}
                      title={t`Median ${medianLabel}`}
                    />
                  )}
                </div>

                <div
                  className={cn(
                    "text-right font-mono text-sm tabular-nums",
                    isDiverging && value !== null && value < 0
                      ? "text-primary"
                      : isDiverging && value !== null && value > 0
                        ? "text-pine-700"
                        : "text-foreground",
                  )}
                >
                  {formatMetricValue(chartMetric, value)}
                </div>
              </div>
            );
          })}
        </div>

        <ShareToolkit
          className="mt-6"
          compact
          sharePath={comparePagePath(rankState, lang)}
          pngPath={compareCardImagePath(rankState, lang, { download: true })}
          embedPath={compareEmbedPath(rankState, lang)}
          embedTitle={`${activeMetricLabel} | Canada Spends`}
          embedHeight={
            scope === "municipal" ? 560 : scope === "territorial" ? 260 : 440
          }
          citationBody={rankCitationBody}
        />
      </div>

      {/* Sortable comparison table */}
      <div className="border-t border-foreground">
        <div className="overflow-x-auto">
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="border-b border-border text-left text-[15px] whitespace-nowrap text-charcoal-700">
                <th className="py-3 pr-3 font-normal">
                  <button
                    type="button"
                    onClick={() => handleSort("name")}
                    className="inline-flex items-center gap-1.5 hover:text-foreground cursor-pointer"
                  >
                    {scope === "provincial" ? (
                      <Trans>Province</Trans>
                    ) : scope === "territorial" ? (
                      <Trans>Territory</Trans>
                    ) : (
                      <Trans>City</Trans>
                    )}
                    <SortIcon col="name" />
                  </button>
                </th>
                <th className="py-3 px-3 font-normal">
                  <Trans>Year</Trans>
                </th>
                <th className="py-3 px-3 font-normal text-right">
                  <button
                    type="button"
                    onClick={() => handleSort("spendingBillions")}
                    className="inline-flex items-center justify-end gap-1.5 hover:text-foreground cursor-pointer ml-auto"
                  >
                    <Trans>Spending</Trans>
                    <SortIcon col="spendingBillions" />
                  </button>
                </th>
                <th className="py-3 px-3 font-normal text-right">
                  <button
                    type="button"
                    onClick={() => handleSort("revenueBillions")}
                    className="inline-flex items-center justify-end gap-1.5 hover:text-foreground cursor-pointer ml-auto"
                  >
                    <Trans>Revenue</Trans>
                    <SortIcon col="revenueBillions" />
                  </button>
                </th>
                <th className="py-3 px-3 font-normal text-right">
                  <button
                    type="button"
                    onClick={() => handleSort("surplusDeficitBillions")}
                    className="inline-flex items-center justify-end gap-1.5 hover:text-foreground cursor-pointer ml-auto"
                  >
                    <Trans>Balance</Trans>
                    <SortIcon col="surplusDeficitBillions" />
                  </button>
                </th>
                <th className="py-3 px-3 font-normal text-right">
                  <button
                    type="button"
                    onClick={() => handleSort("perCapitaSpendingCad")}
                    className="inline-flex items-center justify-end gap-1.5 hover:text-foreground cursor-pointer ml-auto"
                  >
                    <Trans>Per person</Trans>
                    <SortIcon col="perCapitaSpendingCad" />
                  </button>
                </th>
                {!isMunicipalScope ? (
                  <>
                    <th className="py-3 px-3 font-normal text-right">
                      <button
                        type="button"
                        onClick={() =>
                          handleSort("debtInterestShareOfRevenuePct")
                        }
                        className="inline-flex items-center justify-end gap-1.5 hover:text-foreground cursor-pointer ml-auto"
                      >
                        <Trans>Debt interest</Trans>
                        <SortIcon col="debtInterestShareOfRevenuePct" />
                      </button>
                    </th>
                    <th className="py-3 pl-3 font-normal text-right">
                      <button
                        type="button"
                        onClick={() => handleSort("netDebtPerCapitaCad")}
                        className="inline-flex items-center justify-end gap-1.5 hover:text-foreground cursor-pointer ml-auto"
                      >
                        <Trans>Net debt per person</Trans>
                        <SortIcon col="netDebtPerCapitaCad" />
                      </button>
                    </th>
                  </>
                ) : (
                  <>
                    <th className="py-3 px-3 font-normal text-right">
                      <button
                        type="button"
                        onClick={() => handleSort("propertyTaxPerCapitaCad")}
                        className="inline-flex items-center justify-end gap-1.5 hover:text-foreground cursor-pointer ml-auto"
                      >
                        <Trans>Property tax per person</Trans>
                        <SortIcon col="propertyTaxPerCapitaCad" />
                      </button>
                    </th>
                    <th className="py-3 pl-3 font-normal text-right">
                      <button
                        type="button"
                        onClick={() => handleSort("totalEmployees")}
                        className="inline-flex items-center justify-end gap-1.5 hover:text-foreground cursor-pointer ml-auto"
                      >
                        <Trans>Staff</Trans>
                        <SortIcon col="totalEmployees" />
                      </button>
                    </th>
                  </>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-border/70">
              {sortedRows.map((j) => (
                <tr key={j.id} className="hover:bg-linen-50">
                  <td className="display py-3 pr-3 text-lg whitespace-nowrap">
                    <Link
                      href={localizedPath(j.webPath, lang)}
                      className="text-foreground hover:text-primary hover:underline inline-flex items-center gap-1"
                    >
                      {label(j.name)}
                    </Link>
                  </td>
                  <td className="py-3 px-3 font-mono text-[13px] whitespace-nowrap text-charcoal-700">
                    {j.financialYear}
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums">
                    {formatMoney(j.spendingBillions)}
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums text-charcoal-800">
                    {formatMoney(j.revenueBillions)}
                  </td>
                  <td
                    className={cn(
                      "py-3 px-3 text-right font-mono tabular-nums",
                      j.surplusDeficitBillions < 0
                        ? "text-primary"
                        : "text-pine-700",
                    )}
                  >
                    {formatBalance(j.surplusDeficitBillions)}
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums">
                    {formatCad(j.perCapitaSpendingCad)}
                  </td>
                  {!isMunicipalScope ? (
                    <>
                      <td className="py-3 px-3 text-right font-mono tabular-nums">
                        {formatPct(j.debtInterestShareOfRevenuePct)}
                      </td>
                      <td className="py-3 pl-3 text-right font-mono tabular-nums text-charcoal-800">
                        {formatCad(j.netDebtPerCapitaCad)}
                      </td>
                    </>
                  ) : (
                    <>
                      <td className="py-3 px-3 text-right font-mono tabular-nums">
                        {formatCad(j.propertyTaxPerCapitaCad)}
                      </td>
                      <td className="py-3 pl-3 text-right font-mono tabular-nums text-charcoal-800">
                        {j.totalEmployees !== null
                          ? formatCount(Math.round(j.totalEmployees), lang)
                          : "—"}
                      </td>
                    </>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Side-by-side two-jurisdiction diff card */}
      {jurisdictionA && jurisdictionB && activeList.length >= 2 && (
        <div className="border-t border-foreground pt-6">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
            <h2 className="text-3xl font-medium tracking-[-0.025em]">
              <Trans>Head to head</Trans>
            </h2>
            <div className="flex flex-wrap items-center gap-2 max-sm:w-full">
              <select
                aria-label={t`First jurisdiction`}
                value={jurisdictionA.id}
                onChange={(e) =>
                  setPairByScope((prev) => ({
                    ...prev,
                    [scope]: [e.target.value, prev[scope][1]],
                  }))
                }
                className="h-10 border border-border bg-transparent pr-9 pl-3 text-[15px] max-sm:w-full"
              >
                {activeList.map((j) => (
                  <option key={j.id} value={j.id}>
                    {label(j.name)} ({j.financialYear})
                  </option>
                ))}
              </select>
              <span className="px-1 text-[15px] text-charcoal-700 max-sm:hidden">
                <Trans>vs</Trans>
              </span>
              <select
                aria-label={t`Second jurisdiction`}
                value={jurisdictionB.id}
                onChange={(e) =>
                  setPairByScope((prev) => ({
                    ...prev,
                    [scope]: [prev[scope][0], e.target.value],
                  }))
                }
                className="h-10 border border-border bg-transparent pr-9 pl-3 text-[15px] max-sm:w-full"
              >
                {activeList.map((j) => (
                  <option key={j.id} value={j.id}>
                    {label(j.name)} ({j.financialYear})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="border-b border-border text-[15px] text-charcoal-700">
                  <th className="py-2 pr-3 text-left font-normal">
                    <span className="sr-only">
                      <Trans>Metric</Trans>
                    </span>
                  </th>
                  <th className="display py-2 px-3 text-right text-lg text-foreground">
                    {label(jurisdictionA.name)}
                  </th>
                  <th className="display py-2 px-3 text-right text-lg text-foreground">
                    {label(jurisdictionB.name)}
                  </th>
                  <th className="py-2 pl-3 text-right font-normal">
                    <Trans>Difference</Trans>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60 font-mono tabular-nums">
                <tr>
                  <td className="py-2.5 pr-3 font-sans text-base">
                    <Trans>Total spending</Trans>
                  </td>
                  <td className="py-2.5 px-3 text-right">
                    {formatMoney(jurisdictionA.spendingBillions)}
                  </td>
                  <td className="py-2.5 px-3 text-right">
                    {formatMoney(jurisdictionB.spendingBillions)}
                  </td>
                  <td className="py-2.5 pl-3 text-right text-charcoal-700">
                    {formatDeltaPct(
                      jurisdictionA.spendingBillions,
                      jurisdictionB.spendingBillions,
                    )}
                  </td>
                </tr>
                <tr>
                  <td className="py-2.5 pr-3 font-sans text-base">
                    <Trans>Total revenue</Trans>
                  </td>
                  <td className="py-2.5 px-3 text-right">
                    {formatMoney(jurisdictionA.revenueBillions)}
                  </td>
                  <td className="py-2.5 px-3 text-right">
                    {formatMoney(jurisdictionB.revenueBillions)}
                  </td>
                  <td className="py-2.5 pl-3 text-right text-charcoal-700">
                    {formatDeltaPct(
                      jurisdictionA.revenueBillions,
                      jurisdictionB.revenueBillions,
                    )}
                  </td>
                </tr>
                <tr>
                  <td className="py-2.5 pr-3 font-sans text-base">
                    <Trans>Balance</Trans>
                  </td>
                  <td
                    className={cn(
                      "py-2.5 px-3 text-right",
                      jurisdictionA.surplusDeficitBillions < 0
                        ? "text-primary"
                        : "text-pine-700",
                    )}
                  >
                    {formatBalance(jurisdictionA.surplusDeficitBillions)}
                  </td>
                  <td
                    className={cn(
                      "py-2.5 px-3 text-right",
                      jurisdictionB.surplusDeficitBillions < 0
                        ? "text-primary"
                        : "text-pine-700",
                    )}
                  >
                    {formatBalance(jurisdictionB.surplusDeficitBillions)}
                  </td>
                  <td className="py-2.5 pl-3 text-right text-charcoal-700">
                    {formatBalance(
                      jurisdictionB.surplusDeficitBillions -
                        jurisdictionA.surplusDeficitBillions,
                    )}
                  </td>
                </tr>
                <tr>
                  <td className="py-2.5 pr-3 font-sans text-base">
                    <Trans>Spending per person</Trans>
                  </td>
                  <td className="py-2.5 px-3 text-right">
                    {formatCad(jurisdictionA.perCapitaSpendingCad)}
                  </td>
                  <td className="py-2.5 px-3 text-right">
                    {formatCad(jurisdictionB.perCapitaSpendingCad)}
                  </td>
                  <td className="py-2.5 pl-3 text-right text-charcoal-700">
                    {jurisdictionA.perCapitaSpendingCad !== null &&
                    jurisdictionB.perCapitaSpendingCad !== null
                      ? `${formatCad(
                          jurisdictionB.perCapitaSpendingCad -
                            jurisdictionA.perCapitaSpendingCad,
                        )} (${formatDeltaPct(
                          jurisdictionA.perCapitaSpendingCad,
                          jurisdictionB.perCapitaSpendingCad,
                        )})`
                      : "—"}
                  </td>
                </tr>
                {!isMunicipalScope ? (
                  <tr>
                    <td className="py-2.5 pr-3 font-sans text-base">
                      <Trans>Debt interest, % of revenue</Trans>
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      {formatPct(jurisdictionA.debtInterestShareOfRevenuePct)}
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      {formatPct(jurisdictionB.debtInterestShareOfRevenuePct)}
                    </td>
                    <td className="py-2.5 pl-3 text-right text-charcoal-700">
                      {jurisdictionA.debtInterestShareOfRevenuePct !== null &&
                      jurisdictionB.debtInterestShareOfRevenuePct !== null
                        ? formatPoints(
                            jurisdictionB.debtInterestShareOfRevenuePct -
                              jurisdictionA.debtInterestShareOfRevenuePct,
                          )
                        : "—"}
                    </td>
                  </tr>
                ) : (
                  <tr>
                    <td className="py-2.5 pr-3 font-sans text-base">
                      <Trans>Property tax per person</Trans>
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      {formatCad(jurisdictionA.propertyTaxPerCapitaCad)}
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      {formatCad(jurisdictionB.propertyTaxPerCapitaCad)}
                    </td>
                    <td className="py-2.5 pl-3 text-right text-charcoal-700">
                      {formatDeltaPct(
                        jurisdictionA.propertyTaxPerCapitaCad,
                        jurisdictionB.propertyTaxPerCapitaCad,
                      )}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-x-12 gap-y-8 md:grid-cols-2">
            {[jurisdictionA, jurisdictionB].map((j, idx) => (
              <div key={`${j.id}-${idx}`}>
                <div className="flex items-center justify-between mb-2">
                  <span className="display text-lg">{label(j.name)}</span>
                  <Link
                    href={localizedPath(j.webPath, lang)}
                    className="inline-flex items-center gap-1 text-[15px] text-primary hover:underline"
                  >
                    <Trans>Full budget</Trans>{" "}
                    <ArrowRight className="size-3.5" />
                  </Link>
                </div>
                <ul className="divide-y divide-border border-t border-border text-base">
                  {j.departments
                    .filter((d) => d.amountBillions > 0)
                    .slice(0, 3)
                    .map((dept) => (
                      <li
                        key={dept.slug}
                        className="flex items-baseline justify-between gap-4 py-2"
                      >
                        <span className="text-charcoal-800">
                          {label(cleanFlowName(dept.name))}
                        </span>
                        <span className="shrink-0 font-mono text-sm tabular-nums text-charcoal-700">
                          {formatMoney(dept.amountBillions)} (
                          {formatShare(dept.shareOfTotalPct, lang)})
                        </span>
                      </li>
                    ))}
                </ul>
              </div>
            ))}
          </div>
          <ShareToolkit
            className="mt-6"
            compact
            sharePath={comparePagePath(head2HeadState, lang)}
            pngPath={compareCardImagePath(head2HeadState, lang, {
              download: true,
            })}
            embedPath={compareEmbedPath(head2HeadState, lang)}
            embedTitle={`${label(jurisdictionA.name)} vs ${label(jurisdictionB.name)} | Canada Spends`}
            embedHeight={390}
            citationBody={pairCitationBody}
          />
        </div>
      )}

      <p className="max-w-[80ch] text-[15px] leading-6 text-charcoal-700">
        {scope === "provincial" ? (
          <Trans>
            Debt interest is a share of revenue. Population comes from each
            report, or Statistics Canada 2024 estimates where a report has none.
          </Trans>
        ) : scope === "territorial" ? (
          <Trans>
            Federal formula transfers fund 73% to 85% of territorial revenue,
            and Arctic delivery lifts per-person spending. Debt interest is a
            share of revenue.
          </Trans>
        ) : (
          <Trans>
            City duties differ: Toronto funds transit and social housing.
            Vancouver, Edmonton and Halifax include taxes collected for other
            authorities. Mississauga and Brampton exclude Region of Peel
            services. Population comes from each report, or Statistics Canada
            2024 estimates where a report has none.
          </Trans>
        )}
      </p>
    </div>
  );
}
