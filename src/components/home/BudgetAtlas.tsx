"use client";

import { useMemo, useState } from "react";
import { Trans, useLingui } from "@lingui/react/macro";
import { ArrowDown, ArrowUp } from "lucide-react";
import Link from "next/link";
import type { BudgetPeerGroup } from "@/lib/budgets/schema";
import { formatBudgetAmount, formatPerPerson, formatShare } from "@/lib/format";
import { useDataLabels } from "@/lib/dataLabels";
import type { BudgetView } from "@/lib/home/budgetView";
import { cn, localizedPath } from "@/lib/utils";

type Metric =
  | "spendingBillions"
  | "perPersonCad"
  | "balanceBillions"
  | "debtInterestPct";

export type AtlasBudget = Pick<
  BudgetView,
  "id" | "peerGroup" | "name" | "year" | "financialYear" | "href" | Metric
>;

export function BudgetAtlas({
  budgets,
  federalYears,
  lang,
}: {
  budgets: AtlasBudget[];
  federalYears: AtlasBudget[];
  lang: string;
}) {
  const { t } = useLingui();
  const label = useDataLabels();
  const [group, setGroup] = useState<BudgetPeerGroup>("provincial");
  const [metric, setMetric] = useState<Metric>("spendingBillions");
  const [descending, setDescending] = useState(true);

  const byGroup = useMemo<Record<BudgetPeerGroup, AtlasBudget[]>>(
    () => ({
      provincial: budgets.filter((b) => b.peerGroup === "provincial"),
      territorial: budgets.filter((b) => b.peerGroup === "territorial"),
      municipal: budgets.filter((b) => b.peerGroup === "municipal"),
      federal: federalYears,
    }),
    [budgets, federalYears],
  );

  const tabs: Array<{ key: BudgetPeerGroup; label: string; count: string }> = [
    {
      key: "provincial",
      label: t`Provinces`,
      count: String(byGroup.provincial.length),
    },
    {
      key: "territorial",
      label: t`Territories`,
      count: String(byGroup.territorial.length),
    },
    {
      key: "municipal",
      label: t`Cities`,
      count: String(byGroup.municipal.length),
    },
    {
      key: "federal",
      label: t`Federal`,
      count: t`${byGroup.federal.length} yrs`,
    },
  ];

  const metrics: Array<{ key: Metric; label: string }> = [
    { key: "spendingBillions", label: t`Spending` },
    { key: "perPersonCad", label: t`Per person` },
    { key: "balanceBillions", label: t`Balance` },
    { key: "debtInterestPct", label: t`Debt interest` },
  ];

  const activeItems = byGroup[group];
  const rows = useMemo(
    () =>
      [...activeItems].sort((a, b) => {
        const av = a[metric];
        const bv = b[metric];
        if (av === null) return bv === null ? 0 : 1;
        if (bv === null) return -1;
        return descending ? bv - av : av - bv;
      }),
    [activeItems, metric, descending],
  );
  const scale = Math.max(...rows.map((b) => Math.abs(b[metric] ?? 0)), 1e-9);

  const latestFederal = byGroup.federal[0];
  const headlineAmount =
    group === "federal"
      ? (latestFederal?.spendingBillions ?? 0)
      : activeItems.reduce((sum, b) => sum + b.spendingBillions, 0);

  const sortBy = (key: Metric) => {
    setDescending(key === metric ? !descending : true);
    setMetric(key);
  };

  const formatMetric = (key: Metric, value: number | null): string => {
    if (value === null) return "—";
    if (key === "perPersonCad") return formatPerPerson(value, lang);
    if (key === "debtInterestPct") return formatShare(value, lang);
    return formatBudgetAmount(value, lang, {
      signed: key === "balanceBillions",
    });
  };

  const SortArrow = descending ? ArrowDown : ArrowUp;

  return (
    <div>
      <div className="flex flex-col gap-x-12 gap-y-4 pb-8 md:flex-row md:items-end md:justify-between">
        <h2 className="font-medium">
          <span className="block text-[clamp(3rem,13vw,5rem)] leading-none tracking-[-0.03em]">
            {formatBudgetAmount(headlineAmount, lang)}
          </span>
          <span className="mt-2 block font-sans text-xl font-normal sm:text-2xl">
            {group === "provincial" && (
              <Trans>Spent across {activeItems.length} provinces</Trans>
            )}
            {group === "territorial" && (
              <Trans>Spent across {activeItems.length} territories</Trans>
            )}
            {group === "municipal" && (
              <Trans>Spent across {activeItems.length} cities</Trans>
            )}
            {group === "federal" && latestFederal && (
              <Trans>
                {label(latestFederal.name)}, {latestFederal.financialYear}
              </Trans>
            )}
          </span>
        </h2>
        <p className="max-w-[56ch] text-[15px] leading-6 text-charcoal-700">
          {group === "provincial" && (
            <Trans>Debt interest is a share of revenue.</Trans>
          )}
          {group === "territorial" && (
            <Trans>
              Federal formula transfers fund 73% to 85% of territorial revenue.
              Debt interest is a share of revenue.
            </Trans>
          )}
          {group === "municipal" && (
            <Trans>
              Vancouver, Edmonton and Halifax include taxes collected for other
              authorities. Mississauga and Brampton exclude Region of Peel
              services. Debt interest is a share of revenue.
            </Trans>
          )}
          {group === "federal" && (
            <Trans>
              Federal figures exclude net actuarial losses. Debt interest is a
              share of revenue.
            </Trans>
          )}
        </p>
      </div>

      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3 border-b border-foreground">
        <div
          role="group"
          aria-label={t`Level of government`}
          className="-mb-px flex flex-wrap gap-x-6 gap-y-1"
        >
          {tabs.map(({ key, label: text, count }) => (
            <button
              key={key}
              type="button"
              aria-pressed={group === key}
              onClick={() => setGroup(key)}
              className={cn(
                "cursor-pointer border-b-2 pt-2 pb-2.5 text-[17px]",
                group === key
                  ? "border-primary text-foreground"
                  : "border-transparent text-charcoal-700 hover:text-foreground",
              )}
            >
              {text}{" "}
              <span className="figures text-[13px] text-charcoal-700">
                {count}
              </span>
            </button>
          ))}
        </div>
        <label className="flex items-center gap-2 pb-2 text-[15px] md:hidden">
          <Trans>Sort by</Trans>
          <select
            value={metric}
            onChange={(e) => {
              setMetric(e.target.value as Metric);
              setDescending(true);
            }}
            className="border-0 border-b border-border bg-transparent py-1 pr-8 pl-0 text-[15px] focus:ring-0"
          >
            {metrics.map(({ key, label: text }) => (
              <option key={key} value={key}>
                {text}
              </option>
            ))}
          </select>
        </label>
      </div>

      <table className="w-full max-md:block">
        <thead className="max-md:sr-only">
          <tr className="border-b border-border text-[15px] text-charcoal-700">
            <th scope="col" className="text-left font-normal">
              <span className="sr-only">
                <Trans>Government</Trans>
              </span>
            </th>
            <th aria-hidden="true" />
            {metrics.map(({ key, label: text }) => (
              <th
                key={key}
                scope="col"
                aria-sort={
                  metric !== key
                    ? undefined
                    : descending
                      ? "descending"
                      : "ascending"
                }
                className="p-0 text-right font-normal"
              >
                <button
                  type="button"
                  onClick={() => sortBy(key)}
                  className={cn(
                    "inline-flex cursor-pointer items-center gap-1 py-3 pl-7 text-right whitespace-nowrap hover:text-foreground",
                    metric === key && "text-primary hover:text-primary",
                  )}
                >
                  {metric === key && (
                    <SortArrow className="size-3.5" aria-hidden="true" />
                  )}
                  {text}
                </button>
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="max-md:block">
          {rows.map((b) => {
            const value = b[metric];
            const width = `${(Math.abs(value ?? 0) / scale) * (metric === "balanceBillions" ? 50 : 100)}%`;
            const isFederalRow = group === "federal";
            return (
              <tr
                key={b.id}
                className="group relative border-b border-border hover:bg-linen-50 max-md:grid max-md:grid-cols-[minmax(0,1fr)_auto] max-md:items-baseline max-md:gap-x-4 max-md:py-3.5"
              >
                <th
                  scope="row"
                  className="flex items-baseline gap-3 text-left font-normal md:justify-between md:py-3 md:pr-8"
                >
                  <Link
                    href={localizedPath(b.href, lang)}
                    className="display text-[19px] whitespace-nowrap group-hover:text-primary after:absolute after:inset-0"
                  >
                    {isFederalRow ? b.financialYear : label(b.name)}
                  </Link>
                  <span className="figures text-[13px] whitespace-nowrap text-charcoal-700">
                    {isFederalRow ? label(b.name) : b.financialYear}
                  </span>
                </th>
                <td
                  aria-hidden="true"
                  className="max-md:order-last max-md:col-span-2 max-md:pt-2 md:w-full"
                >
                  <div className="relative h-2.5">
                    {metric === "balanceBillions" && (
                      <span className="absolute inset-y-[-3px] left-1/2 w-px bg-charcoal-700" />
                    )}
                    {value !== null && (
                      <span
                        className={cn(
                          "absolute inset-y-0 min-w-px",
                          metric !== "balanceBillions"
                            ? "left-0 bg-primary"
                            : value < 0
                              ? "right-1/2 bg-primary"
                              : "left-1/2 bg-pine-600",
                        )}
                        style={{ width }}
                      />
                    )}
                  </div>
                </td>
                {metrics.map(({ key, label: text }) => (
                  <td
                    key={key}
                    className={cn(
                      "figures text-right text-[15px] whitespace-nowrap md:pl-7",
                      metric === key
                        ? "text-foreground"
                        : "text-charcoal-700 max-md:hidden",
                    )}
                  >
                    <span className="sr-only md:hidden">{text} </span>
                    {key === "balanceBillions" ? (
                      <span
                        className={cn(
                          "-mr-2 inline-block px-2 py-0.5",
                          (b[key] ?? 0) < 0
                            ? "bg-auburn-100 text-auburn-900"
                            : "bg-pine-100 text-pine-800",
                        )}
                      >
                        {formatMetric(key, b[key])}
                      </span>
                    ) : (
                      formatMetric(key, b[key])
                    )}
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
