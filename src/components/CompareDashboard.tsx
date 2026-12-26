"use client";

import { useEffect, useMemo, useState } from "react";
import { Trans, useLingui } from "@lingui/react/macro";
import Link from "next/link";
import { ArrowDown, ArrowRight, ArrowUp, Download } from "lucide-react";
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
  type CompareViewMode,
} from "@/lib/share";
import { cn, localizedPath } from "@/lib/utils";
import { Button } from "@/components/button";

type MetricKey = CompareMetricKey;

type NumericColumn =
  | "perCapitaSpendingCad"
  | "spendingBillions"
  | "revenueBillions"
  | "surplusDeficitBillions"
  | "debtInterestShareOfRevenuePct"
  | "netDebtPerCapitaCad"
  | "propertyTaxPerCapitaCad"
  | "totalEmployees";

type SortColumn = "name" | NumericColumn;

interface CompareDashboardProps {
  jurisdictions: NormalizedJurisdiction[];
  lang: string;
  initialState?: CompareUrlState;
}

const NON_MUNICIPAL_SHARE_METRICS: readonly MetricKey[] = [
  "perCapitaSpendingCad",
  "spendingBillions",
  "surplusDeficitBillions",
  "debtInterestShareOfRevenuePct",
];

const MUNICIPAL_SHARE_METRICS: readonly MetricKey[] = [
  "perCapitaSpendingCad",
  "spendingBillions",
  "surplusDeficitBillions",
  "propertyTaxPerCapitaCad",
];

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

function pickDefaultPair(
  scope: CompareScope,
  list: NormalizedJurisdiction[],
): [string, string] {
  if (scope === "municipal") {
    const toronto = list.find((j) => j.slug === "toronto");
    const montreal = list.find((j) => j.slug === "montreal");
    if (toronto && montreal) return [toronto.id, montreal.id];
  }
  return [list[0]?.id ?? "", list[1]?.id ?? list[0]?.id ?? ""];
}

export function CompareDashboard({
  jurisdictions,
  lang,
  initialState,
}: CompareDashboardProps) {
  const { t } = useLingui();
  const label = useDataLabels();
  const locale = lang === "fr" ? "fr-CA" : "en-CA";

  const formatCad = (value: number | null): string => {
    if (value === null || !Number.isFinite(value)) return "—";
    return formatPerPerson(value, lang);
  };

  const formatSignedCad = (value: number): string => {
    const rounded = Math.round(value);
    if (rounded === 0) return formatPerPerson(0, lang);
    const absStr = formatPerPerson(Math.abs(rounded), lang);
    return rounded > 0 ? `+${absStr}` : `-${absStr}`;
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
    const number = new Intl.NumberFormat(locale, {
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

  const initialScope: CompareScope = initialState?.scope ?? "provincial";
  const initialMetric: MetricKey =
    initialState?.metric ?? "perCapitaSpendingCad";
  const initialView: CompareViewMode =
    initialState?.view === "head2head" ||
    (Boolean(initialState?.a) &&
      Boolean(initialState?.b) &&
      initialState?.view !== "rank")
      ? "head2head"
      : "rank";

  const [scope, setScope] = useState<CompareScope>(initialScope);
  const [view, setView] = useState<CompareViewMode>(initialView);
  const [chartMetric, setChartMetric] = useState<MetricKey>(initialMetric);
  const [barMetric, setBarMetric] = useState<NumericColumn>(initialMetric);
  const [sortCol, setSortCol] = useState<SortColumn>(initialMetric);
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");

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
    const [defaultA, defaultB] = pickDefaultPair(targetScope, list);
    const a =
      initialState?.scope === targetScope &&
      initialState.a &&
      list.some((j) => j.id === initialState.a)
        ? initialState.a
        : defaultA;
    const rawB =
      initialState?.scope === targetScope &&
      initialState.b &&
      list.some((j) => j.id === initialState.b)
        ? initialState.b
        : defaultB;
    const b =
      rawB && rawB !== a
        ? rawB
        : (list.find((j) => j.id !== a)?.id ?? rawB ?? a);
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
    activeList.find((j) => j.id !== jurisdictionA?.id) ??
    activeList[0] ??
    null;

  useEffect(() => {
    const nextPath = comparePagePath(
      view === "head2head"
        ? {
            scope,
            metric: chartMetric,
            a: jurisdictionA?.id,
            b: jurisdictionB?.id,
            view: "head2head",
          }
        : {
            scope,
            metric: chartMetric,
          },
      lang,
    );
    const current = `${window.location.pathname}${window.location.search}`;
    if (nextPath !== current) {
      window.history.replaceState(null, "", nextPath);
    }
  }, [view, scope, chartMetric, jurisdictionA?.id, jurisdictionB?.id, lang]);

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
      (barMetric === "propertyTaxPerCapitaCad" ||
        barMetric === "totalEmployees")
    ) {
      setBarMetric("perCapitaSpendingCad");
    } else if (
      next === "municipal" &&
      (barMetric === "debtInterestShareOfRevenuePct" ||
        barMetric === "netDebtPerCapitaCad")
    ) {
      setBarMetric("perCapitaSpendingCad");
    }
    if (
      next !== "municipal" &&
      (sortCol === "propertyTaxPerCapitaCad" || sortCol === "totalEmployees")
    ) {
      setSortCol("perCapitaSpendingCad");
      setSortDir("desc");
    } else if (
      next === "municipal" &&
      (sortCol === "debtInterestShareOfRevenuePct" ||
        sortCol === "netDebtPerCapitaCad")
    ) {
      setSortCol("perCapitaSpendingCad");
      setSortDir("desc");
    }
  };

  const selectMetricPill = (key: MetricKey) => {
    setChartMetric(key);
    setBarMetric(key);
    setSortCol(key);
    setSortDir("desc");
  };

  const handleSort = (col: SortColumn) => {
    if (sortCol === col) {
      setSortDir((prev) => (prev === "desc" ? "asc" : "desc"));
    } else {
      setSortCol(col);
      setSortDir(col === "name" ? "asc" : "desc");
    }
    if (col !== "name") {
      setBarMetric(col);
      const validShareMetrics = isMunicipalScope
        ? MUNICIPAL_SHARE_METRICS
        : NON_MUNICIPAL_SHARE_METRICS;
      if ((validShareMetrics as readonly string[]).includes(col)) {
        setChartMetric(col as MetricKey);
      }
    }
  };

  const localizedList = useMemo(
    () =>
      [...activeList].sort((a, b) =>
        label(a.name).localeCompare(label(b.name), locale),
      ),
    [activeList, label, locale],
  );

  const sortedRows = useMemo(() => {
    const compareNames = (
      a: NormalizedJurisdiction,
      b: NormalizedJurisdiction,
    ) => label(a.name).localeCompare(label(b.name), locale);

    return [...activeList].sort((a, b) => {
      if (sortCol === "name") {
        return sortDir === "asc" ? compareNames(a, b) : compareNames(b, a);
      }
      const av = a[sortCol];
      const bv = b[sortCol];
      if (av === null && bv === null) return compareNames(a, b);
      if (av === null) return 1;
      if (bv === null) return -1;
      if (av === bv) return compareNames(a, b);
      return sortDir === "asc" ? av - bv : bv - av;
    });
  }, [activeList, sortCol, sortDir, label, locale]);

  const metricTabs: Array<{ key: MetricKey; label: string }> = !isMunicipalScope
    ? [
        { key: "perCapitaSpendingCad", label: t`Spending per person` },
        { key: "spendingBillions", label: t`Total spending` },
        { key: "surplusDeficitBillions", label: t`Balance` },
        {
          key: "debtInterestShareOfRevenuePct",
          label: t`Debt interest (% rev.)`,
        },
      ]
    : [
        { key: "perCapitaSpendingCad", label: t`Spending per person` },
        { key: "spendingBillions", label: t`Total spending` },
        { key: "surplusDeficitBillions", label: t`Balance` },
        { key: "propertyTaxPerCapitaCad", label: t`Property tax per person` },
      ];

  const columns: Array<{ key: NumericColumn; label: string }> =
    !isMunicipalScope
      ? [
          { key: "perCapitaSpendingCad", label: t`Per person` },
          { key: "spendingBillions", label: t`Spending` },
          { key: "revenueBillions", label: t`Revenue` },
          { key: "surplusDeficitBillions", label: t`Balance` },
          {
            key: "debtInterestShareOfRevenuePct",
            label: t`Debt interest (% rev.)`,
          },
          { key: "netDebtPerCapitaCad", label: t`Net debt per person` },
        ]
      : [
          { key: "perCapitaSpendingCad", label: t`Per person` },
          { key: "spendingBillions", label: t`Spending` },
          { key: "revenueBillions", label: t`Revenue` },
          { key: "surplusDeficitBillions", label: t`Balance` },
          {
            key: "propertyTaxPerCapitaCad",
            label: t`Property tax per person`,
          },
          { key: "totalEmployees", label: t`Staff` },
        ];

  const formatColumnValue = (
    key: NumericColumn,
    value: number | null,
  ): string => {
    if (value === null || !Number.isFinite(value)) return "—";
    if (
      key === "perCapitaSpendingCad" ||
      key === "netDebtPerCapitaCad" ||
      key === "propertyTaxPerCapitaCad"
    ) {
      return formatCad(value);
    }
    if (key === "spendingBillions" || key === "revenueBillions") {
      return formatMoney(value);
    }
    if (key === "surplusDeficitBillions") return formatBalance(value);
    if (key === "debtInterestShareOfRevenuePct") return formatPct(value);
    return formatCount(Math.round(value), lang);
  };

  const barStats = useMemo(() => {
    const numericValues = activeList
      .map((j) => j[barMetric])
      .filter((v): v is number => typeof v === "number" && Number.isFinite(v));
    const maxAbs = Math.max(...numericValues.map((v) => Math.abs(v)), 1e-9);
    const peerMedian = median(numericValues);
    const hasNegative = numericValues.some((v) => v < 0);
    const isDiverging = barMetric === "surplusDeficitBillions" || hasNegative;
    const medianPosPct =
      !isDiverging && peerMedian !== null && peerMedian > 0
        ? Math.min(100, (peerMedian / maxAbs) * 100)
        : null;
    return { maxAbs, peerMedian, isDiverging, medianPosPct };
  }, [activeList, barMetric]);

  const shareRankStats = useMemo(() => {
    const items = activeList
      .map((j) => {
        const value = j[chartMetric];
        return {
          jurisdiction: j,
          value:
            typeof value === "number" && Number.isFinite(value) ? value : null,
        };
      })
      .sort((a, b) => {
        if (a.value === null && b.value === null) {
          return label(a.jurisdiction.name).localeCompare(
            label(b.jurisdiction.name),
            locale,
          );
        }
        if (a.value === null) return 1;
        if (b.value === null) return -1;
        return b.value - a.value;
      });
    const numericValues = items
      .map((i) => i.value)
      .filter((v): v is number => v !== null);
    return {
      leader: items.find((i) => i.value !== null) ?? null,
      peerMedian: median(numericValues),
    };
  }, [activeList, chartMetric, label, locale]);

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
  const rankCitationBody = shareRankStats.leader
    ? `${activeMetricLabel} (${scopeLabel}): ${label(shareRankStats.leader.jurisdiction.name)} ${formatColumnValue(chartMetric, shareRankStats.leader.value)}${shareRankStats.peerMedian !== null ? ` (${t`Median`} ${formatColumnValue(chartMetric, shareRankStats.peerMedian)})` : ""}.`
    : `${activeMetricLabel} (${scopeLabel}).`;
  const pairCitationBody =
    jurisdictionA && jurisdictionB
      ? formatCompareCitation(jurisdictionA, jurisdictionB, "", lang)
      : "";
  const vsLabel = lang === "fr" ? "c." : "vs";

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

  const SortArrow = sortDir === "desc" ? ArrowDown : ArrowUp;
  const medianLabel = formatColumnValue(barMetric, barStats.peerMedian);

  return (
    <div className="space-y-8">
      {/* Scope tabs & CSV download */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-foreground">
        <div
          className="-mb-px flex flex-wrap gap-x-6 gap-y-1"
          role="tablist"
          aria-label={t`Jurisdiction level`}
        >
          <button
            type="button"
            role="tab"
            aria-selected={scope === "provincial"}
            onClick={() => handleScopeChange("provincial")}
            className={cn(
              "cursor-pointer border-b-2 pt-1 pb-2.5 text-xl transition-colors",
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
              "cursor-pointer border-b-2 pt-1 pb-2.5 text-xl transition-colors",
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
              "cursor-pointer border-b-2 pt-1 pb-2.5 text-xl transition-colors",
              scope === "municipal"
                ? "border-primary text-foreground"
                : "border-transparent text-charcoal-700 hover:text-foreground",
            )}
          >
            <Trans>Cities</Trans> ({municipalities.length})
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3 pb-2">
          <div
            className="inline-flex border border-border"
            role="tablist"
            aria-label={t`Comparison view`}
          >
            <button
              type="button"
              role="tab"
              aria-selected={view === "rank"}
              onClick={() => setView("rank")}
              className={cn(
                "cursor-pointer px-3 py-1 text-sm transition-colors",
                view === "rank"
                  ? "bg-foreground text-linen-50"
                  : "text-charcoal-800 hover:bg-linen-50",
              )}
            >
              <Trans>Rank</Trans>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={view === "head2head"}
              onClick={() => setView("head2head")}
              className={cn(
                "cursor-pointer border-l border-border px-3 py-1 text-sm transition-colors",
                view === "head2head"
                  ? "bg-foreground text-linen-50"
                  : "text-charcoal-800 hover:bg-linen-50",
              )}
            >
              <Trans>Head to head</Trans>
            </button>
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={handleDownloadCsv}
            className="cursor-pointer border-border bg-transparent shadow-none hover:bg-linen-50"
          >
            <Download className="h-4 w-4" />
            <Trans>Download CSV</Trans>
          </Button>
        </div>
      </div>

      {/* Rank view: unified sortable table with inline proportional bars */}
      {view === "rank" && (
        <div>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              {metricTabs.map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  aria-pressed={barMetric === tab.key}
                  onClick={() => selectMetricPill(tab.key)}
                  className={cn(
                    "cursor-pointer border px-3 py-1.5 text-[15px] transition-colors",
                    barMetric === tab.key
                      ? "border-foreground bg-foreground text-linen-50"
                      : "border-border text-charcoal-800 hover:bg-linen-50",
                  )}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {barStats.peerMedian !== null && (
              <span className="font-mono text-sm text-charcoal-700">
                <Trans>Median</Trans>{" "}
                <strong className="font-normal text-foreground">
                  {medianLabel}
                </strong>
              </span>
            )}
          </div>

          <table className="w-full max-md:block">
            <thead className="max-md:sr-only">
              <tr className="border-b border-border text-[14px] text-charcoal-700">
                <th
                  scope="col"
                  aria-sort={
                    sortCol !== "name"
                      ? undefined
                      : sortDir === "desc"
                        ? "descending"
                        : "ascending"
                  }
                  className="p-0 text-left font-normal"
                >
                  <button
                    type="button"
                    onClick={() => handleSort("name")}
                    className={cn(
                      "inline-flex cursor-pointer items-center gap-1 py-3 pr-4 text-left whitespace-nowrap hover:text-foreground",
                      sortCol === "name" && "text-primary hover:text-primary",
                    )}
                  >
                    {scope === "provincial" ? (
                      <Trans>Province</Trans>
                    ) : scope === "territorial" ? (
                      <Trans>Territory</Trans>
                    ) : (
                      <Trans>City</Trans>
                    )}
                    {sortCol === "name" && (
                      <SortArrow className="size-3.5" aria-hidden="true" />
                    )}
                  </button>
                </th>
                <th aria-hidden="true" className="w-full min-w-[140px]" />
                {columns.map(({ key, label: text }) => {
                  const allowWrap =
                    key === "debtInterestShareOfRevenuePct" ||
                    key === "netDebtPerCapitaCad" ||
                    key === "propertyTaxPerCapitaCad";
                  return (
                    <th
                      key={key}
                      scope="col"
                      aria-sort={
                        sortCol !== key
                          ? undefined
                          : sortDir === "desc"
                            ? "descending"
                            : "ascending"
                      }
                      className="p-0 text-right font-normal"
                    >
                      <button
                        type="button"
                        onClick={() => handleSort(key)}
                        className={cn(
                          "inline-flex cursor-pointer items-center justify-end gap-1 py-3 pl-4 text-right leading-tight hover:text-foreground xl:pl-5",
                          !allowWrap && "whitespace-nowrap",
                          barMetric === key &&
                            "text-primary hover:text-primary",
                        )}
                      >
                        {sortCol === key && (
                          <SortArrow
                            className="size-3.5 shrink-0"
                            aria-hidden="true"
                          />
                        )}
                        <span>{text}</span>
                      </button>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody className="max-md:block">
              {sortedRows.map((j) => {
                const rawValue = j[barMetric];
                const barValue =
                  typeof rawValue === "number" && Number.isFinite(rawValue)
                    ? rawValue
                    : null;
                const widthPct =
                  barValue !== null
                    ? (Math.abs(barValue) / barStats.maxAbs) *
                      (barStats.isDiverging ? 50 : 100)
                    : 0;
                const isBalanceBar = barMetric === "surplusDeficitBillions";
                const barColor = !barStats.isDiverging
                  ? "bg-primary"
                  : isBalanceBar
                    ? (barValue ?? 0) < 0
                      ? "bg-primary"
                      : "bg-pine-600"
                    : (barValue ?? 0) < 0
                      ? "bg-pine-600"
                      : "bg-primary";

                return (
                  <tr
                    key={j.id}
                    className="group relative border-b border-border hover:bg-linen-50 max-md:grid max-md:grid-cols-[minmax(0,1fr)_auto] max-md:items-baseline max-md:gap-x-4 max-md:py-3.5"
                  >
                    <th
                      scope="row"
                      className="flex min-w-0 items-baseline gap-x-2.5 gap-y-0.5 text-left font-normal max-md:flex-wrap md:justify-between md:py-3 md:pr-6"
                    >
                      <Link
                        href={localizedPath(j.webPath, lang)}
                        className="display text-[18px] leading-snug group-hover:text-primary after:absolute after:inset-0 md:whitespace-nowrap"
                      >
                        {label(j.name)}
                      </Link>
                      <span className="figures shrink-0 text-[13px] whitespace-nowrap text-charcoal-700">
                        {j.financialYear}
                      </span>
                    </th>

                    <td
                      aria-hidden="true"
                      className="max-md:order-last max-md:col-span-2 max-md:pt-2 md:h-px md:w-full md:min-w-[140px] md:py-0"
                    >
                      <div className="relative flex items-center max-md:h-3 md:h-full">
                        <div className="relative h-2.5 w-full">
                          {barStats.isDiverging && (
                            <span className="absolute inset-y-[-3px] left-1/2 w-px bg-charcoal-700" />
                          )}
                          {barValue !== null ? (
                            barValue !== 0 && (
                              <span
                                className={cn(
                                  "absolute inset-y-0 min-w-[2px] transition-[width] duration-300",
                                  !barStats.isDiverging
                                    ? "left-0"
                                    : barValue < 0
                                      ? "right-1/2"
                                      : "left-1/2",
                                  barColor,
                                )}
                                style={{ width: `${widthPct}%` }}
                              />
                            )
                          ) : (
                            <span className="flex h-full items-center text-xs text-charcoal-700">
                              <Trans>Not reported</Trans>
                            </span>
                          )}
                        </div>
                        {barStats.medianPosPct !== null && (
                          <span
                            className="pointer-events-none absolute -inset-y-1 border-l-[1.5px] border-dashed border-foreground/80 md:inset-y-0"
                            style={{ left: `${barStats.medianPosPct}%` }}
                            title={t`Median ${medianLabel}`}
                          />
                        )}
                      </div>
                    </td>

                    {columns.map(({ key, label: text }) => {
                      const colVal = j[key];
                      const isActive = barMetric === key;
                      return (
                        <td
                          key={key}
                          className={cn(
                            "figures text-right text-[14px] whitespace-nowrap md:pl-4 xl:pl-5",
                            isActive
                              ? "text-foreground"
                              : "text-charcoal-700 max-md:hidden",
                            key === "surplusDeficitBillions" &&
                              (j.surplusDeficitBillions < 0
                                ? "text-primary"
                                : "text-pine-700"),
                          )}
                        >
                          <span className="sr-only md:hidden">{text} </span>
                          {formatColumnValue(key, colVal)}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>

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
      )}

      {/* Head to head view */}
      {view === "head2head" &&
        jurisdictionA &&
        jurisdictionB &&
        activeList.length >= 2 && (
          <div>
            <div className="mb-5 flex flex-wrap items-center gap-2 max-sm:w-full">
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
                {localizedList.map((j) => (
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
                {localizedList.map((j) => (
                  <option key={j.id} value={j.id}>
                    {label(j.name)} ({j.financialYear})
                  </option>
                ))}
              </select>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-border text-xs text-charcoal-700 sm:text-[15px]">
                    <th className="py-2 pr-2 text-left font-normal sm:pr-3">
                      <span className="sr-only">
                        <Trans>Metric</Trans>
                      </span>
                    </th>
                    <th className="display py-2 px-1.5 text-right text-sm leading-snug text-foreground sm:px-3 sm:text-lg">
                      {label(jurisdictionA.name)}
                    </th>
                    <th className="display py-2 px-1.5 text-right text-sm leading-snug text-foreground sm:px-3 sm:text-lg">
                      {label(jurisdictionB.name)}
                    </th>
                    <th className="py-2 pl-1.5 text-right font-normal whitespace-nowrap sm:pl-3">
                      <Trans>Difference</Trans>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60 font-mono tabular-nums">
                  <tr>
                    <td className="py-2.5 pr-2 font-sans text-[13px] leading-snug sm:pr-3 sm:text-base">
                      <Trans>Total spending</Trans>
                    </td>
                    <td className="py-2.5 px-1.5 text-right whitespace-nowrap sm:px-3">
                      {formatMoney(jurisdictionA.spendingBillions)}
                    </td>
                    <td className="py-2.5 px-1.5 text-right whitespace-nowrap sm:px-3">
                      {formatMoney(jurisdictionB.spendingBillions)}
                    </td>
                    <td className="py-2.5 pl-1.5 text-right whitespace-nowrap text-charcoal-700 sm:pl-3">
                      {formatDeltaPct(
                        jurisdictionA.spendingBillions,
                        jurisdictionB.spendingBillions,
                      )}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-2 font-sans text-[13px] leading-snug sm:pr-3 sm:text-base">
                      <Trans>Total revenue</Trans>
                    </td>
                    <td className="py-2.5 px-1.5 text-right whitespace-nowrap sm:px-3">
                      {formatMoney(jurisdictionA.revenueBillions)}
                    </td>
                    <td className="py-2.5 px-1.5 text-right whitespace-nowrap sm:px-3">
                      {formatMoney(jurisdictionB.revenueBillions)}
                    </td>
                    <td className="py-2.5 pl-1.5 text-right whitespace-nowrap text-charcoal-700 sm:pl-3">
                      {formatDeltaPct(
                        jurisdictionA.revenueBillions,
                        jurisdictionB.revenueBillions,
                      )}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-2 font-sans text-[13px] leading-snug sm:pr-3 sm:text-base">
                      <Trans>Balance</Trans>
                    </td>
                    <td
                      className={cn(
                        "py-2.5 px-1.5 text-right whitespace-nowrap sm:px-3",
                        jurisdictionA.surplusDeficitBillions < 0
                          ? "text-primary"
                          : "text-pine-700",
                      )}
                    >
                      {formatBalance(jurisdictionA.surplusDeficitBillions)}
                    </td>
                    <td
                      className={cn(
                        "py-2.5 px-1.5 text-right whitespace-nowrap sm:px-3",
                        jurisdictionB.surplusDeficitBillions < 0
                          ? "text-primary"
                          : "text-pine-700",
                      )}
                    >
                      {formatBalance(jurisdictionB.surplusDeficitBillions)}
                    </td>
                    <td className="py-2.5 pl-1.5 text-right whitespace-nowrap text-charcoal-700 sm:pl-3">
                      {formatBalance(
                        jurisdictionB.surplusDeficitBillions -
                          jurisdictionA.surplusDeficitBillions,
                      )}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-2 font-sans text-[13px] leading-snug sm:pr-3 sm:text-base">
                      <Trans>Spending per person</Trans>
                    </td>
                    <td className="py-2.5 px-1.5 text-right whitespace-nowrap sm:px-3">
                      {formatCad(jurisdictionA.perCapitaSpendingCad)}
                    </td>
                    <td className="py-2.5 px-1.5 text-right whitespace-nowrap sm:px-3">
                      {formatCad(jurisdictionB.perCapitaSpendingCad)}
                    </td>
                    <td className="py-2.5 pl-1.5 text-right whitespace-nowrap text-charcoal-700 sm:pl-3">
                      {jurisdictionA.perCapitaSpendingCad !== null &&
                      jurisdictionB.perCapitaSpendingCad !== null ? (
                        <>
                          <span className="block sm:inline">
                            {formatSignedCad(
                              jurisdictionB.perCapitaSpendingCad -
                                jurisdictionA.perCapitaSpendingCad,
                            )}
                          </span>{" "}
                          <span className="block sm:inline">
                            (
                            {formatDeltaPct(
                              jurisdictionA.perCapitaSpendingCad,
                              jurisdictionB.perCapitaSpendingCad,
                            )}
                            )
                          </span>
                        </>
                      ) : (
                        "—"
                      )}
                    </td>
                  </tr>
                  {!isMunicipalScope ? (
                    <tr>
                      <td className="py-2.5 pr-2 font-sans text-[13px] leading-snug sm:pr-3 sm:text-base">
                        <Trans>Debt interest (% rev.)</Trans>
                      </td>
                      <td className="py-2.5 px-1.5 text-right whitespace-nowrap sm:px-3">
                        {formatPct(jurisdictionA.debtInterestShareOfRevenuePct)}
                      </td>
                      <td className="py-2.5 px-1.5 text-right whitespace-nowrap sm:px-3">
                        {formatPct(jurisdictionB.debtInterestShareOfRevenuePct)}
                      </td>
                      <td className="py-2.5 pl-1.5 text-right whitespace-nowrap text-charcoal-700 sm:pl-3">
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
                      <td className="py-2.5 pr-2 font-sans text-[13px] leading-snug sm:pr-3 sm:text-base">
                        <Trans>Property tax per person</Trans>
                      </td>
                      <td className="py-2.5 px-1.5 text-right whitespace-nowrap sm:px-3">
                        {formatCad(jurisdictionA.propertyTaxPerCapitaCad)}
                      </td>
                      <td className="py-2.5 px-1.5 text-right whitespace-nowrap sm:px-3">
                        {formatCad(jurisdictionB.propertyTaxPerCapitaCad)}
                      </td>
                      <td className="py-2.5 pl-1.5 text-right whitespace-nowrap text-charcoal-700 sm:pl-3">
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
                  <div className="mb-2 flex items-center justify-between">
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
              embedTitle={`${label(jurisdictionA.name)} ${vsLabel} ${label(jurisdictionB.name)} | Canada Spends`}
              embedHeight={390}
              citationBody={pairCitationBody}
            />
          </div>
        )}

      <p className="max-w-[80ch] text-[15px] leading-6 text-charcoal-700">
        {scope === "provincial" ? (
          <Trans>
            Population comes from each report, or Statistics Canada 2024
            estimates where a report has none.
          </Trans>
        ) : scope === "territorial" ? (
          <Trans>
            Federal formula transfers fund 73% to 85% of territorial revenue,
            and Arctic delivery lifts per-person spending.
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
