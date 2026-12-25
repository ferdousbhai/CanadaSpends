import { Trans, useLingui } from "@lingui/react/macro";
import { ArrowRight } from "lucide-react";
import { Metadata } from "next";
import Link from "next/link";
import { BudgetAtlas } from "@/components/home/BudgetAtlas";
import { HomeFindings } from "@/components/home/HomeFindings";
import { SpendingInstrument } from "@/components/home/SpendingInstrument";
import { initLingui, PageLangParam } from "@/initLingui";
import { detectMacroAnomalies } from "@/lib/anomalies/engine";
import { loadAllJurisdictions } from "@/lib/budgets/loader";
import { formatBudgetAmount } from "@/lib/format";
import { toBudgetViews } from "@/lib/home/budgetView";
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
  const anomalies = detectMacroAnomalies();
  const total = budgets.reduce((sum, b) => sum + b.spendingBillions, 0);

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
        <div className="flex flex-col gap-x-12 gap-y-4 pb-8 md:flex-row md:items-end md:justify-between">
          <h2 className="font-medium">
            <span className="block text-[clamp(3rem,13vw,5rem)] leading-none tracking-[-0.03em]">
              {formatBudgetAmount(total, lang)}
            </span>
            <span className="mt-2 block font-sans text-xl font-normal sm:text-2xl">
              <Trans>Spent across {budgets.length} budgets</Trans>
            </span>
          </h2>
          <p className="max-w-[56ch] text-[15px] leading-6 text-charcoal-700">
            <Trans>
              Transfers between governments count in both budgets. Federal
              figures exclude net actuarial losses. Vancouver, Edmonton and
              Halifax include taxes they collect for other authorities. Debt
              interest is a share of revenue.
            </Trans>
          </p>
        </div>
        <BudgetAtlas
          lang={lang}
          budgets={budgets.map((b) => ({
            id: b.id,
            level: b.level,
            name: b.name,
            financialYear: b.financialYear,
            href: b.href,
            spendingBillions: b.spendingBillions,
            perPersonCad: b.perPersonCad,
            balanceBillions: b.balanceBillions,
            debtInterestPct: b.debtInterestPct,
          }))}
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
