"use client";

import { useId, useState } from "react";
import { Trans, useLingui } from "@lingui/react/macro";
import { ArrowDown, ArrowRight, ChevronDown } from "lucide-react";
import Link from "next/link";
import {
  formatBudgetAmount,
  formatCount,
  formatPerPerson,
  formatShare,
} from "@/lib/format";
import { useDataLabels } from "@/lib/dataLabels";
import type { BudgetView, Flow } from "@/lib/home/budgetView";
import { cn, localizedPath } from "@/lib/utils";
import { RiverBank, layoutBank } from "./River";

const EXAMPLE_QUERIES: Record<string, readonly string[]> = {
  en: ["McKinsey", "GC Strategies", "Consultants", "Indigenous", "Defence"],
  fr: ["McKinsey", "GC Strategies", "Consultation", "Autochtones", "Défense"],
};

const TERRITORY_NAMES = new Set(["Yukon", "Northwest Territories", "Nunavut"]);

const WIDE = { stack: 250, minSlot: 34, height: 424 };
const NARROW = { stack: 260, minSlot: 62, height: 0 };

interface SpendingInstrumentProps {
  budgets: BudgetView[];
  /** Live size of the contracts and grants index, or null when unreachable. */
  recordCount: number | null;
  lang: string;
}

export function SpendingInstrument({
  budgets,
  recordCount,
  lang,
}: SpendingInstrumentProps) {
  const { t } = useLingui();
  const label = useDataLabels();
  const riverId = useId();
  const [budgetId, setBudgetId] = useState(budgets[0].id);
  const [activeId, setActiveId] = useState<string | null>(null);

  const budget = budgets.find((b) => b.id === budgetId) ?? budgets[0];
  const active =
    [...budget.inflows, ...budget.outflows].find((f) => f.id === activeId) ??
    null;

  const combined = budgets.reduce((sum, b) => sum + b.spendingBillions, 0);
  const href = (path: string) => localizedPath(path, lang);
  const money = (billions: number) => formatBudgetAmount(billions, lang);
  const perPerson = (cad: number | null) =>
    cad === null ? null : formatPerPerson(cad, lang);

  const selectBudget = (id: string) => {
    setBudgetId(id);
    setActiveId(null);
  };

  const flowName = (flow: Flow): string => {
    if (flow.kind === "deficit") return t`Deficit`;
    if (flow.kind === "surplus") return t`Surplus`;
    if (flow.foldedCount) return t`${flow.foldedCount} others, net`;
    return label(flow.name);
  };

  const budgetCaption = (b: BudgetView): string => {
    const name = label(b.name);
    const year = b.financialYear;
    return t`${name} spending, ${year}`;
  };

  const ofRevenue = active?.kind === "revenue" || active?.kind === "surplus";
  const stats: Array<{ label: string; value: string | null }> = active
    ? [
        {
          label: ofRevenue ? t`Share of revenue` : t`Share of spending`,
          value: formatShare(active.sharePct, lang),
        },
        { label: t`Per person`, value: perPerson(active.perPersonCad) },
      ]
    : [
        { label: t`Revenue`, value: money(budget.revenueBillions) },
        {
          label: t`Balance`,
          value: formatBudgetAmount(budget.balanceBillions, lang, {
            signed: true,
          }),
        },
        { label: t`Per person`, value: perPerson(budget.perPersonCad) },
      ];

  // Both banks share one height so they meet exactly.
  const wideHeight = Math.max(
    layoutBank(budget.inflows, WIDE).height,
    layoutBank(budget.outflows, WIDE).height,
  );
  const wide = { ...WIDE, height: wideHeight };
  const inflow = layoutBank(budget.inflows, wide);
  const outflow = layoutBank(budget.outflows, wide);
  const narrow = layoutBank(budget.outflows, NARROW);

  const flowLink = (flow: Flow) => ({
    href: href(flow.href),
    onPointerEnter: () => setActiveId(flow.id),
    onPointerLeave: () => setActiveId(null),
    onFocus: () => setActiveId(flow.id),
    onBlur: () => setActiveId(null),
  });
  const amountColumn = cn(
    "figures shrink-0 translate-y-0.5 text-[15px] text-white",
    lang === "fr" ? "w-[5.25rem]" : "w-[4.75rem]",
  );
  const dim = (flow: Flow) =>
    active && active.id !== flow.id ? "opacity-35" : "opacity-100";

  const records = recordCount === null ? null : formatCount(recordCount, lang);

  const federal = budgets.filter((b) => b.level === "federal");
  const provinces = budgets.filter(
    (b) => b.level === "provincial" && !TERRITORY_NAMES.has(b.name),
  );
  const territories = budgets.filter(
    (b) => b.level === "provincial" && TERRITORY_NAMES.has(b.name),
  );
  const cities = budgets.filter((b) => b.level === "municipal");

  const renderBudgetButton = (b: BudgetView, extraClass?: string) => (
    <button
      key={b.id}
      type="button"
      aria-pressed={b.id === budget.id}
      onClick={() => selectBudget(b.id)}
      className={cn(
        "cursor-pointer border-b-2 pb-1 text-left text-[13.5px] whitespace-nowrap transition-colors",
        b.id === budget.id
          ? "border-auburn-600 text-white"
          : "border-transparent text-linen-100/60 hover:text-white",
        extraClass,
      )}
    >
      {b.level === "federal" ? "Canada" : label(b.name)}
    </button>
  );

  return (
    <section className="bg-plate text-linen-100 [--color-ring:var(--color-linen-200)]">
      <div className="shell flex flex-col justify-between lg:min-h-[min(calc(100svh-4.0625rem),58rem)]">
        <div
          role="group"
          aria-label={t`Government`}
          className="hidden grid-cols-[minmax(5.25rem,max-content)_1px_minmax(0,1fr)] items-baseline gap-x-3.5 gap-y-1.5 border-b border-linen-100/12 pt-5 pb-2.5 xl:grid"
        >
          <div className="min-w-[5.25rem]">
            {federal.map((b) => renderBudgetButton(b, "text-linen-100/75"))}
          </div>
          <span
            aria-hidden="true"
            className="mt-[3px] h-3.5 w-px self-start bg-linen-100/20"
          />
          <div className="flex flex-wrap items-baseline justify-start gap-x-3 gap-y-1">
            {provinces.map((b) => renderBudgetButton(b))}
          </div>

          {territories.length > 0 && (
            <>
              <span className="min-w-[5.25rem] text-[11px] font-medium tracking-[0.12em] text-linen-100/45 uppercase">
                <Trans>Territories</Trans>
              </span>
              <span
                aria-hidden="true"
                className="mt-[3px] h-3.5 w-px self-start bg-linen-100/20"
              />
              <div className="flex flex-wrap items-baseline justify-start gap-x-3 gap-y-1">
                {territories.map((b) => renderBudgetButton(b))}
              </div>
            </>
          )}

          {cities.length > 0 && (
            <>
              <span className="min-w-[5.25rem] text-[11px] font-medium tracking-[0.12em] text-linen-100/45 uppercase">
                <Trans>Cities</Trans>
              </span>
              <span
                aria-hidden="true"
                className="mt-[3px] h-3.5 w-px self-start bg-linen-100/20"
              />
              <div className="flex flex-wrap items-baseline justify-start gap-x-2.5 gap-y-1">
                {cities.map((b) => renderBudgetButton(b, "text-[13px]"))}
              </div>
            </>
          )}
        </div>

        <div className="flex flex-col gap-x-12 gap-y-6 pt-9 lg:flex-row lg:items-end lg:justify-between xl:pt-7">
          <div className="min-w-0">
            <h1 className="font-medium text-white">
              <span className="block text-[clamp(4rem,19.5vw,7.75rem)] leading-[0.95] tracking-[-0.025em]">
                {money(
                  active ? active.amountBillions : budget.spendingBillions,
                )}
              </span>
              <span
                className={cn(
                  "mt-3 block h-10 truncate font-sans text-xl leading-10 font-normal text-linen-100 sm:text-2xl sm:leading-10",
                  !active && "max-xl:sr-only",
                )}
              >
                {active ? flowName(active) : budgetCaption(budget)}
              </span>
            </h1>
            {!active && (
              <div className="relative mt-3 h-10 w-fit max-w-full xl:hidden">
                <select
                  aria-label={t`Government`}
                  value={budget.id}
                  onChange={(e) => selectBudget(e.target.value)}
                  className="h-10 w-full cursor-pointer appearance-none truncate border-0 border-b border-linen-100/40 bg-transparent bg-none py-0 pr-8 pl-0 text-[17px] text-linen-100 focus:border-white focus:ring-0 sm:text-2xl"
                >
                  {federal.length > 0 && (
                    <optgroup label={t`Federal`} className="text-foreground">
                      {federal.map((b) => (
                        <option
                          key={b.id}
                          value={b.id}
                          className="text-base text-foreground"
                        >
                          {budgetCaption(b)}
                        </option>
                      ))}
                    </optgroup>
                  )}
                  {provinces.length > 0 && (
                    <optgroup label={t`Provinces`} className="text-foreground">
                      {provinces.map((b) => (
                        <option
                          key={b.id}
                          value={b.id}
                          className="text-base text-foreground"
                        >
                          {budgetCaption(b)}
                        </option>
                      ))}
                    </optgroup>
                  )}
                  {territories.length > 0 && (
                    <optgroup
                      label={t`Territories`}
                      className="text-foreground"
                    >
                      {territories.map((b) => (
                        <option
                          key={b.id}
                          value={b.id}
                          className="text-base text-foreground"
                        >
                          {budgetCaption(b)}
                        </option>
                      ))}
                    </optgroup>
                  )}
                  {cities.length > 0 && (
                    <optgroup label={t`Cities`} className="text-foreground">
                      {cities.map((b) => (
                        <option
                          key={b.id}
                          value={b.id}
                          className="text-base text-foreground"
                        >
                          {budgetCaption(b)}
                        </option>
                      ))}
                    </optgroup>
                  )}
                </select>
                <ChevronDown
                  aria-hidden="true"
                  className="pointer-events-none absolute top-2.5 right-0 size-5"
                />
              </div>
            )}
          </div>
          <div className="flex shrink-0 flex-col justify-between gap-6 lg:items-end lg:self-stretch lg:pt-2 lg:pb-1">
            <a
              href="#budgets"
              className="group w-fit text-lg text-linen-100/75 hover:text-white max-lg:hidden"
            >
              <Trans>
                <span className="figures text-white">{money(combined)}</span>{" "}
                across {budgets.length} budgets
              </Trans>
              <ArrowDown
                aria-hidden="true"
                className="ml-2 inline size-4 transition-transform group-hover:translate-y-0.5"
              />
            </a>
            <dl className="grid grid-cols-3 gap-x-4 sm:flex sm:gap-x-10">
              {stats.map((stat) =>
                stat.value === null ? null : (
                  <div key={stat.label}>
                    <dt className="text-[15px] whitespace-nowrap text-linen-100/70">
                      {stat.label}
                    </dt>
                    <dd className="figures text-[17px] text-white sm:text-2xl">
                      {stat.value}
                    </dd>
                  </div>
                ),
              )}
            </dl>
          </div>
        </div>

        <div
          className="mt-7 hidden grid-cols-[264px_minmax(0,1fr)_minmax(0,1fr)_330px] bg-[radial-gradient(34%_48%_at_47%_50%,rgb(251_246_241/0.1),transparent)] lg:grid"
          style={{ height: wideHeight }}
        >
          <ul className="relative">
            {budget.inflows.map((flow, i) => (
              <li
                key={flow.id}
                className="absolute inset-x-0"
                style={{
                  top: inflow.bands[i].slotTop,
                  height: inflow.bands[i].slotHeight,
                }}
              >
                <Link
                  {...flowLink(flow)}
                  className={cn(
                    "flex h-full items-center justify-end gap-3 pr-3 text-right transition-opacity",
                    dim(flow),
                  )}
                >
                  <span className="line-clamp-2 text-[14px] leading-[17px] text-linen-100/80">
                    {flowName(flow)}
                  </span>
                  <span className={cn(amountColumn, "text-right")}>
                    {money(flow.amountBillions)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          <RiverBank
            key={`in-${budget.id}`}
            id={`${riverId}in`}
            side="in"
            flows={budget.inflows}
            layout={inflow}
            activeId={activeId}
            onActivate={setActiveId}
            href={href}
          />
          <RiverBank
            key={`out-${budget.id}`}
            id={`${riverId}out`}
            side="out"
            flows={budget.outflows}
            layout={outflow}
            activeId={activeId}
            onActivate={setActiveId}
            href={href}
          />
          <ul className="relative">
            {budget.outflows.map((flow, i) => (
              <li
                key={flow.id}
                className="absolute inset-x-0"
                style={{
                  top: outflow.bands[i].slotTop,
                  height: outflow.bands[i].slotHeight,
                }}
              >
                <Link
                  {...flowLink(flow)}
                  className={cn(
                    "flex h-full items-center gap-3 pl-3 transition-opacity",
                    dim(flow),
                  )}
                >
                  <span className={amountColumn}>
                    {money(flow.amountBillions)}
                  </span>
                  <span className="line-clamp-2 text-[15px] leading-[18px] text-linen-100/85">
                    {flowName(flow)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div
          className="mt-8 grid grid-cols-[60px_minmax(0,1fr)] sm:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] lg:hidden"
          style={{ height: narrow.height }}
        >
          <RiverBank
            key={`narrow-${budget.id}`}
            id={`${riverId}narrow`}
            side="out"
            flows={budget.outflows}
            layout={narrow}
            activeId={activeId}
            onActivate={setActiveId}
            href={href}
          />
          <ul className="relative">
            {budget.outflows.map((flow, i) => (
              <li
                key={flow.id}
                className="absolute inset-x-0"
                style={{
                  top: narrow.bands[i].slotTop,
                  height: narrow.bands[i].slotHeight,
                }}
              >
                <Link
                  href={href(flow.href)}
                  className="flex h-full flex-col justify-center pl-3"
                >
                  <span className="line-clamp-2 text-base leading-5 text-linen-100">
                    {flowName(flow)}
                  </span>
                  <span className="figures flex gap-3 text-[14px] leading-5 text-linen-100/75">
                    <span className="text-white">
                      {money(flow.amountBillions)}
                    </span>
                    <span>{formatShare(flow.sharePct, lang)}</span>
                    {flow.perPersonCad !== null && (
                      <span>
                        <Trans>{perPerson(flow.perPersonCad)} each</Trans>
                      </span>
                    )}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div className="flex flex-col gap-x-10 gap-y-4 pt-8 pb-9 xl:flex-row xl:items-end">
          <form
            action={href("/search")}
            role="search"
            className="flex grow items-center border-b border-linen-100/40 focus-within:border-white"
          >
            <label className="relative block min-w-0 grow text-base sm:text-2xl">
              <input
                type="search"
                name="records[query]"
                required
                placeholder=" "
                className="peer w-full border-0 bg-transparent px-0 py-2 text-[length:inherit] text-white focus:ring-0 focus:outline-none"
              />
              <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center whitespace-nowrap text-linen-100/70 opacity-0 peer-placeholder-shown:opacity-100">
                {records === null ? (
                  <Trans>
                    <span>
                      Search <span className="max-sm:hidden">federal </span>
                      contracts and grants
                    </span>
                  </Trans>
                ) : (
                  <Trans>
                    <span>
                      Search {records}{" "}
                      <span className="max-sm:hidden">federal </span>
                      contracts and grants
                    </span>
                  </Trans>
                )}
              </span>
            </label>
            <button
              type="submit"
              aria-label={t`Search`}
              className="-mr-2 cursor-pointer p-2 text-linen-100 hover:text-white"
            >
              <ArrowRight className="size-6" aria-hidden="true" />
            </button>
          </form>
          <ul className="flex flex-wrap gap-x-8 gap-y-1 pb-2 sm:gap-x-5">
            {(EXAMPLE_QUERIES[lang] ?? EXAMPLE_QUERIES.en).map((query) => (
              <li key={query}>
                <Link
                  href={`${href("/search")}?records[query]=${encodeURIComponent(query)}`}
                  className="block py-1 text-base text-linen-100/75 underline decoration-linen-100/30 underline-offset-4 hover:text-white hover:decoration-white"
                >
                  {query}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
