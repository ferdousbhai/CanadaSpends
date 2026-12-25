import { JurisdictionDepartmentList } from "@/components/DepartmentList";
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
import { JurisdictionSankey } from "@/components/Sankey/JurisdictionSankey";
import { ShareToolkit } from "@/components/ShareToolkit";
import { Tooltip } from "@/components/Tooltip";
import { Jurisdiction, Department } from "@/lib/jurisdictions";
import { SankeyData } from "@/components/Sankey/SankeyChartD3";
import { translateDataLabel } from "@/lib/dataLabels";
import { formatBudgetAmount, formatCount, formatPerPerson } from "@/lib/format";
import {
  budgetCardImagePath,
  budgetEmbedPath,
  formatBudgetCitation,
} from "@/lib/share";
import { localizedPath } from "@/lib/utils";
import { Trans } from "@lingui/react/macro";

const HelpIcon = () => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width="16"
    height="16"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className="ml-2 text-gray-500 cursor-pointer"
  >
    <circle cx="12" cy="12" r="10" />
    <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" />
    <path d="M12 17h.01" />
  </svg>
);

type SankeyNode = {
  name: string;
  amount?: number;
  children?: SankeyNode[];
};

interface JurisdictionPageContentProps {
  jurisdiction: Jurisdiction;
  sankey: SankeyData;
  departments: Department[];
  lang: string;
  basePath: string;
  fullScreenPath: string;
  availableYears?: string[];
  currentYear?: string;
}

export function JurisdictionPageContent({
  jurisdiction,
  sankey,
  departments,
  lang,
  basePath,
  fullScreenPath,
  availableYears,
  currentYear,
}: JurisdictionPageContentProps) {
  const ministriesArray = (jurisdiction as { ministries?: unknown[] })
    .ministries;
  const ministriesCount = Array.isArray(ministriesArray)
    ? ministriesArray.length
    : 0;

  const displayName = translateDataLabel(jurisdiction.name, lang);
  const formatBillions = (value: number) =>
    formatBudgetAmount(value, lang).replace(".00B", "B");

  // Financial position figures (when available on audited statements)
  const hasDebtData =
    typeof jurisdiction.netDebt === "number" &&
    typeof jurisdiction.totalDebt === "number" &&
    typeof jurisdiction.debtInterest === "number";
  const netDebtFormatted = hasDebtData
    ? formatBillions(jurisdiction.netDebt)
    : null;
  const totalDebtFormatted = hasDebtData
    ? formatBillions(jurisdiction.totalDebt)
    : null;
  const interestOnDebtFormatted = hasDebtData
    ? formatBillions(jurisdiction.debtInterest)
    : null;

  const sumNode = (node?: SankeyNode): number => {
    if (!node) {
      return 0;
    }
    if (node.children && node.children.length > 0) {
      return node.children.reduce((acc, child) => acc + sumNode(child), 0);
    }
    return typeof node.amount === "number" ? node.amount : 0;
  };

  const totalRevenue = sankey.revenue ?? 0;
  const totalSpending = sankey.spending ?? 0;
  const budgetBalance = totalRevenue - totalSpending;
  const population =
    (jurisdiction as { population?: number }).population ??
    (sankey as { population?: number }).population ??
    null;

  const perCapitaSpending = population
    ? Math.round((totalSpending * 1_000_000_000) / population)
    : null;

  const isMunicipal = basePath.includes("/municipal/");
  const revenueRoot = sankey.revenue_data as SankeyNode | undefined;
  const propertyTaxNode = isMunicipal
    ? revenueRoot?.children?.find(
        (child) =>
          child.name === "Property taxes & taxation from other governments" ||
          child.name === "Property tax and business taxes" ||
          child.name.toLowerCase().includes("property tax"),
      )
    : undefined;
  const propertyTaxTotal = propertyTaxNode ? sumNode(propertyTaxNode) : null;
  const propertyTaxPerCapita =
    population && propertyTaxTotal !== null
      ? Math.round((propertyTaxTotal * 1_000_000_000) / population)
      : null;

  const balanceAmount = formatBillions(Math.abs(budgetBalance));
  const budgetValue =
    budgetBalance >= 0 ? (
      <Trans>{balanceAmount} surplus</Trans>
    ) : (
      <Trans>{balanceAmount} deficit</Trans>
    );

  const financialStats: {
    key: string;
    title: React.ReactNode;
    value: React.ReactNode;
    description: React.ReactNode;
  }[] = [
    {
      key: "budget-balance",
      title: (
        <div className="flex items-center">
          <Trans>Surplus/Deficit</Trans>
          <Tooltip
            text={
              <Trans>
                The difference between revenue and spending. A surplus indicates
                revenue exceeded spending.
              </Trans>
            }
          >
            <HelpIcon />
          </Tooltip>
        </div>
      ),
      value: budgetValue,
      description: <Trans>Balance for {jurisdiction.financialYear}</Trans>,
    },
    {
      key: "total-revenue",
      title: (
        <div className="flex items-center">
          <Trans>Total Revenue</Trans>
          <Tooltip
            text={
              <Trans>
                All revenue collected during the fiscal year, including taxes,
                transfers, and other sources.
              </Trans>
            }
          >
            <HelpIcon />
          </Tooltip>
        </div>
      ),
      value: formatBillions(totalRevenue),
      description: <Trans>Total revenue in {jurisdiction.financialYear}</Trans>,
    },
    {
      key: "total-spending",
      title: (
        <div className="flex items-center">
          <Trans>Total Spending</Trans>
          <Tooltip
            text={
              <Trans>
                All program and operating spending recorded for the fiscal year.
              </Trans>
            }
          >
            <HelpIcon />
          </Tooltip>
        </div>
      ),
      value: formatBillions(totalSpending),
      description: (
        <Trans>Total spending in {jurisdiction.financialYear}</Trans>
      ),
    },
  ];

  if (
    hasDebtData &&
    netDebtFormatted &&
    totalDebtFormatted &&
    interestOnDebtFormatted
  ) {
    financialStats.push(
      {
        key: "net-debt",
        title: (
          <div className="flex items-center">
            <Trans>Net Debt</Trans>
            <Tooltip
              text={
                <Trans>
                  Net Debt is what remains after subtracting financial assets
                  (like cash and investments) from the Total Debt. It represents
                  the debt that isn't immediately covered by liquid assets.
                </Trans>
              }
            >
              <HelpIcon />
            </Tooltip>
          </div>
        ),
        value: netDebtFormatted,
        description: (
          <Trans>As of fiscal year end {jurisdiction.financialYear}</Trans>
        ),
      },
      {
        key: "total-debt",
        title: (
          <div className="flex items-center">
            <Trans>Total Debt</Trans>
            <Tooltip
              text={
                <Trans>
                  Total Debt is the government's complete outstanding debt. This
                  is the figure on which interest payments are calculated.
                </Trans>
              }
            >
              <HelpIcon />
            </Tooltip>
          </div>
        ),
        value: totalDebtFormatted,
        description: (
          <Trans>As of fiscal year end {jurisdiction.financialYear}</Trans>
        ),
      },
      {
        key: "interest",
        title: (
          <div className="flex items-center">
            <Trans>Interest on Debt</Trans>
            <Tooltip
              text={
                <Trans>
                  Annual interest payments on outstanding debt. This represents
                  the cost of servicing the province's debt obligations.
                </Trans>
              }
            >
              <HelpIcon />
            </Tooltip>
          </div>
        ),
        value: interestOnDebtFormatted,
        description: (
          <Trans>
            Annual interest expense for {jurisdiction.financialYear}
          </Trans>
        ),
      },
    );
  }

  if (perCapitaSpending !== null) {
    financialStats.push({
      key: "per-capita-spending",
      title: (
        <div className="flex items-center">
          <Trans>Per Capita Spending</Trans>
          <Tooltip
            text={
              isMunicipal ? (
                <Trans>
                  Total spending divided by population. Useful for comparing
                  municipal efficiency across cities.
                </Trans>
              ) : (
                <Trans>
                  Total spending divided by population. Useful for comparing
                  government spending across jurisdictions.
                </Trans>
              )
            }
          >
            <HelpIcon />
          </Tooltip>
        </div>
      ),
      value: (
        <>
          {formatPerPerson(perCapitaSpending, lang)} <Trans>per resident</Trans>
        </>
      ),
      description: isMunicipal ? (
        <Trans>Annual municipal spending per {displayName} resident</Trans>
      ) : (
        <Trans>Annual government spending per {displayName} resident</Trans>
      ),
    });
  }

  if (propertyTaxPerCapita !== null) {
    financialStats.push({
      key: "property-tax-per-capita",
      title: (
        <div className="flex items-center">
          <Trans>Property Tax Per Capita</Trans>
          <Tooltip
            text={
              <Trans>
                Total property tax revenue divided by population. Primary
                revenue source for municipalities.
              </Trans>
            }
          >
            <HelpIcon />
          </Tooltip>
        </div>
      ),
      value: (
        <>
          {formatPerPerson(propertyTaxPerCapita, lang)}{" "}
          <Trans>per resident</Trans>
        </>
      ),
      description: (
        <Trans>Property tax revenue per {displayName} resident</Trans>
      ),
    });
  }

  const jurisdictionId = basePath.replace(/^\/(?:en|fr)\//, "");
  const primarySources =
    jurisdiction.sources && jurisdiction.sources.length > 0
      ? jurisdiction.sources
      : jurisdiction.source
        ? [
            {
              label: `${jurisdiction.name} (${jurisdiction.financialYear})`,
              url: jurisdiction.source,
            },
          ]
        : [];
  const citationBody = formatBudgetCitation(
    {
      name: jurisdiction.name,
      financialYear: jurisdiction.financialYear,
      spendingBillions: totalSpending,
      revenueBillions: totalRevenue,
      surplusDeficitBillions: budgetBalance,
      perCapitaSpendingCad: perCapitaSpending,
      sourceUrl: jurisdiction.source,
      sources: primarySources,
    },
    "",
    lang,
  );

  const yearBasePath = currentYear
    ? basePath.replace(new RegExp(`/${currentYear}$`), "")
    : null;

  return (
    <Page>
      <PageContent>
        <Section>
          <div className="flex flex-wrap items-baseline justify-between gap-4">
            <H1>
              <Trans>{displayName} Government Spending</Trans>
            </H1>
            {availableYears && availableYears.length > 1 && yearBasePath && (
              <nav
                aria-label="Fiscal year"
                className="flex items-center gap-1.5"
              >
                {availableYears.map((yr) => {
                  const isActive = yr === currentYear;
                  const fyLabel =
                    yr.length === 4 && !isMunicipal
                      ? `${Number(yr) - 1}-${yr.slice(2)}`
                      : yr;
                  return (
                    <a
                      key={yr}
                      href={`${yearBasePath}/${yr}`}
                      aria-current={isActive ? "page" : undefined}
                      className={
                        isActive
                          ? "border border-foreground bg-foreground px-3 py-1 font-mono text-sm text-linen-50"
                          : "border border-border px-3 py-1 font-mono text-sm text-charcoal-800 hover:border-foreground hover:bg-linen-50"
                      }
                    >
                      {fyLabel}
                    </a>
                  );
                })}
              </nav>
            )}
          </div>
          <ShareToolkit
            className="mt-4"
            compact
            sharePath={basePath}
            pngPath={budgetCardImagePath(jurisdictionId, lang, {
              download: true,
            })}
            embedPath={budgetEmbedPath(jurisdictionId, lang)}
            embedTitle={`${displayName} (${jurisdiction.financialYear}) | Canada Spends`}
            embedHeight={470}
            citationBody={citationBody}
          />
        </Section>
        <Section>
          <H2>
            <Trans>
              {displayName}'s Revenue and Spending in Financial Year{" "}
              {jurisdiction.financialYear}
            </Trans>
          </H2>
          {["Toronto", "Vancouver"].includes(jurisdiction.name) && (
            <P>
              <Trans>Numbers are reported on an accrual basis.</Trans>
            </P>
          )}
        </Section>
        <div className="sankey-chart-container relative overflow-hidden sm:(mr-0 ml-0) md:(min-h-[776px] min-w-[1280px] w-screen -ml-[50vw] -mr-[50vw] left-1/2 right-1/2)">
          <JurisdictionSankey
            data={sankey}
            jurisdictionSlug={jurisdiction.slug}
          />
          <div className="absolute bottom-3 left-6">
            <ExternalLink
              className="text-xs text-gray-400"
              href={
                jurisdiction.sources && jurisdiction.sources.length > 0
                  ? jurisdiction.sources[0].url
                  : jurisdiction.source
              }
            >
              <Trans>Source</Trans>
            </ExternalLink>
          </div>
          <div className="absolute top-0 left-0 w-[100vw] h-full  backdrop-blur-sm z-10 text-white md:hidden flex items-center justify-center">
            <ExternalLink
              className="rounded-md bg-primary px-3.5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-auburn-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              href={localizedPath(fullScreenPath, lang)}
            >
              <Trans>View this chart in full screen</Trans>
            </ExternalLink>
          </div>
        </div>
        <Section>
          <H2>
            <Trans>Financial Position {jurisdiction.financialYear}</Trans>
          </H2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {financialStats.map((stat) => (
              <StatBox
                key={stat.key}
                title={stat.title}
                value={stat.value}
                description={stat.description}
              />
            ))}
          </div>
        </Section>
        <Section>
          <H2>
            <Trans>{displayName} Government Workforce</Trans>
          </H2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {jurisdiction.totalEmployees != null && (
              <StatBox
                title={<Trans>Public Service Employees</Trans>}
                value={formatCount(jurisdiction.totalEmployees, lang)}
                description={<Trans>Estimated public service workforce</Trans>}
              />
            )}

            <StatBox
              title={<Trans>Ministries + Agencies</Trans>}
              value={formatCount(departments.length || ministriesCount, lang)}
              description={<Trans>Government organizations</Trans>}
            />
          </div>
          {jurisdiction.sources && jurisdiction.sources.length > 0 ? (
            <div className="text-sm mt-4">
              <span className="font-medium">
                <Trans>Sources:</Trans>
              </span>
              <ul className="mt-2 space-y-1">
                {jurisdiction.sources.map((src, idx) => (
                  <li key={idx}>
                    <ExternalLink href={src.url}>{src.label}</ExternalLink>
                    {src.scope && (
                      <span className="text-gray-500"> ({src.scope})</span>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <P className="text-sm mt-4">
              <Trans>Sources:</Trans>{" "}
              <ExternalLink href={jurisdiction.source}>
                <Trans>
                  Public Accounts of {displayName} FY{" "}
                  {jurisdiction.financialYear}
                </Trans>
              </ExternalLink>
            </P>
          )}
        </Section>
        {departments && departments.length > 0 && (
          <Section>
            <H2>
              <Trans>{displayName} Government Departments explained</Trans>
            </H2>
            <JurisdictionDepartmentList
              jurisdiction={jurisdiction}
              lang={lang}
              departments={departments}
              basePath={basePath}
            />
          </Section>
        )}
        {jurisdiction.methodology && (
          <Section>
            <H2>
              <Trans>Methodology</Trans>
            </H2>
            {jurisdiction.methodology.split("\n\n").map((paragraph, index) => (
              <P key={index}>
                {paragraph.match(/\*\*([^*]+)\*\*/) ||
                paragraph.match(/\[([^\]]+)\]\(([^)]+)\)/) ? (
                  <span
                    dangerouslySetInnerHTML={{
                      __html: paragraph
                        .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
                        .replace(
                          /\[([^\]]+)\]\(([^)]+)\)/g,
                          '<a href="$2" class="text-blue-500 underline hover:text-blue-600" target="_blank" rel="noopener noreferrer">$1</a>',
                        ),
                    }}
                  />
                ) : (
                  <Trans>{paragraph}</Trans>
                )}
              </P>
            ))}
          </Section>
        )}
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
              <InternalLink href="/contact" lang={lang}>
                here
              </InternalLink>
              . We appreciate it and will work to address them promptly.
            </Trans>
          </P>
        </Section>
        {jurisdiction.credits && (
          <Section className="text-center text-sm">
            <hr className="my-8"></hr>
            {jurisdiction.credits.split("\n\n").map((paragraph, index) => (
              <P key={index}>
                {paragraph.match(/\*\*([^*]+)\*\*/) ||
                paragraph.match(/\[([^\]]+)\]\(([^)]+)\)/) ? (
                  <span
                    dangerouslySetInnerHTML={{
                      __html: paragraph
                        .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
                        .replace(
                          /\[([^\]]+)\]\(([^)]+)\)/g,
                          '<a href="$2" class="text-blue-500 underline hover:text-blue-600" target="_blank" rel="noopener noreferrer">$1</a>',
                        ),
                    }}
                  />
                ) : (
                  <Trans>{paragraph}</Trans>
                )}
              </P>
            ))}
          </Section>
        )}
      </PageContent>
    </Page>
  );
}

const StatBox = ({
  title,
  value,
  description,
}: {
  title: React.ReactNode;
  value: React.ReactNode;
  description: React.ReactNode;
}) => (
  <div className="flex flex-col mr-8 mb-8">
    <div className="text-sm text-gray-600 mb-1">{title}</div>
    <div className="text-3xl font-bold mb-1">{value}</div>
    <div className="text-sm text-gray-600">{description}</div>
  </div>
);
