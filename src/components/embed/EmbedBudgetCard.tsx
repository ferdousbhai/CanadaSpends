"use client";

import { useId, useState } from "react";
import { Trans, useLingui } from "@lingui/react/macro";
import { ArrowUpRight } from "lucide-react";
import { RiverBank, layoutBank } from "@/components/home/River";
import { useDataLabels } from "@/lib/dataLabels";
import { formatBudgetAmount, formatPerPerson, formatShare } from "@/lib/format";
import type { BudgetView, Flow } from "@/lib/home/budgetView";
import { cn, localizedPath } from "@/lib/utils";

const WIDE = { stack: 184, minSlot: 28, height: 292 };
const NARROW = { stack: 200, minSlot: 48, height: 0 };

const FR_SHORT_FLOW_LABELS: Record<string, string> = {
  "Individual Income Taxes": "Impôt des particuliers",
  "Personal Income Tax": "Impôt des particuliers",
  "Corporate Income Taxes": "Impôt des sociétés",
  "Corporate Income Tax": "Impôt des sociétés",
  "Non-resident Income Taxes": "Impôt des non-résidents",
  "Goods and Services Tax (GST)": "TPS (produits et serv.)",
  "Other Taxes, Excise & Customs Duties": "Accise, douanes et autres",
  "Employment and Workforce Development": "Emploi et main-d'œuvre",
  "Crown-Indigenous Relations and Northern Affairs": "Couronne-Autochtones",
  "Impôts sur le revenu des particuliers": "Impôt des particuliers",
  "Impôt sur le revenu des particuliers": "Impôt des particuliers",
  "Impôts sur le revenu des sociétés": "Impôt des sociétés",
  "Impôt sur le revenu des sociétés": "Impôt des sociétés",
  "Impôts sur le revenu des non-résidents": "Impôt des non-résidents",
};

function localizeSourceLabel(raw: string, lang: string): string {
  if (lang !== "fr") return raw;
  return raw
    .replace(/^Public Accounts of Canada\b/i, "Comptes publics du Canada")
    .replace(/^Public Accounts\b/i, "Comptes publics")
    .replace(/^Statistics Canada Table\b/i, "Tableau de Statistique Canada")
    .replace(
      /\(Audited Consolidated Financial Statements\)/gi,
      "(états financiers consolidés vérifiés)",
    );
}

export function EmbedBudgetCard({
  budget,
  lang,
}: {
  budget: BudgetView;
  lang: string;
}) {
  const { t } = useLingui();
  const label = useDataLabels();
  const riverId = useId();
  const [activeId, setActiveId] = useState<string | null>(null);

  const active =
    [...budget.inflows, ...budget.outflows].find((f) => f.id === activeId) ??
    null;

  const href = (path: string) => localizedPath(path, lang);
  const money = (billions: number) => formatBudgetAmount(billions, lang);
  const perPerson = (cad: number | null) =>
    cad === null ? null : formatPerPerson(cad, lang);

  const flowName = (flow: Flow): string => {
    if (flow.kind === "deficit") return t`Deficit`;
    if (flow.kind === "surplus") return t`Surplus`;
    if (flow.foldedCount) return t`${flow.foldedCount} others, net`;
    if (lang === "fr" && FR_SHORT_FLOW_LABELS[flow.name]) {
      return FR_SHORT_FLOW_LABELS[flow.name];
    }
    const translated = label(flow.name);
    if (lang === "fr" && FR_SHORT_FLOW_LABELS[translated]) {
      return FR_SHORT_FLOW_LABELS[translated];
    }
    return translated;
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

  const wideHeight = Math.max(
    layoutBank(budget.inflows, WIDE).height,
    layoutBank(budget.outflows, WIDE).height,
  );
  const wide = { ...WIDE, height: wideHeight };
  const inflow = layoutBank(budget.inflows, wide);
  const outflow = layoutBank(budget.outflows, wide);
  const narrow = layoutBank(budget.outflows, NARROW);

  const dim = (flow: Flow) =>
    active && active.id !== flow.id ? "opacity-35" : "opacity-100";

  const fullUrl = href(budget.href);

  return (
    <div className="min-h-screen bg-plate text-linen-100 px-5 py-5 sm:px-7">
      <div className="mx-auto flex max-w-5xl flex-col gap-5">
        <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3 border-b border-linen-100/15 pb-4">
          <div className="min-w-0">
            <div className="display text-[clamp(2.25rem,7vw,3.75rem)] leading-none tracking-[-0.025em] text-white">
              {money(active ? active.amountBillions : budget.spendingBillions)}
            </div>
            <div className="mt-1.5 truncate text-base text-linen-100/85 sm:text-lg">
              {active
                ? flowName(active)
                : `${label(budget.name)}, ${budget.financialYear}`}
            </div>
          </div>

          <dl className="flex flex-wrap gap-x-6 gap-y-2">
            {stats.map((stat) =>
              stat.value === null ? null : (
                <div key={stat.label}>
                  <dt className="text-xs text-linen-100/65">{stat.label}</dt>
                  <dd className="figures text-base text-white sm:text-lg">
                    {stat.value}
                  </dd>
                </div>
              ),
            )}
          </dl>
        </div>

        {/* Desktop proportional river */}
        <div
          className="hidden grid-cols-[248px_minmax(0,1fr)_minmax(0,1fr)_272px] md:grid"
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
                <a
                  href={href(flow.href)}
                  target="_blank"
                  rel="noopener noreferrer"
                  onPointerEnter={() => setActiveId(flow.id)}
                  onPointerLeave={() => setActiveId(null)}
                  className={cn(
                    "flex h-full items-center justify-end gap-2 pr-2 text-right transition-opacity",
                    dim(flow),
                  )}
                >
                  <span className="truncate text-[13px] text-linen-100/80">
                    {flowName(flow)}
                  </span>
                  <span className="figures shrink-0 text-[13px] text-white">
                    {money(flow.amountBillions)}
                  </span>
                </a>
              </li>
            ))}
          </ul>
          <RiverBank
            id={`${riverId}in`}
            side="in"
            flows={budget.inflows}
            layout={inflow}
            activeId={activeId}
            onActivate={setActiveId}
            href={href}
          />
          <RiverBank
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
                <a
                  href={href(flow.href)}
                  target="_blank"
                  rel="noopener noreferrer"
                  onPointerEnter={() => setActiveId(flow.id)}
                  onPointerLeave={() => setActiveId(null)}
                  className={cn(
                    "flex h-full items-center gap-2 pl-2 transition-opacity",
                    dim(flow),
                  )}
                >
                  <span className="figures shrink-0 text-[13px] text-white">
                    {money(flow.amountBillions)}
                  </span>
                  <span className="truncate text-[13px] text-linen-100/85">
                    {flowName(flow)}
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </div>

        {/* Mobile list */}
        <div
          className="grid grid-cols-[44px_minmax(0,1fr)] md:hidden"
          style={{ height: narrow.height }}
        >
          <RiverBank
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
                <a
                  href={href(flow.href)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex h-full flex-col justify-center pl-2.5"
                >
                  <span className="truncate text-sm text-linen-100">
                    {flowName(flow)}
                  </span>
                  <span className="figures text-xs text-linen-100/75">
                    {money(flow.amountBillions)} ·{" "}
                    {formatShare(flow.sharePct, lang)}
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </div>

        {/* Attribution footer */}
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-t border-linen-100/15 pt-3 text-xs text-linen-100/70">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            {budget.source && (
              <a
                href={budget.source.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 underline decoration-linen-100/30 underline-offset-4 hover:text-white"
              >
                {localizeSourceLabel(budget.source.label, lang)}
                <ArrowUpRight className="size-3" aria-hidden="true" />
              </a>
            )}
          </div>
          <a
            href={fullUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-mono text-linen-100 hover:text-white hover:underline"
          >
            <Trans>Canada Spends</Trans>
            <ArrowUpRight className="size-3.5" aria-hidden="true" />
          </a>
        </div>
      </div>
    </div>
  );
}
