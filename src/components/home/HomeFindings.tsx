import { Trans, useLingui } from "@lingui/react/macro";
import { ArrowUpRight } from "lucide-react";
import Link from "next/link";
import type { SpendingAnomaly } from "@/lib/anomalies/types";
import type { NormalizedJurisdiction } from "@/lib/budgets/schema";
import { formatBudgetAmount, formatPerPerson, formatShare } from "@/lib/format";
import { useDataLabels } from "@/lib/dataLabels";
import { cleanSourceLabel } from "@/lib/home/budgetView";
import { outlierSharePath } from "@/lib/share";
import { localizedPath } from "@/lib/utils";

export function HomeFindings({
  findings,
  jurisdictions,
  lang,
}: {
  findings: SpendingAnomaly[];
  jurisdictions: NormalizedJurisdiction[];
  lang: string;
}) {
  const { t } = useLingui();
  const label = useDataLabels();
  const money = (billions: number) => formatBudgetAmount(billions, lang);
  const perPerson = (cad: number) => formatPerPerson(cad, lang);

  const describe = (f: SpendingAnomaly) => {
    const j = jurisdictions.find((x) => x.id === f.jurisdictionId);
    const change = formatShare(f.deltaPct ?? 0, lang, { signed: true });
    const from = f.baselineValue ?? 0;
    const to = f.metricValue;
    switch (f.category) {
      case "deficit_pressure":
        return {
          figure: formatShare(f.metricValue, lang),
          measure: t`Deficit as a share of revenue`,
          detail: money(Math.abs(j?.surplusDeficitBillions ?? 0)),
        };
      case "debt_service_burden":
        return {
          figure: formatShare(f.metricValue, lang),
          measure: t`Debt interest as a share of revenue`,
          detail: money(j?.debtInterestBillions ?? 0),
        };
      case "yoy_department_surge": {
        const rawDepartment =
          j?.departments.find((d) => f.id.endsWith(`:${d.slug}`))?.name ?? "";
        const department = label(rawDepartment);
        return {
          figure: change,
          measure: t`${department}, one-year change`,
          detail: t`${money(from)} to ${money(to)}`,
        };
      }
      case "yoy_total_spending_jump":
        return {
          figure: change,
          measure: t`Total spending, one-year change`,
          detail: t`${money(from)} to ${money(to)}`,
        };
      case "property_tax_outlier":
        return {
          figure: change,
          measure: t`Property tax per person against the median`,
          detail: t`${perPerson(to)} against ${perPerson(from)}`,
        };
      default:
        return {
          figure: change,
          measure: t`Spending per person against the median`,
          detail: t`${perPerson(to)} against ${perPerson(from)}`,
        };
    }
  };

  return (
    <ul className="border-t border-foreground">
      {findings.map((f) => {
        const { figure, measure, detail } = describe(f);
        const source = f.citations[0];
        return (
          <li
            key={f.id}
            className="grid items-center gap-x-8 border-b border-border py-5 md:grid-cols-[210px_minmax(0,1fr)_minmax(0,280px)]"
          >
            <Link
              href={outlierSharePath(f.id, lang)}
              className="display text-[2.75rem] leading-none tracking-[-0.03em] hover:text-primary"
            >
              {figure}
            </Link>
            <span className="max-md:pt-2">
              <Link
                href={localizedPath(f.webPath, lang)}
                className="display text-xl hover:text-primary hover:underline"
              >
                {label(f.jurisdictionName)}
              </Link>
              <Link
                href={outlierSharePath(f.id, lang)}
                className="block text-lg leading-7 text-charcoal-900 hover:text-primary"
              >
                {measure}
              </Link>
            </span>
            <span className="text-[15px] leading-6 text-charcoal-700 max-md:pt-1">
              <span className="figures block text-foreground">
                {detail}, {f.financialYear}
              </span>
              <a
                href={source.url}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={cleanSourceLabel(source.label)}
                title={cleanSourceLabel(source.label)}
                className="inline-flex items-center gap-1 underline decoration-border underline-offset-4 hover:text-primary"
              >
                <Trans>Source</Trans>
                <ArrowUpRight className="size-3.5" aria-hidden="true" />
              </a>
            </span>
          </li>
        );
      })}
    </ul>
  );
}
