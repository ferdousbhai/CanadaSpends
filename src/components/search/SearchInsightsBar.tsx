"use client";

import { useCallback, useMemo } from "react";
import { useInstantSearch } from "react-instantsearch";
import { Trans, useLingui } from "@lingui/react/macro";
import { X } from "lucide-react";
import { formatCount } from "@/lib/format";
import { decodeHtmlEntities } from "@/lib/htmlEntities";
import { cn } from "@/lib/utils";
import {
  computeSearchInsights,
  formatCompactCurrency,
  formatSignedCurrency,
  toggleRefinementInUiState,
  type FacetPill,
  type InsightFacetAttribute,
  type SearchResultsLike,
} from "./insights";

interface FacetPillGroupProps {
  label: string;
  pills: ReadonlyArray<FacetPill>;
  lang: string;
  onToggle: (attribute: InsightFacetAttribute, value: string) => void;
}

function FacetPillGroup({ label, pills, lang, onToggle }: FacetPillGroupProps) {
  if (pills.length === 0) {
    return null;
  }

  return (
    <div className="flex flex-col gap-1.5 sm:flex-row sm:items-start sm:gap-3">
      <span className="pt-1 text-sm text-charcoal-700 sm:w-28 sm:shrink-0">
        {label}
      </span>
      <div className="flex flex-wrap gap-1.5">
        {pills.map((pill) => {
          const displayValue = decodeHtmlEntities(pill.value);
          const countFormatted = formatCount(pill.count, lang);
          return (
            <button
              key={`${pill.attribute}-${pill.value}`}
              type="button"
              aria-pressed={pill.isRefined}
              title={`${displayValue} (${countFormatted})`}
              onClick={() => onToggle(pill.attribute, pill.value)}
              className={cn(
                "inline-flex max-w-full cursor-pointer items-center gap-1.5 border px-2.5 py-1 text-[13px] transition-colors",
                pill.isRefined
                  ? "border-auburn-800 bg-auburn-800 text-linen-50 hover:bg-auburn-900"
                  : "border-border text-charcoal-900 hover:border-foreground",
              )}
            >
              <span className="max-w-[220px] truncate">{displayValue}</span>
              <span
                className={cn(
                  "shrink-0 font-mono text-xs tabular-nums",
                  pill.isRefined ? "text-linen-100/90" : "text-charcoal-600",
                )}
              >
                {countFormatted}
              </span>
              {pill.isRefined && (
                <X className="h-3 w-3 shrink-0 opacity-90" aria-hidden="true" />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function SearchInsightsBar() {
  const { t, i18n } = useLingui();
  const lang = i18n.locale;
  const { results, indexUiState, setIndexUiState, status } = useInstantSearch();

  const summary = useMemo(
    () =>
      computeSearchInsights(
        results as SearchResultsLike | undefined,
        indexUiState.refinementList,
      ),
    [results, indexUiState.refinementList],
  );

  const handleTogglePill = useCallback(
    (attribute: InsightFacetAttribute, value: string) => {
      setIndexUiState((prevUiState) =>
        toggleRefinementInUiState(prevUiState, attribute, value),
      );
    },
    [setIndexUiState],
  );

  const hasAnyPills =
    summary.topDepartments.length > 0 ||
    summary.topRecipients.length > 0 ||
    summary.fiscalYears.length > 0;

  if (summary.matchingRecords === 0 && !hasAnyPills) {
    return null;
  }

  const isUpdating = status === "loading" || status === "stalled";

  return (
    <section
      aria-label={t`Search summary`}
      className={cn("mb-6 transition-opacity", isUpdating && "opacity-70")}
    >
      <div className="flex flex-wrap items-baseline gap-x-8 gap-y-3 border-b border-border pb-4">
        {summary.visibleCount > 0 && (
          <div>
            <div className="text-sm text-charcoal-700">
              {summary.isPartialPage ? (
                <Trans>On this page</Trans>
              ) : (
                <Trans>Total</Trans>
              )}
            </div>
            <div className="flex flex-wrap items-baseline gap-2">
              <span
                className="figures text-3xl"
                title={formatSignedCurrency(summary.visibleSpendTotal, lang)}
              >
                {formatCompactCurrency(summary.visibleSpendTotal, lang)}
              </span>
              {summary.isPartialPage && (
                <span className="font-mono text-xs text-charcoal-700 tabular-nums">
                  <Trans>
                    {formatCount(summary.visibleCount, lang)} of{" "}
                    {formatCount(summary.matchingRecords, lang)} shown
                  </Trans>
                </span>
              )}
            </div>
          </div>
        )}
      </div>

      {hasAnyPills && (
        <div className="mt-3 flex flex-col gap-2.5">
          <FacetPillGroup
            label={t`Departments`}
            pills={summary.topDepartments}
            lang={lang}
            onToggle={handleTogglePill}
          />
          <FacetPillGroup
            label={t`Recipients`}
            pills={summary.topRecipients}
            lang={lang}
            onToggle={handleTogglePill}
          />
          <FacetPillGroup
            label={t`Fiscal years`}
            pills={summary.fiscalYears}
            lang={lang}
            onToggle={handleTogglePill}
          />
        </div>
      )}
    </section>
  );
}
