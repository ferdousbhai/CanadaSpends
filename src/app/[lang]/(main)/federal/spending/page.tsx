"use client";

import { useEffect, useMemo, useState } from "react";
import { TenureChart } from "@/app/[lang]/(main)/federal/spending/TenureChart";
import { SalaryDistributionChart } from "@/app/[lang]/(main)/federal/spending/SalaryDistributionChart";
import { BarChart } from "@/components/BarChart";
import { DepartmentList } from "@/components/DepartmentList";
import {
  ExternalLink,
  H1,
  H2,
  InternalLink,
  P,
  Page,
  PageContent,
  Section,
} from "@/components/Layout";
import NoSSR from "@/components/NoSSR";
import { Sankey } from "@/components/Sankey";
import { JurisdictionSankey } from "@/components/Sankey/JurisdictionSankey";
import type { SankeyData, SankeyNode } from "@/components/Sankey/SankeyChartD3";
import { ShareToolkit } from "@/components/ShareToolkit";
import { Trans, useLingui } from "@lingui/react/macro";
import { getRawJurisdictionSankey } from "@/lib/budgets/loader";
import type { BudgetSankeyNode } from "@/lib/budgets/schema";
import { useDataLabels } from "@/lib/dataLabels";
import {
  formatBudgetAmount,
  formatCount,
  formatPerPerson,
  formatShare,
} from "@/lib/format";
import { budgetCardImagePath, budgetEmbedPath } from "@/lib/share";
import { cn, localizedPath } from "@/lib/utils";

const StatBox = ({
  title,
  value,
  description,
  growthPercentage,
  lang,
}: {
  title: React.ReactNode;
  value: string;
  description: React.ReactNode;
  growthPercentage?: number;
  lang: string;
}) => (
  <div className="flex flex-col mr-8 mb-8">
    <div className="text-sm text-gray-600 mb-1">{title}</div>
    <div className="text-3xl font-bold mb-1">{value}</div>
    <div className="text-sm text-gray-600">{description}</div>
    {growthPercentage && (
      <div
        className={`text-xs font-medium ${growthPercentage > 0 ? "text-green-600" : "text-red-600"}`}
      >
        <Trans>
          {formatShare(growthPercentage, lang, { signed: true })} over the last
          5 years
        </Trans>
      </div>
    )}
  </div>
);

const ageData = [
  { name: "<20", Count: 1756 },
  { name: "20-24", Count: 33596 },
  { name: "25-29", Count: 78800 },
  { name: "30-34", Count: 89426 },
  { name: "35-39", Count: 187657 },
  { name: "40-44", Count: 216806 },
  { name: "45-49", Count: 216024 },
  { name: "50-54", Count: 190226 },
  { name: "55-59", Count: 146872 },
  { name: "60-64", Count: 84865 },
  { name: "65+", Count: 39494 },
];

const calculateGrowthPercentage = (dataType: string) => {
  const headcountData = [
    { Year: "2019", Value: 382107 },
    { Year: "2020", Value: 390798 },
    { Year: "2021", Value: 413424 },
    { Year: "2022", Value: 431739 },
    { Year: "2023", Value: 440985 },
  ];

  const wagesData = [
    { Year: "2019", Value: 46.3 },
    { Year: "2020", Value: 53.0 },
    { Year: "2021", Value: 60.7 },
    { Year: "2022", Value: 56.5 },
    { Year: "2023", Value: 65.3 },
  ];

  const compensationData = [
    { Year: "2019", Value: 117522 },
    { Year: "2020", Value: 123163 },
    { Year: "2021", Value: 125256 },
    { Year: "2022", Value: 126634 },
    { Year: "2023", Value: 136345 },
  ];

  if (dataType === "headcount") {
    const oldValue = headcountData[0].Value;
    const newValue = headcountData[headcountData.length - 1].Value;
    return Number((((newValue - oldValue) / oldValue) * 100).toFixed(1));
  } else if (dataType === "wages") {
    const oldValue = wagesData[0].Value;
    const newValue = wagesData[wagesData.length - 1].Value;
    return Number((((newValue - oldValue) / oldValue) * 100).toFixed(1));
  } else if (dataType === "compensation") {
    const oldValue = compensationData[0].Value;
    const newValue = compensationData[compensationData.length - 1].Value;
    return Number((((newValue - oldValue) / oldValue) * 100).toFixed(1));
  }
  return 0;
};

type SpendingPageContentProps = {
  fullScreenPath: string;
  contactPath: string;
  locale?: string;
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

export function SpendingPageContent({
  fullScreenPath,
  contactPath,
  locale,
}: SpendingPageContentProps) {
  const { t, i18n } = useLingui();
  const label = useDataLabels();
  const activeLang = locale ?? i18n.locale;
  const [selectedYear, setSelectedYear] = useState<"2026" | "2025" | "2024">(
    "2026",
  );

  useEffect(() => {
    const param = new URLSearchParams(window.location.search).get("year");
    if (param === "2026" || param === "2025" || param === "2024") {
      setSelectedYear(param);
    }
  }, []);

  const selectedSankey = useMemo<SankeyData | null>(() => {
    if (selectedYear === "2024") return null;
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

  const budgetId = `federal/canada/${selectedYear}`;
  const sourceUrl =
    selectedYear === "2026"
      ? "https://www.canada.ca/en/public-services-procurement/services/payments-accounting/public-accounts/2026.html"
      : selectedYear === "2025"
        ? "https://www.tpsgc-pwgsc.gc.ca/recgen/cpc-pac/2026/vol1/s2/efc-cfs-eng.html"
        : "https://www.canada.ca/en/public-services-procurement/services/payments-accounting/public-accounts/2024.html";
  const federalCitationBody =
    selectedYear === "2026"
      ? activeLang === "fr"
        ? `Gouvernement du Canada (2025-26) : 565,73 G$ de dépenses, 526,41 G$ de revenus, déficit de 39,32 G$.\nSource: Comptes publics du Canada 2026: ${sourceUrl}`
        : `Government of Canada (FY 2025-26): $565.73B spent, $526.41B revenue, $39.32B deficit.\nSource: Public Accounts of Canada 2026: ${sourceUrl}`
      : selectedYear === "2025"
        ? activeLang === "fr"
          ? `Gouvernement du Canada (2024-25) : 547,30 G$ de dépenses, 510,95 G$ de revenus, déficit de 36,35 G$.\nSource: Comptes publics du Canada 2026 (comparatif 2025): ${sourceUrl}`
          : `Government of Canada (FY 2024-25): $547.30B spent, $510.95B revenue, $36.35B deficit.\nSource: Public Accounts of Canada 2026 (2025 comparative): ${sourceUrl}`
        : activeLang === "fr"
          ? `Gouvernement du Canada (2023-24) : 521,43 G$ de dépenses, déficit de 61,88 G$.\nSource: Comptes publics du Canada 2024: ${sourceUrl}`
          : `Government of Canada (FY 2023-24): $521.43B spent, $61.88B deficit.\nSource: Public Accounts of Canada 2024: ${sourceUrl}`;

  return (
    <Page>
      <PageContent>
        <Section>
          <div className="flex flex-wrap items-baseline justify-between gap-4">
            <H1>
              <Trans>Government Spending</Trans>
            </H1>
            <div
              role="group"
              aria-label={t`Fiscal year`}
              className="inline-flex items-center gap-1 rounded-md border border-border bg-card p-1 text-sm"
            >
              {(
                [
                  { year: "2026", label: "2025-26" },
                  { year: "2025", label: "2024-25" },
                  { year: "2024", label: "2023-24" },
                ] as const
              ).map((item) => (
                <button
                  key={item.year}
                  type="button"
                  aria-pressed={selectedYear === item.year}
                  onClick={() => setSelectedYear(item.year)}
                  className={cn(
                    "cursor-pointer rounded px-2.5 py-1 font-medium transition-colors",
                    selectedYear === item.year
                      ? "bg-primary text-primary-foreground"
                      : "text-charcoal-700 hover:bg-muted hover:text-foreground",
                  )}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
          <ShareToolkit
            className="mt-4"
            compact
            sharePath={localizedPath("/federal/spending", activeLang)}
            pngPath={budgetCardImagePath(budgetId, activeLang, {
              download: true,
            })}
            embedPath={budgetEmbedPath(budgetId, activeLang)}
            embedTitle={t`Federal Government Spending | Canada Spends`}
            embedHeight={470}
            citationBody={federalCitationBody}
          />
        </Section>
        <Section>
          <H2>
            {selectedYear === "2026" ? (
              <Trans>FY 2025-26 Government Revenue and Spending</Trans>
            ) : selectedYear === "2025" ? (
              <Trans>FY 2024-25 Government Revenue and Spending</Trans>
            ) : (
              <Trans>FY 2023-24 Government Revenue and Spending</Trans>
            )}
          </H2>
        </Section>
      </PageContent>
      <div className="sankey-chart-container relative overflow-hidden sm:(mr-0 ml-0) md:(min-h-[776px] min-w-[1280px] w-screen -ml-[50vw] -mr-[50vw] left-1/2 right-1/2)">
        <NoSSR>
          {selectedSankey ? (
            <JurisdictionSankey data={selectedSankey} />
          ) : (
            <Sankey />
          )}
        </NoSSR>
        <div className="absolute bottom-3 left-6">
          <ExternalLink className="text-xs text-gray-400" href={sourceUrl}>
            Source
          </ExternalLink>
        </div>
        <div className="absolute top-0 left-0 w-[100vw] h-full  backdrop-blur-sm z-10 text-white md:hidden flex items-center justify-center">
          <ExternalLink
            className="rounded-md bg-primary px-3.5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-auburn-900 focus-visible:outline focus-visible:outline-offset-2 focus-visible:outline-primary"
            href={localizedPath(fullScreenPath, i18n.locale)}
          >
            <Trans>View this chart in full screen</Trans>
          </ExternalLink>
        </div>
      </div>
      <PageContent>
        <Section>
          <H2>
            <Trans>Government Workforce</Trans>
          </H2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <StatBox
              title={t`Headcount`}
              value={formatCount(441000, i18n.locale)}
              description={t`Total full-time equivalents`}
              growthPercentage={calculateGrowthPercentage("headcount")}
              lang={i18n.locale}
            />

            <StatBox
              title={t`Compensation per Employee`}
              value={formatPerPerson(136345, i18n.locale)}
              description={t`Average annual compensation`}
              growthPercentage={calculateGrowthPercentage("compensation")}
              lang={i18n.locale}
            />

            <StatBox
              title={t`Total Wages`}
              value={formatBudgetAmount(65.3, i18n.locale)}
              description={t`Annual payroll`}
              growthPercentage={calculateGrowthPercentage("wages")}
              lang={i18n.locale}
            />

            <div>
              <h3 className="font-medium mb-2">
                <Trans>Type of Tenure</Trans>
              </h3>
              <p className="text-sm text-gray-600">
                <Trans>80% of employees are in permanent roles</Trans>
              </p>
              <div className="mt-4">
                <NoSSR>
                  <TenureChart />
                </NoSSR>
              </div>
            </div>

            <div>
              <h3 className="font-medium mb-2">
                <Trans>Age</Trans>
              </h3>
              <p className="text-sm text-gray-600">
                <Trans>The average employee is 43.3 years old</Trans>
              </p>
              <div className="mt-4">
                <NoSSR>
                  <BarChart
                    className="h-40"
                    data={ageData}
                    index="name"
                    showLegend={false}
                    categories={["Count"]}
                    showGridLines={false}
                    valueFormatter={(value) =>
                      Intl.NumberFormat("en-US", {
                        notation: "compact",
                      }).format(Number(value))
                    }
                  />
                </NoSSR>
              </div>
            </div>

            <StatBox
              title={t`Departments + Agencies`}
              value="94"
              description={t`Federal organizations`}
              lang={i18n.locale}
            />
            <P className="text-sm">
              <Trans>Sources:</Trans>{" "}
              <ExternalLink href="https://www.pbo-dpb.ca/en/additional-analyses--analyses-complementaires/BLOG-2425-009--personnel-expenditure-analysis-tool-update-2023-24-personnel-expenditures--mise-jour-outil-analyse-depenses-personnel-depenses-personnel-2023-2024">
                <Trans>PBO</Trans>
              </ExternalLink>
              ,{" "}
              <ExternalLink href="https://www.canada.ca/en/treasury-board-secretariat/services/innovation/human-resources-statistics/demographic-snapshot-federal-public-service-2023.html">
                <Trans>Treasury Board</Trans>
              </ExternalLink>
            </P>

            <div className="md:col-span-3">
              <h3 className="font-medium mb-2">
                <Trans>Salary Distribution</Trans>
              </h3>
              <p className="text-sm text-gray-600 mb-4">
                <Trans>
                  Explore federal employee salary distribution by year and
                  demographic group
                </Trans>
              </p>
              <NoSSR>
                <SalaryDistributionChart />
              </NoSSR>
            </div>
            <P className="text-sm">
              <Trans>Source:</Trans>{" "}
              <ExternalLink href="https://www.canada.ca/en/treasury-board-secretariat/services/innovation/human-resources-statistics/diversity-inclusion-statistics/distribution-public-service-canada-employees-designated-group-salary-range.html">
                <Trans>Treasury Board</Trans>
              </ExternalLink>
            </P>
          </div>
        </Section>
        <Section>
          <H2>
            <Trans>Government Departments explained</Trans>
          </H2>
          <DepartmentList />
        </Section>
        <Section>
          <H2>
            <Trans>Sources</Trans>
          </H2>
          <P>
            <Trans>
              All government spending data is sourced from official databases,
              but due to the complexity of these systems, occasional errors may
              occur despite our best efforts. We aim to make this information
              more accessible and accurate, and we welcome feedback. If you
              notice any issues, please let us know{" "}
              <InternalLink href={contactPath} lang={locale ?? i18n.locale}>
                here
              </InternalLink>
              . We appreciate it and will work to address them promptly.
            </Trans>
          </P>
        </Section>
      </PageContent>
    </Page>
  );
}

export default function Spending() {
  return (
    <SpendingPageContent
      fullScreenPath="/federal/spending-full-screen"
      contactPath="/contact"
    />
  );
}
