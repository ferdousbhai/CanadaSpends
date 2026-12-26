"use client";

import { useState } from "react";
import { Trans } from "@lingui/react/macro";
import {
  H1,
  H2,
  Intro,
  P,
  Page,
  PageContent,
  Section,
} from "@/components/Layout";
import { JurisdictionSankey } from "@/components/Sankey/JurisdictionSankey";
import { Tooltip } from "@/components/Tooltip";
import { ClaimsTable } from "./ClaimsTable";
import { FinancialPositionStats } from "./FinancialPositionStats";
import { FirstNationsNotes } from "./FirstNationsNotes";
import { FirstNationsYearSelector } from "./FirstNationsYearSelector";
import { formatFirstNationsCount, formatFirstNationsCurrency } from "./format";
import { RemunerationTable } from "./RemunerationTable";
import {
  FullReportLink,
  SourceDocumentIcon,
  SourceDocumentViewer,
} from "./SourceDocumentViewer";
import { translateDataLabel } from "@/lib/dataLabels";
import {
  statementOfOperationsToSankey,
  extractOperationsSummary,
} from "@/lib/supabase/sankey-transform";
import type { SankeyData } from "@/components/Sankey/SankeyChartD3";
import type {
  FirstNationInfo,
  Notes,
  Remuneration,
  StatementOfFinancialPosition,
  StatementOfOperations,
} from "@/lib/supabase/types";
import type { Claim } from "@/lib/supabase/claims";

interface FirstNationsPageContentProps {
  firstNation: FirstNationInfo;
  year: string;
  statementOfOperations: StatementOfOperations | null;
  statementOfFinancialPosition: StatementOfFinancialPosition | null;
  remuneration: Remuneration | null;
  notes: Notes | null;
  claims: Claim[];
  lang: string;
}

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

const ExternalLinkIcon = () => (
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
  >
    <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
    <polyline points="15 3 21 3 21 9" />
    <line x1="10" y1="14" x2="21" y2="3" />
  </svg>
);

function formatFiscalYear(year: string): string {
  const yearNum = parseInt(year, 10);
  if (isNaN(yearNum)) return year;

  // Fiscal year ends in March, so FY 2024 = April 2023 - March 2024
  const startYear = yearNum - 1;
  return `${startYear}-${String(yearNum).slice(-2)}`;
}

const PROVINCE_NAMES: Record<string, string> = {
  AB: "Alberta",
  BC: "British Columbia",
  MB: "Manitoba",
  NB: "New Brunswick",
  NL: "Newfoundland and Labrador",
  NS: "Nova Scotia",
  NT: "Northwest Territories",
  NU: "Nunavut",
  ON: "Ontario",
  PE: "Prince Edward Island",
  QC: "Quebec",
  SK: "Saskatchewan",
  YT: "Yukon",
};

function getProvinceName(code: string | undefined, lang: string): string {
  if (!code) return "Canada";
  const english = PROVINCE_NAMES[code.toUpperCase()] || code;
  return translateDataLabel(english, lang);
}

function buildSourceDocumentUrl(
  bcid: string,
  year: string,
  documentType: string,
): string {
  return `https://cdn.canadaspends.com/financial_statements/${bcid}/${year}/source/${documentType}.pdf`;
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

export function FirstNationsPageContent({
  firstNation,
  year,
  statementOfOperations,
  statementOfFinancialPosition,
  remuneration,
  notes,
  claims,
  lang,
}: FirstNationsPageContentProps) {
  const isFr = lang === "fr";
  const fiscalYear = formatFiscalYear(year);

  const [showOperationsPdf, setShowOperationsPdf] = useState(false);
  const [showPositionPdf, setShowPositionPdf] = useState(false);
  const [showRemunerationPdf, setShowRemunerationPdf] = useState(false);

  const operationsSourceUrl = statementOfOperations?.extraction_metadata
    ?.source_file
    ? `https://cdn.canadaspends.com/${statementOfOperations.extraction_metadata.source_file}`
    : null;
  const positionSourceUrl = statementOfFinancialPosition?.extraction_metadata
    ?.source_file
    ? `https://cdn.canadaspends.com/${statementOfFinancialPosition.extraction_metadata.source_file}`
    : null;
  const remunerationSourceUrl = buildSourceDocumentUrl(
    firstNation.bcid,
    year,
    "remuneration",
  );

  const parsedYear = parseInt(year, 10);
  const sankeyData: SankeyData | null = statementOfOperations
    ? statementOfOperationsToSankey(
        statementOfOperations,
        Number.isFinite(parsedYear) ? parsedYear : undefined,
      )
    : null;

  const financialStats: {
    key: string;
    title: React.ReactNode;
    value: React.ReactNode;
  }[] = [];

  if (statementOfOperations) {
    const summary = extractOperationsSummary(
      statementOfOperations,
      parseInt(year, 10),
    );

    const surplusLabel =
      summary.surplusDeficit >= 0
        ? isFr
          ? `${formatFirstNationsCurrency(summary.surplusDeficit, lang)} (excédent)`
          : `${formatFirstNationsCurrency(summary.surplusDeficit, lang)} surplus`
        : isFr
          ? `${formatFirstNationsCurrency(Math.abs(summary.surplusDeficit), lang)} (déficit)`
          : `${formatFirstNationsCurrency(Math.abs(summary.surplusDeficit), lang)} deficit`;

    financialStats.push(
      {
        key: "surplus-deficit",
        title: (
          <div className="flex items-center">
            <Trans>Surplus/Deficit</Trans>
            <Tooltip
              text={
                <Trans>
                  The difference between total revenue and total expenses. A
                  surplus indicates revenue exceeded expenses.
                </Trans>
              }
            >
              <HelpIcon />
            </Tooltip>
          </div>
        ),
        value: surplusLabel,
      },
      {
        key: "total-revenue",
        title: (
          <div className="flex items-center">
            <Trans>Total Revenue</Trans>
            <Tooltip
              text={
                <Trans>
                  All revenue collected during the fiscal year, including
                  transfers, own-source revenue, and other funding.
                </Trans>
              }
            >
              <HelpIcon />
            </Tooltip>
          </div>
        ),
        value: formatFirstNationsCurrency(summary.totalRevenue, lang),
      },
      {
        key: "total-expenses",
        title: (
          <div className="flex items-center">
            <Trans>Total Expenses</Trans>
            <Tooltip
              text={
                <Trans>
                  All expenses incurred during the fiscal year including program
                  delivery, administration, and capital costs.
                </Trans>
              }
            >
              <HelpIcon />
            </Tooltip>
          </div>
        ),
        value: formatFirstNationsCurrency(summary.totalExpenses, lang),
      },
    );
  }

  const provinceDisplay = getProvinceName(firstNation.province, lang);
  const operationsDocLabel = isFr
    ? "État des résultats"
    : "Statement of Operations";
  const positionDocLabel = isFr
    ? "État de la situation financière"
    : "Statement of Financial Position";
  const remunerationDocLabel = isFr
    ? "Annexe de la rémunération"
    : "Remuneration Schedule";

  return (
    <Page>
      <PageContent>
        <Section>
          <div className="flex flex-wrap items-baseline justify-between gap-4">
            <H1>{firstNation.name}</H1>
            <FirstNationsYearSelector
              bcid={firstNation.bcid}
              currentYear={year}
              availableYears={firstNation.availableYears}
              lang={lang}
            />
          </div>
          <Intro>
            {isFr ? (
              <>
                Données financières de {firstNation.name} ({provinceDisplay})
                pour l&apos;exercice {fiscalYear}
                {firstNation.populationRegistered != null &&
                  firstNation.populationOnReserve != null && (
                    <>
                      {" "}
                      — population inscrite de{" "}
                      {formatFirstNationsCount(
                        firstNation.populationRegistered,
                        lang,
                      )}{" "}
                      et population dans la réserve de{" "}
                      {formatFirstNationsCount(
                        firstNation.populationOnReserve,
                        lang,
                      )}
                    </>
                  )}
                . Les renseignements proviennent des rapports annuels publiés en
                vertu de la Loi sur la transparence financière des Premières
                Nations.
              </>
            ) : (
              <>
                Financial data for {firstNation.name} for fiscal year{" "}
                {fiscalYear}. {firstNation.name} is a First Nation in{" "}
                {provinceDisplay}
                {firstNation.populationRegistered != null &&
                  firstNation.populationOnReserve != null && (
                    <>
                      {" "}
                      with a registered population of{" "}
                      {formatFirstNationsCount(
                        firstNation.populationRegistered,
                        lang,
                      )}{" "}
                      and an on-reserve population of{" "}
                      {formatFirstNationsCount(
                        firstNation.populationOnReserve,
                        lang,
                      )}
                    </>
                  )}
                . Information is extracted from publicly available annual
                reports published under the First Nations Financial Transparency
                Act.
              </>
            )}
          </Intro>
        </Section>

        {/* Statement of Operations - Sankey Chart */}
        {sankeyData && sankeyData.total > 0 && (
          <>
            <Section>
              <H2>
                <span className="inline-flex items-center">
                  <Trans>Revenue and Expenses FY {fiscalYear}</Trans>
                  <SourceDocumentIcon
                    sourceUrl={operationsSourceUrl}
                    documentType={operationsDocLabel}
                    isOpen={showOperationsPdf}
                    onToggle={() => setShowOperationsPdf(!showOperationsPdf)}
                  />
                </span>
              </H2>
              <P>
                <Trans>
                  Visual breakdown of {firstNation.name}&apos;s revenue sources
                  and how funds were spent during fiscal year {fiscalYear}.
                </Trans>
              </P>
              <SourceDocumentViewer
                sourceUrl={operationsSourceUrl}
                documentType={operationsDocLabel}
                isOpen={showOperationsPdf}
              />
            </Section>
            <div className="sankey-chart-container relative overflow-hidden sm:mx-0 md:min-h-[776px] md:min-w-[1280px] md:w-screen md:-ml-[50vw] md:-mr-[50vw] md:left-1/2 md:right-1/2">
              <JurisdictionSankey data={sankeyData} amountScalingFactor={1} />
            </div>
          </>
        )}

        {/* Financial Summary Stats */}
        {financialStats.length > 0 && (
          <Section>
            <H2>
              <Trans>Financial Summary FY {fiscalYear}</Trans>
            </H2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {financialStats.map((stat) => (
                <StatBox key={stat.key} title={stat.title} value={stat.value} />
              ))}
            </div>
          </Section>
        )}

        {/* Statement of Financial Position */}
        {statementOfFinancialPosition && (
          <Section>
            <H2>
              <span className="inline-flex items-center">
                <Trans>Statement of Financial Position</Trans>
                <SourceDocumentIcon
                  sourceUrl={positionSourceUrl}
                  documentType={positionDocLabel}
                  isOpen={showPositionPdf}
                  onToggle={() => setShowPositionPdf(!showPositionPdf)}
                />
              </span>
            </H2>
            <P>
              <Trans>
                Assets, liabilities, and net financial position as of the end of
                fiscal year {fiscalYear}.
              </Trans>
            </P>
            <SourceDocumentViewer
              sourceUrl={positionSourceUrl}
              documentType={positionDocLabel}
              isOpen={showPositionPdf}
            />
            <FinancialPositionStats
              data={statementOfFinancialPosition}
              fiscalYear={fiscalYear}
              lang={lang}
            />
          </Section>
        )}

        {/* Land Claims */}
        {claims && claims.length > 0 && (
          <Section>
            <H2>
              <span className="inline-flex items-center gap-2">
                <Trans>Land Claims</Trans>
                <a
                  href="https://services.aadnc-aandc.gc.ca/SCBRI_E/Main/ReportingCentre/External/externalreporting.aspx"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-gray-500 hover:text-gray-700"
                  title={
                    isFr ? "Voir la source des données" : "View data source"
                  }
                >
                  <ExternalLinkIcon />
                </a>
              </span>
            </H2>
            <P>
              <Trans>
                Historical and ongoing land claims involving {firstNation.name}.
              </Trans>
            </P>
            <ClaimsTable claims={claims} lang={lang} />
          </Section>
        )}

        {/* Remuneration */}
        {remuneration &&
          remuneration.entries &&
          remuneration.entries.length > 0 && (
            <Section className="scroll-mt-4" id="remuneration">
              <H2>
                <span className="inline-flex items-center">
                  <Trans>Remuneration and Expenses</Trans>
                  <SourceDocumentIcon
                    sourceUrl={remunerationSourceUrl}
                    documentType={remunerationDocLabel}
                    isOpen={showRemunerationPdf}
                    onToggle={() =>
                      setShowRemunerationPdf(!showRemunerationPdf)
                    }
                  />
                </span>
              </H2>
              <P>
                <Trans>
                  Salaries, honoraria, travel, and other expenses paid to
                  elected officials and senior employees during fiscal year{" "}
                  {fiscalYear}.
                </Trans>
              </P>
              <SourceDocumentViewer
                sourceUrl={remunerationSourceUrl}
                documentType={remunerationDocLabel}
                isOpen={showRemunerationPdf}
              />
              <RemunerationTable data={remuneration} lang={lang} />
            </Section>
          )}

        {/* Notes */}
        {notes && notes.notes && notes.notes.length > 0 && (
          <Section>
            <H2>
              <Trans>Notes to Financial Statements</Trans>
            </H2>
            <FirstNationsNotes data={notes} />
          </Section>
        )}

        {/* Sources */}
        <Section>
          <H2>
            <Trans>Sources</Trans>
          </H2>
          <P>
            <Trans>
              Financial data is sourced from annual reports published under the
              First Nations Financial Transparency Act (FNFTA). Data is
              extracted using automated processes and may contain errors. If you
              notice any issues, please contact us.
            </Trans>
          </P>
          <div className="mt-4">
            <FullReportLink
              sourceUrl={buildSourceDocumentUrl(
                firstNation.bcid,
                year,
                "financial_statement",
              )}
            />
          </div>
        </Section>
      </PageContent>
    </Page>
  );
}
