"use client";

import { useMemo } from "react";
import { useInstantSearch } from "react-instantsearch";
import { Trans, useLingui } from "@lingui/react/macro";
import { formatCount } from "@/lib/format";
import { cn } from "@/lib/utils";
import {
  computeSearchInsights,
  formatCompactCurrency,
  formatSignedCurrency,
  type SearchResultsLike,
} from "./insights";

export function SearchInsightsBar() {
  const { t, i18n } = useLingui();
  const lang = i18n.locale;
  const { results, indexUiState, status } = useInstantSearch();

  const summary = useMemo(
    () =>
      computeSearchInsights(
        results as SearchResultsLike | undefined,
        indexUiState.refinementList,
      ),
    [results, indexUiState.refinementList],
  );

  if (summary.visibleCount === 0) {
    return null;
  }

  const isUpdating = status === "loading" || status === "stalled";

  return (
    <section
      aria-label={t`Search summary`}
      className={cn("mb-6 transition-opacity", isUpdating && "opacity-70")}
    >
      <div className="flex flex-wrap items-baseline gap-x-8 gap-y-3 border-b border-border pb-4">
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
      </div>
    </section>
  );
}
