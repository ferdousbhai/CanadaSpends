import { JurisdictionDepartmentList } from "@/components/DepartmentList";
import {
  ExternalLink,
  H1,
  H2,
  P,
  Page,
  PageContent,
  Section,
} from "@/components/Layout";
import { JurisdictionSankey } from "@/components/Sankey/JurisdictionSankey";
import { ShareToolkit } from "@/components/ShareToolkit";
import { Tooltip } from "@/components/Tooltip";
import { Jurisdiction, Department } from "@/lib/jurisdictions";
import type {
  SankeyData,
  SankeyNode as D3SankeyNode,
} from "@/components/Sankey/SankeyChartD3";
import {
  isTerritorySlug,
  STATCAN_POPULATION_FALLBACK,
} from "@/lib/budgets/schema";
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

function localizeSankeyNode(node: D3SankeyNode, lang: string): D3SankeyNode {
  const rawName = (node.displayName || node.name || "").trim();
  let translated = rawName;
  if (lang === "fr" && rawName) {
    if (rawName === "Revenue") translated = "Revenus";
    else if (rawName === "Spending") translated = "Dépenses";
    else translated = translateDataLabel(rawName, lang);
  }
  return {
    ...node,
    displayName: translated,
    ...(node.name ? { name: translated } : {}),
    ...(node.children
      ? {
          children: node.children.map((child) =>
            localizeSankeyNode(child, lang),
          ),
        }
      : {}),
  };
}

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
  const isFr = lang === "fr";
  const ministriesArray = (jurisdiction as { ministries?: unknown[] })
    .ministries;
  const ministriesCount = Array.isArray(ministriesArray)
    ? ministriesArray.length
    : 0;

  const displayName = translateDataLabel(jurisdiction.name, lang);
  const formatBillions = (value: number) =>
    formatBudgetAmount(value, lang).replace(".00B", "B");

  const netDebtFormatted =
    typeof jurisdiction.netDebt === "number"
      ? formatBillions(jurisdiction.netDebt)
      : null;
  const totalDebtFormatted =
    typeof jurisdiction.totalDebt === "number"
      ? formatBillions(jurisdiction.totalDebt)
      : null;
  const interestOnDebtFormatted =
    typeof jurisdiction.debtInterest === "number"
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
  const isMunicipal = basePath.includes("/municipal/");
  const isTerritory = !isMunicipal && isTerritorySlug(jurisdiction.slug);
  const fallbackKey = `${isMunicipal ? "municipal" : "provincial"}:${jurisdiction.slug}`;
  const population =
    (jurisdiction as { population?: number | null }).population ??
    (sankey as { population?: number | null }).population ??
    STATCAN_POPULATION_FALLBACK[fallbackKey] ??
    null;

  const perCapitaSpending = population
    ? Math.round((totalSpending * 1_000_000_000) / population)
    : null;

  const summaryPropertyTax = (
    jurisdiction as { propertyTaxRevenue?: number | null }
  ).propertyTaxRevenue;
  const revenueRoot = sankey.revenue_data as SankeyNode | undefined;
  const propertyTaxNode =
    isMunicipal &&
    !(typeof summaryPropertyTax === "number" && summaryPropertyTax > 0)
      ? revenueRoot?.children?.find((child) => {
          const lower = child.name.toLowerCase();
          return (
            lower.includes("property tax") ||
            lower.includes("municipal tax") ||
            lower.includes("taxes collected for municipal") ||
            lower.includes("taxation")
          );
        })
      : undefined;
  const propertyTaxTotal = isMunicipal
    ? typeof summaryPropertyTax === "number" && summaryPropertyTax > 0
      ? summaryPropertyTax
      : propertyTaxNode
        ? sumNode(propertyTaxNode)
        : null
    : null;
  const propertyTaxPerCapita =
    population && propertyTaxTotal !== null && propertyTaxTotal > 0
      ? Math.round((propertyTaxTotal * 1_000_000_000) / population)
      : null;

  const localizedSankey: SankeyData = isFr
    ? {
        ...sankey,
        revenue_data: localizeSankeyNode(sankey.revenue_data, lang),
        spending_data: localizeSankeyNode(sankey.spending_data, lang),
      }
    : sankey;

  const balanceAmount = formatBillions(Math.abs(budgetBalance));
  const budgetValue =
    budgetBalance >= 0 ? (
      <Trans>{balanceAmount} surplus</Trans>
    ) : (
      <Trans>{balanceAmount} deficit</Trans>
    );

  const debtServiceTooltip = isMunicipal ? (
    isFr ? (
      "Paiements d'intérêts annuels sur la dette en cours. Représente le coût du service de la dette municipale."
    ) : (
      "Annual interest payments on outstanding debt. Represents the cost of servicing the city's debt obligations."
    )
  ) : isTerritory ? (
    isFr ? (
      "Paiements d'intérêts annuels sur la dette en cours. Représente le coût du service de la dette du territoire."
    ) : (
      "Annual interest payments on outstanding debt. Represents the cost of servicing the territory's debt obligations."
    )
  ) : (
    <Trans>
      Annual interest payments on outstanding debt. This represents the cost of
      servicing the province's debt obligations.
    </Trans>
  );

  const financialStats: {
    key: string;
    title: React.ReactNode;
    value: React.ReactNode;
    description?: React.ReactNode;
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
    },
  ];

  if (netDebtFormatted) {
    financialStats.push({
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
    });
  }

  if (totalDebtFormatted) {
    financialStats.push({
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
    });
  }

  if (interestOnDebtFormatted) {
    financialStats.push({
      key: "interest",
      title: (
        <div className="flex items-center">
          <Trans>Interest on Debt</Trans>
          <Tooltip text={debtServiceTooltip}>
            <HelpIcon />
          </Tooltip>
        </div>
      ),
      value: interestOnDebtFormatted,
    });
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
                isFr ? (
                  "Dépenses totales divisées par la population. Les comparaisons entre villes varient selon les services fournis (transport en commun, police, taxes scolaires provinciales)."
                ) : (
                  "Total spending divided by population. Direct comparisons vary across cities depending on local service mandates (such as transit, policing, or pass-through school taxes)."
                )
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
  const usesSplitFiscalYear =
    !isMunicipal || /^\d{4}-\d{2}$/.test(jurisdiction.financialYear);
  const sankeySourceUrl =
    jurisdiction.sources && jurisdiction.sources.length > 0
      ? jurisdiction.sources[0].url
      : jurisdiction.source;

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
                aria-label={isFr ? "Exercice financier" : "Fiscal year"}
                className="flex items-center gap-1.5"
              >
                {availableYears.map((yr) => {
                  const isActive = yr === currentYear;
                  const fyLabel =
                    yr.length === 4 && usesSplitFiscalYear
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
        </Section>
        <div className="sankey-chart-container relative overflow-hidden sm:mx-0 md:min-h-[776px] md:min-w-[1280px] md:w-screen md:-ml-[50vw] md:-mr-[50vw] md:left-1/2 md:right-1/2">
          <JurisdictionSankey
            data={localizedSankey}
            jurisdictionSlug={jurisdiction.slug}
          />
          <div className="px-6 py-2.5 border-t border-linen-100/10">
            <a
              className="text-xs underline text-linen-100/75 hover:text-white"
              href={sankeySourceUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              <Trans>Source</Trans>
            </a>
          </div>
          <div className="absolute top-0 left-0 w-[100vw] h-full backdrop-blur-sm z-10 text-white md:hidden flex items-center justify-center">
            <a
              className="rounded-md bg-primary px-3.5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-auburn-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              href={localizedPath(fullScreenPath, lang)}
            >
              <Trans>View this chart in full screen</Trans>
            </a>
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
              />
            )}

            <StatBox
              title={<Trans>Ministries + Agencies</Trans>}
              value={formatCount(departments.length || ministriesCount, lang)}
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
                  paragraph
                )}
              </P>
            ))}
          </Section>
        )}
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
                  paragraph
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
  description?: React.ReactNode;
}) => (
  <div className="flex flex-col mr-8 mb-8">
    <div className="text-sm text-gray-600 mb-1">{title}</div>
    <div className="text-3xl font-bold mb-1">{value}</div>
    {description && <div className="text-sm text-gray-600">{description}</div>}
  </div>
);
