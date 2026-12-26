"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useLingui } from "@lingui/react/macro";
import NoSSR from "@/components/NoSSR";
import { JurisdictionSankey } from "@/components/Sankey/JurisdictionSankey";
import type { SankeyData, SankeyNode } from "@/components/Sankey/SankeyChartD3";
import { getRawJurisdictionSankey } from "@/lib/budgets/loader";
import type { BudgetSankeyNode } from "@/lib/budgets/schema";
import { useDataLabels } from "@/lib/dataLabels";
import { cn, localizedPath } from "@/lib/utils";

type FederalYear = "2026" | "2025" | "2024";

const FEDERAL_YEARS: ReadonlyArray<{ year: FederalYear; label: string }> = [
  { year: "2026", label: "2025-26" },
  { year: "2025", label: "2024-25" },
  { year: "2024", label: "2023-24" },
];

const SOURCE_URLS: Record<FederalYear, string> = {
  "2026":
    "https://www.canada.ca/en/public-services-procurement/services/payments-accounting/public-accounts/2026.html",
  "2025":
    "https://www.tpsgc-pwgsc.gc.ca/recgen/cpc-pac/2026/vol1/s2/efc-cfs-eng.html",
  "2024":
    "https://www.canada.ca/en/public-services-procurement/services/payments-accounting/public-accounts/2024.html",
};

function toLocalizedSankeyNode(
  node: BudgetSankeyNode,
  label: (text: string) => string,
  pathPrefix: string,
): SankeyNode {
  const rawName = (node.displayName || node.name || node.id || "").trim();
  const displayName = label(rawName);
  const id = node.id || pathPrefix;
  const children = node.children?.map((child, i) =>
    toLocalizedSankeyNode(child, label, `${id}-${i}`),
  );
  return {
    id,
    name: rawName,
    displayName,
    amount: node.amount ?? 0,
    ...(children && children.length > 0 ? { children } : {}),
  };
}

export default function SankeyFull() {
  const { t, i18n } = useLingui();
  const label = useDataLabels();
  const isFr = i18n.locale === "fr";
  const [selectedYear, setSelectedYear] = useState<FederalYear>("2026");

  useEffect(() => {
    const param = new URLSearchParams(window.location.search).get("year");
    if (param === "2026" || param === "2025" || param === "2024") {
      setSelectedYear(param);
    }
  }, []);

  const handleSelectYear = (year: FederalYear) => {
    setSelectedYear(year);
    const params = new URLSearchParams(window.location.search);
    if (year === "2026") {
      params.delete("year");
    } else {
      params.set("year", year);
    }
    const qs = params.toString();
    const nextUrl = qs
      ? `${window.location.pathname}?${qs}`
      : window.location.pathname;
    window.history.replaceState(null, "", nextUrl);
  };

  const sankeyData = useMemo<SankeyData | null>(() => {
    const raw = getRawJurisdictionSankey("federal", "canada", selectedYear);
    if (!raw) return null;
    return {
      total: raw.total,
      spending: raw.spending,
      revenue: raw.revenue,
      spending_data: toLocalizedSankeyNode(
        { ...raw.spending_data, name: t`Spending` },
        label,
        "spending",
      ),
      revenue_data: toLocalizedSankeyNode(
        { ...raw.revenue_data, name: t`Revenue` },
        label,
        "revenue",
      ),
    };
  }, [label, selectedYear, t]);

  const backHref =
    selectedYear === "2026"
      ? localizedPath("/federal/spending", i18n.locale)
      : `${localizedPath("/federal/spending", i18n.locale)}?year=${selectedYear}`;

  return (
    <div className="min-h-screen w-full bg-[var(--color-background-sankey)] text-linen-100">
      <div className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-3 border-b border-linen-100/15 bg-[var(--color-background-sankey)] px-4 py-2.5">
        <Link
          href={backHref}
          className="text-sm font-medium text-linen-100/85 hover:text-white underline underline-offset-2"
        >
          {isFr ? "← Retour aux dépenses fédérales" : "← Federal Spending"}
        </Link>
        <div
          role="group"
          aria-label={t`Fiscal year`}
          className="inline-flex items-center gap-1 rounded border border-linen-100/20 p-0.5 text-xs"
        >
          {FEDERAL_YEARS.map((item) => (
            <button
              key={item.year}
              type="button"
              aria-pressed={selectedYear === item.year}
              onClick={() => handleSelectYear(item.year)}
              className={cn(
                "cursor-pointer rounded px-2 py-1 font-medium transition-colors",
                selectedYear === item.year
                  ? "bg-primary text-primary-foreground"
                  : "text-linen-100/75 hover:text-white",
              )}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>
      <div className="w-full overflow-x-auto">
        <div className="sankey-chart-container relative min-w-[1280px]">
          <NoSSR>
            {sankeyData && (
              <JurisdictionSankey data={sankeyData} showDepartmentLinks />
            )}
          </NoSSR>
          <div className="px-6 py-2.5 border-t border-linen-100/10">
            <a
              className="text-xs underline text-linen-100/75 hover:text-white"
              href={SOURCE_URLS[selectedYear]}
              target="_blank"
              rel="noopener noreferrer"
            >
              Source
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
