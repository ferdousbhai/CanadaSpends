import type { Metadata } from "next";
import { Trans, useLingui } from "@lingui/react/macro";
import { ArrowUpRight } from "lucide-react";
import { initLingui } from "@/initLingui";
import { loadAllJurisdictions } from "@/lib/budgets/loader";
import { translateDataLabel } from "@/lib/dataLabels";
import { formatBudgetAmount, formatPerPerson, formatShare } from "@/lib/format";
import {
  comparePagePath,
  filterByCompareScope,
  parseCompareUrlState,
  type CompareMetricKey,
} from "@/lib/share";
import { cn, localizedPath } from "@/lib/utils";

export const metadata: Metadata = {
  robots: { index: false, follow: true },
};

function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1
    ? sorted[mid]
    : (sorted[mid - 1] + sorted[mid]) / 2;
}

function formatMetric(
  key: CompareMetricKey,
  value: number | null,
  lang: string,
): string {
  if (value === null || !Number.isFinite(value)) return "—";
  if (key === "perCapitaSpendingCad" || key === "propertyTaxPerCapitaCad") {
    return formatPerPerson(value, lang);
  }
  if (key === "spendingBillions") return formatBudgetAmount(value, lang);
  if (key === "surplusDeficitBillions") {
    return formatBudgetAmount(value, lang, { signed: true });
  }
  return formatShare(value, lang);
}

export default async function EmbedComparePage({
  params,
  searchParams,
}: {
  params: Promise<{ lang: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { lang } = await params;
  const sp = await searchParams;
  initLingui(lang);
  // eslint-disable-next-line react-hooks/rules-of-hooks
  const { t } = useLingui();

  const state = parseCompareUrlState(sp);
  const latest = loadAllJurisdictions({ latestOnly: true });
  const list = filterByCompareScope(latest, state.scope);
  const fullCompareUrl = comparePagePath(state, lang);

  const matchA = state.a ? list.find((j) => j.id === state.a) : undefined;
  const matchB = state.b ? list.find((j) => j.id === state.b) : undefined;
  const useHeadToHead =
    (state.view === "head2head" ||
      (Boolean(matchA) && Boolean(matchB) && state.view !== "rank")) &&
    list.length >= 2;

  if (useHeadToHead) {
    const a = matchA ?? list[0];
    const b = matchB ?? list[1];
    const nameA = translateDataLabel(a.name, lang);
    const nameB = translateDataLabel(b.name, lang);
    const diffPct = (x: number | null, y: number | null) =>
      x !== null && y !== null && x !== 0
        ? formatShare(((y - x) / Math.abs(x)) * 100, lang, { signed: true })
        : "—";

    const rows = [
      {
        label: t`Spending per person`,
        a:
          a.perCapitaSpendingCad !== null
            ? formatPerPerson(a.perCapitaSpendingCad, lang)
            : "—",
        b:
          b.perCapitaSpendingCad !== null
            ? formatPerPerson(b.perCapitaSpendingCad, lang)
            : "—",
        diff: diffPct(a.perCapitaSpendingCad, b.perCapitaSpendingCad),
      },
      {
        label: t`Total spending`,
        a: formatBudgetAmount(a.spendingBillions, lang),
        b: formatBudgetAmount(b.spendingBillions, lang),
        diff: diffPct(a.spendingBillions, b.spendingBillions),
      },
      {
        label: t`Balance`,
        a: formatBudgetAmount(a.surplusDeficitBillions, lang, { signed: true }),
        b: formatBudgetAmount(b.surplusDeficitBillions, lang, { signed: true }),
        diff: formatBudgetAmount(
          b.surplusDeficitBillions - a.surplusDeficitBillions,
          lang,
          { signed: true },
        ),
      },
      state.scope !== "municipal"
        ? {
            label: t`Debt interest`,
            a:
              a.debtInterestShareOfRevenuePct !== null
                ? formatShare(a.debtInterestShareOfRevenuePct, lang)
                : "—",
            b:
              b.debtInterestShareOfRevenuePct !== null
                ? formatShare(b.debtInterestShareOfRevenuePct, lang)
                : "—",
            diff:
              a.debtInterestShareOfRevenuePct !== null &&
              b.debtInterestShareOfRevenuePct !== null
                ? formatShare(
                    b.debtInterestShareOfRevenuePct -
                      a.debtInterestShareOfRevenuePct,
                    lang,
                    { signed: true },
                  )
                : "—",
          }
        : {
            label: t`Property tax per person`,
            a:
              a.propertyTaxPerCapitaCad !== null
                ? formatPerPerson(a.propertyTaxPerCapitaCad, lang)
                : "—",
            b:
              b.propertyTaxPerCapitaCad !== null
                ? formatPerPerson(b.propertyTaxPerCapitaCad, lang)
                : "—",
            diff: diffPct(a.propertyTaxPerCapitaCad, b.propertyTaxPerCapitaCad),
          },
    ];

    return (
      <div className="min-h-screen bg-background px-5 py-5 text-foreground sm:px-7">
        <div className="mx-auto max-w-4xl">
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-b-2 border-foreground pb-3">
            <h1 className="display text-2xl sm:text-3xl">
              {nameA} <Trans>vs</Trans> {nameB}
            </h1>
            <span className="font-mono text-xs text-charcoal-700">
              {a.financialYear === b.financialYear
                ? a.financialYear
                : `${a.financialYear} / ${b.financialYear}`}
            </span>
          </div>

          <table className="mt-4 w-full border-collapse text-sm">
            <thead>
              <tr className="border-b border-border text-charcoal-700">
                <th className="py-2 text-left font-normal" />
                <th className="display py-2 px-3 text-right text-base text-foreground">
                  {nameA}
                </th>
                <th className="display py-2 px-3 text-right text-base text-foreground">
                  {nameB}
                </th>
                <th className="py-2 pl-3 text-right font-normal">
                  <Trans>Difference</Trans>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/70 font-mono tabular-nums">
              {rows.map((row) => (
                <tr key={row.label}>
                  <td className="py-3 pr-3 font-sans text-base">{row.label}</td>
                  <td className="py-3 px-3 text-right">{row.a}</td>
                  <td className="py-3 px-3 text-right">{row.b}</td>
                  <td className="py-3 pl-3 text-right text-primary">
                    {row.diff}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t border-border pt-3 text-xs text-charcoal-700">
            <div className="flex flex-wrap gap-3">
              {a.sourceUrl && (
                <a
                  href={a.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 underline decoration-border underline-offset-4 hover:text-primary"
                >
                  {nameA} <Trans>Source</Trans>
                  <ArrowUpRight className="size-3" aria-hidden="true" />
                </a>
              )}
              {b.sourceUrl && (
                <a
                  href={b.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 underline decoration-border underline-offset-4 hover:text-primary"
                >
                  {nameB} <Trans>Source</Trans>
                  <ArrowUpRight className="size-3" aria-hidden="true" />
                </a>
              )}
            </div>
            <a
              href={fullCompareUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-mono text-foreground hover:text-primary hover:underline"
            >
              <Trans>Canada Spends</Trans>
              <ArrowUpRight className="size-3.5" aria-hidden="true" />
            </a>
          </div>
        </div>
      </div>
    );
  }

  const metricTitles: Record<CompareMetricKey, string> = {
    perCapitaSpendingCad: t`Spending per person`,
    spendingBillions: t`Total spending`,
    surplusDeficitBillions: t`Balance`,
    debtInterestShareOfRevenuePct: t`Debt interest, % of revenue`,
    propertyTaxPerCapitaCad: t`Property tax per person`,
  };

  const items = list
    .map((j) => {
      const value = j[state.metric];
      return {
        j,
        value:
          typeof value === "number" && Number.isFinite(value) ? value : null,
      };
    })
    .sort((a, b) => {
      if (a.value === null && b.value === null) {
        return a.j.name.localeCompare(b.j.name);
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
  const isDiverging = state.metric === "surplusDeficitBillions";
  const medianPosPct =
    !isDiverging && peerMedian !== null && peerMedian > 0
      ? Math.min(100, (peerMedian / maxAbs) * 100)
      : null;

  return (
    <div className="min-h-screen bg-background px-5 py-5 text-foreground sm:px-7">
      <div className="mx-auto max-w-4xl">
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b-2 border-foreground pb-3">
          <h1 className="display text-2xl sm:text-3xl">
            {metricTitles[state.metric]}
          </h1>
          {peerMedian !== null && (
            <span className="font-mono text-xs text-charcoal-700">
              <Trans>Median</Trans>{" "}
              <strong className="font-normal text-foreground">
                {formatMetric(state.metric, peerMedian, lang)}
              </strong>
            </span>
          )}
        </div>

        <div className="mt-3">
          {items.map(({ j, value }) => {
            const pctWidth =
              value !== null
                ? Math.max(2, (Math.abs(value) / maxAbs) * 100)
                : 0;
            const barColor =
              isDiverging && value !== null && value > 0
                ? "bg-pine-600"
                : "bg-primary";
            return (
              <div
                key={j.id}
                className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1.5 py-2.5 sm:grid-cols-[210px_1fr_96px]"
              >
                <div className="flex items-baseline gap-2">
                  <a
                    href={localizedPath(j.webPath, lang)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="display text-base hover:text-primary hover:underline"
                  >
                    {translateDataLabel(j.name, lang)}
                  </a>
                  <span className="font-mono text-xs text-charcoal-700">
                    {j.financialYear}
                  </span>
                </div>
                <div className="relative h-3 max-sm:order-last max-sm:col-span-2">
                  {value !== null ? (
                    <div
                      className={cn("h-full", barColor)}
                      style={{ width: `${pctWidth}%` }}
                    />
                  ) : (
                    <span className="text-xs text-charcoal-700">
                      <Trans>Not reported</Trans>
                    </span>
                  )}
                  {medianPosPct !== null && (
                    <div
                      className="pointer-events-none absolute -inset-y-1 border-l-[1.5px] border-dashed border-foreground sm:-inset-y-2.5"
                      style={{ left: `${medianPosPct}%` }}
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
                  {formatMetric(state.metric, value, lang)}
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-4 border-t border-border pt-3 text-xs text-charcoal-700">
          <span>
            <Trans>{items.length} audited Public Accounts</Trans>
          </span>
          <a
            href={fullCompareUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-mono text-foreground hover:text-primary hover:underline"
          >
            <Trans>Canada Spends</Trans>
            <ArrowUpRight className="size-3.5" aria-hidden="true" />
          </a>
        </div>
      </div>
    </div>
  );
}
