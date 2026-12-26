import { Trans, useLingui } from "@lingui/react/macro";
import { ArrowRight } from "lucide-react";
import { Metadata } from "next";
import Link from "next/link";
import { BudgetAtlas, type AtlasBudget } from "@/components/home/BudgetAtlas";
import { HomeFindings } from "@/components/home/HomeFindings";
import { SpendingInstrument } from "@/components/home/SpendingInstrument";
import { initLingui, PageLangParam } from "@/initLingui";
import { detectMacroAnomalies } from "@/lib/anomalies/engine";
import { loadAllJurisdictions } from "@/lib/budgets/loader";
import { toBudgetViews, type BudgetView } from "@/lib/home/budgetView";
import { selectHomeFindings } from "@/lib/home/findings";
import { searchFederalRecords } from "@/lib/typesense";
import { generateHreflangAlternates, localizedPath } from "@/lib/utils";

export async function generateMetadata(
  props: PageLangParam,
): Promise<Metadata> {
  const lang = (await props.params).lang;
  return {
    alternates: generateHreflangAlternates(lang),
  };
}

async function getRecordCount(): Promise<number | null> {
  try {
    const { found } = await searchFederalRecords({
      perPage: 0,
      timeoutMs: 1500,
    });
    return found > 0 ? found : null;
  } catch {
    return null;
  }
}

export default async function Page(props: PageLangParam) {
  const lang = (await props.params).lang;
  const recordCount = await getRecordCount();
  initLingui(lang);
  // eslint-disable-next-line react-hooks/rules-of-hooks
  const { t } = useLingui();

  const jurisdictions = loadAllJurisdictions({ latestOnly: true });
  const budgets = toBudgetViews(jurisdictions);
  const federalHistory = toBudgetViews(
    loadAllJurisdictions({ level: "federal" }),
  ).sort((a, b) => Number(b.year) - Number(a.year));
  const latestFederalYear = federalHistory[0]?.year;
  const anomalies = detectMacroAnomalies();

  const toAtlasBudget = (b: BudgetView, href = b.href): AtlasBudget => ({
    id: b.id,
    peerGroup: b.peerGroup,
    name: b.name,
    year: b.year,
    financialYear: b.financialYear,
    href,
    spendingBillions: b.spendingBillions,
    perPersonCad: b.perPersonCad,
    balanceBillions: b.balanceBillions,
    debtInterestPct: b.debtInterestPct,
  });

  const tools = [
    {
      path: "/tax-visualizer",
      name: t`Tax visualizer`,
      detail: t`Your income tax, split by what it pays for`,
    },
    {
      path: "/tax/simulator",
      name: t`Tax simulator`,
      detail: t`Change a province's rates and see who pays`,
    },
    {
      path: "/first-nations",
      name: t`First Nations`,
      detail: t`Financial statements, chief and council pay`,
    },
  ];

  return (
    <>
      <SpendingInstrument
        budgets={budgets}
        recordCount={recordCount}
        lang={lang}
      />

      <section id="budgets" className="shell pt-16 pb-20">
        <BudgetAtlas
          lang={lang}
          budgets={budgets
            .filter((b) => b.peerGroup !== "federal")
            .map((b) => toAtlasBudget(b))}
          federalYears={federalHistory.map((b) =>
            toAtlasBudget(
              b,
              b.year === latestFederalYear
                ? b.href
                : `${b.href}?year=${b.year}`,
            ),
          )}
        />
      </section>

      <section className="shell pb-20">
        <div className="flex flex-wrap items-baseline justify-between gap-x-8 gap-y-2 pb-6">
          <h2 className="text-[2.5rem] leading-none font-medium tracking-[-0.035em]">
            <Trans>Outliers</Trans>
          </h2>
          <div className="flex gap-6 text-lg">
            <Link
              href={localizedPath("/leads", lang)}
              className="text-primary underline underline-offset-4 hover:text-auburn-900"
            >
              <Trans>All {anomalies.length}</Trans>
            </Link>
            <Link
              href={localizedPath("/compare", lang)}
              className="text-primary underline underline-offset-4 hover:text-auburn-900"
            >
              <Trans>Compare budgets</Trans>
            </Link>
          </div>
        </div>
        <HomeFindings
          findings={selectHomeFindings(anomalies)}
          jurisdictions={jurisdictions}
          lang={lang}
        />
      </section>

      <nav aria-label={t`Tools`} className="shell pb-24">
        <ul className="border-t border-foreground">
          {tools.map(({ path, name, detail }) => (
            <li key={path} className="border-b border-border">
              <Link
                href={localizedPath(path, lang)}
                className="group grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-8 py-6 hover:text-primary md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)_auto]"
              >
                <span className="display text-3xl">{name}</span>
                <span className="text-lg text-charcoal-900 max-md:order-last max-md:col-span-2">
                  {detail}
                </span>
                <ArrowRight
                  aria-hidden="true"
                  className="size-6 transition-transform group-hover:translate-x-1"
                />
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </>
  );
}
