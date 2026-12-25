import { notFound } from "next/navigation";
import { Trans, useLingui } from "@lingui/react/macro";
import { initLingui } from "@/initLingui";
import { formatSignedCurrency } from "@/components/search/insights";
import { decodeHtmlEntities } from "@/lib/htmlEntities";
import {
  findFederalRecordByKey,
  type FederalSpendingRecord,
} from "@/lib/typesense";
import { DetailsPage } from "./DetailsPage";
import { ContractsOver10k } from "./Contracts";
import { generateMetadata } from "./metadata";

interface Props {
  id: string;
  database: string;
  lang: string;
}

const BASE = "https://api.canadasbuilding.com/canada-spends";

function jsonFetcher(url: string) {
  return fetch(url, {
    cache: "no-store",
    signal: AbortSignal.timeout(4000),
  })
    .then((res) => (res.ok ? res.json() : null))
    .catch(() => null);
}

function TypesenseFallbackDetails({
  record,
  typeLabel,
  database,
  lang,
}: {
  record: FederalSpendingRecord;
  typeLabel: string;
  database: string;
  lang: string;
}) {
  const location =
    [record.city, record.province, record.country].filter(Boolean).join(", ") ||
    "—";

  return (
    <DetailsPage
      fiscal_year={record.fiscal_year || "—"}
      title={record.program || record.award_type || "—"}
      source_url={record.source_url || ""}
      recipient={record.recipient || "—"}
      award_amount={record.amount || 0}
      program={record.program || "—"}
      type={typeLabel}
      summary={(record.description || "").replace(/\\n/g, "\n\n")}
      database={database}
      lang={lang}
    >
      <Detail label={<Trans>Department</Trans>} value={record.payer} />
      <Detail label={<Trans>Program</Trans>} value={record.program} />
      <Detail label={<Trans>Fiscal Year</Trans>} value={record.fiscal_year} />
      <Detail label={<Trans>Type</Trans>} value={record.award_type} />
      <Detail label={<Trans>Recipient</Trans>} value={record.recipient} />
      <Detail label={<Trans>Location</Trans>} value={location} />
      <Detail
        label={<Trans>Amount</Trans>}
        value={formatSignedCurrency(Number(record.amount), lang)}
      />
    </DetailsPage>
  );
}

export { generateMetadata };

export default async function Page({
  params,
}: {
  params: Promise<{ id: string; database: string; lang: string }>;
}) {
  const { id, database, lang } = await params;
  initLingui(lang);

  const componentMap: Record<string, React.ComponentType<Props>> = {
    "contracts-over-10k": ContractsOver10k,
    cihr_grants: CIHRGrants,
    nserc_grants: NSERCGrants,
    sshrc_grants: SSHRCGrants,
    global_affairs_grants: GlobalAffairsGrants,
    transfers: Transfers,
  };

  const Component = componentMap[database];
  if (!Component) {
    console.warn(
      `No component found for database type: ${database}. Displaying 404.`,
    );
    return notFound();
  }

  return <Component id={id} database={database} lang={lang} />;
}

async function NSERCGrants({ id, database, lang }: Props) {
  initLingui(lang);
  // eslint-disable-next-line react-hooks/rules-of-hooks
  const { t } = useLingui();
  const url = `${BASE}/nserc_grants/${id}.json?_shape=array`;
  const data = await jsonFetcher(url);
  if (!data || data.length === 0) {
    const fallback = await findFederalRecordByKey(database, id);
    if (!fallback) return notFound();
    return (
      <TypesenseFallbackDetails
        record={fallback}
        typeLabel={t`NSERC Research Grants`}
        database={database}
        lang={lang}
      />
    );
  }
  const grant = data[0];

  return (
    <DetailsPage
      fiscal_year={grant.fiscal_year}
      title={grant.title}
      source_url={grant.source_url}
      recipient={grant.institution}
      award_amount={grant.award_amount}
      program={grant.program}
      type={t`NSERC Research Grants`}
      summary={grant.award_summary}
      database={database}
      lang={lang}
    >
      <Detail label={<Trans>Awarded</Trans>} value={grant.competition_year} />
      <Detail label={<Trans>Installment</Trans>} value={grant.installment} />
      <Detail
        label={<Trans>Principal Investigator</Trans>}
        value={grant.project_lead_name}
      />
      <Detail label={<Trans>Institution</Trans>} value={grant.institution} />
      <Detail label={<Trans>Department</Trans>} value={grant.department} />
      <Detail label={<Trans>Province</Trans>} value={grant.province} />
      <Detail
        label={<Trans>Competition Year</Trans>}
        value={grant.competition_year}
      />
      <Detail label={<Trans>Fiscal Year</Trans>} value={grant.fiscal_year} />
      <Detail
        label={<Trans>Selection Committee</Trans>}
        value={grant.selection_committee}
      />
      <Detail
        label={<Trans>Research Subject</Trans>}
        value={grant.research_subject}
      />
      <Detail
        label={<Trans>Application ID</Trans>}
        value={grant.application_id}
      />
    </DetailsPage>
  );
}

async function CIHRGrants({ id, database, lang }: Props) {
  initLingui(lang);
  // eslint-disable-next-line react-hooks/rules-of-hooks
  const { t } = useLingui();
  const url = `${BASE}/cihr_grants/${id}.json?_shape=array`;
  const data = await jsonFetcher(url);
  if (!data || data.length === 0) {
    const fallback = await findFederalRecordByKey(database, id);
    if (!fallback) return notFound();
    return (
      <TypesenseFallbackDetails
        record={fallback}
        typeLabel={t`CIHR Research Grant`}
        database={database}
        lang={lang}
      />
    );
  }
  const grant = data[0];

  return (
    <DetailsPage
      fiscal_year={grant.competition_year.slice(0, 4)}
      title={grant.title}
      source_url={grant.source_url}
      recipient={grant.institution}
      award_amount={grant.award_amount}
      program={grant.program}
      type={t`CIHR Research Grant`}
      summary={grant.abstract?.replaceAll("\n", "\n\n")}
      keywords={(grant.keywords ?? "").split(";")}
      database={database}
      lang={lang}
    >
      <Detail
        label={<Trans>Principal Investigator</Trans>}
        value={grant.project_lead_name}
      />
      <Detail label={<Trans>Institution</Trans>} value={grant.institution} />
      <Detail label={<Trans>Province</Trans>} value={grant.province} />
      <Detail label={<Trans>Duration</Trans>} value={grant.duration} />
      <Detail
        label={<Trans>Competition Year</Trans>}
        value={grant.competition_year}
      />
      <Detail label={<Trans>Program Type</Trans>} value={grant.program_type} />
      <Detail label={<Trans>Theme</Trans>} value={grant.theme} />
      <Detail
        label={<Trans>Research Subject</Trans>}
        value={grant.research_subject}
      />
      <Detail label={<Trans>External ID</Trans>} value={grant.external_id} />
    </DetailsPage>
  );
}

async function SSHRCGrants({ id, database, lang }: Props) {
  initLingui(lang);
  // eslint-disable-next-line react-hooks/rules-of-hooks
  const { t } = useLingui();
  const url = `${BASE}/sshrc_grants/${id}.json?_shape=array`;
  const data = await jsonFetcher(url);
  if (!data || data.length === 0) {
    const fallback = await findFederalRecordByKey(database, id);
    if (!fallback) return notFound();
    return (
      <TypesenseFallbackDetails
        record={fallback}
        typeLabel={t`SSHRC Research Grant`}
        database={database}
        lang={lang}
      />
    );
  }
  const grant = data[0];

  return (
    <DetailsPage
      fiscal_year={grant.fiscal_year}
      title={grant.title}
      source_url={grant.source_url}
      recipient={grant.applicant}
      award_amount={grant.amount}
      program={grant.program}
      type={t`SSHRC Research Grant`}
      summary=""
      keywords={(grant.keywords ?? "")
        .replaceAll('["', "")
        .replaceAll('"]', "")
        .split("\\n")}
      database={database}
      lang={lang}
    >
      <Detail
        label={<Trans>Principal Applicant</Trans>}
        value={grant.applicant}
      />
      <Detail label={<Trans>Organization</Trans>} value={grant.organization} />
      <Detail
        label={<Trans>Co-Applicant(s)</Trans>}
        value={grant.co_applicant}
      />
      <Detail
        label={<Trans>Competition Year</Trans>}
        value={grant.competition_year}
      />
      <Detail label={<Trans>Fiscal Year</Trans>} value={grant.fiscal_year} />
      <Detail label={<Trans>Discipline</Trans>} value={grant.discipline} />
      <Detail
        label={<Trans>Area of Research</Trans>}
        value={grant.area_of_research}
      />
    </DetailsPage>
  );
}

async function GlobalAffairsGrants({ id, database, lang }: Props) {
  initLingui(lang);
  // eslint-disable-next-line react-hooks/rules-of-hooks
  const { t } = useLingui();
  const url = `${BASE}/global_affairs_grants/${id}.json?_shape=array`;
  const data = await jsonFetcher(url);
  if (!data || data.length === 0) {
    const fallback = await findFederalRecordByKey(database, id);
    if (!fallback) return notFound();
    return (
      <TypesenseFallbackDetails
        record={fallback}
        typeLabel={t`Global Affairs Grant`}
        database={database}
        lang={lang}
      />
    );
  }
  const grant = data[0];

  let dacSectors: string[] = [];
  try {
    if (grant.DACSectors) {
      const parsed = JSON.parse(grant.DACSectors);
      dacSectors = Array.isArray(parsed) ? parsed : [];
    }
  } catch {
    dacSectors = grant.DACSectors ? [grant.DACSectors] : [];
  }

  let policyMarkers: string[] = [];
  try {
    if (grant.policyMarkers) {
      const parsed = JSON.parse(grant.policyMarkers);
      policyMarkers = Array.isArray(parsed) ? parsed : [];
    }
  } catch {
    policyMarkers = grant.policyMarkers ? [grant.policyMarkers] : [];
  }

  const keywords = [...dacSectors, ...policyMarkers];
  const dateLocale = lang === "fr" ? "fr-CA" : "en-CA";

  return (
    <DetailsPage
      fiscal_year={new Date(grant.start).getFullYear().toString()}
      title={grant.title}
      source_url={grant.source_url || ""}
      recipient={grant.executingAgencyPartner || ""}
      award_amount={parseFloat(grant.maximumContribution)}
      program={grant.programName || ""}
      type={t`Global Affairs Grant`}
      summary={grant.description}
      keywords={keywords}
      database={database}
      lang={lang}
    >
      <Detail
        label={<Trans>Project Number</Trans>}
        value={grant.projectNumber}
      />
      <Detail label={<Trans>Status</Trans>} value={grant.status} />
      <Detail
        label={<Trans>Start Date</Trans>}
        value={new Date(grant.start).toLocaleDateString(dateLocale)}
      />
      <Detail
        label={<Trans>End Date</Trans>}
        value={new Date(grant.end).toLocaleDateString(dateLocale)}
      />
      <Detail label={<Trans>Countries</Trans>} value={grant.countries} />
      <Detail
        label={<Trans>Executing Agency/Partner</Trans>}
        value={grant.executingAgencyPartner}
      />
      <Detail
        label={<Trans>Maximum Contribution</Trans>}
        value={formatSignedCurrency(
          parseFloat(grant.maximumContribution),
          lang,
        )}
      />
      <Detail
        label={<Trans>Contributing Organization</Trans>}
        value={grant.ContributingOrganization}
      />
      <Detail
        className="col-span-full"
        label={<Trans>Expected Results</Trans>}
        value={grant.expectedResults}
      />
      <Detail
        className="col-span-full"
        label={<Trans>Results Achieved</Trans>}
        value={grant.resultsAchieved}
      />
      <Detail label={<Trans>Aid Type</Trans>} value={grant.aidType} />
      <Detail
        label={<Trans>Collaboration Type</Trans>}
        value={grant.collaborationType}
      />
      <Detail label={<Trans>Finance Type</Trans>} value={grant.financeType} />
      <Detail
        label={<Trans>Reporting Organization</Trans>}
        value={grant.reportingOrganisation}
      />
      <Detail label={<Trans>Program Name</Trans>} value={grant.programName} />
      <Detail
        label={<Trans>Selection Mechanism</Trans>}
        value={grant.selectionMechanism}
      />
      <Detail
        label={<Trans>Regions</Trans>}
        value={grant.regions?.replace(/[[\]"]/g, "")}
      />
    </DetailsPage>
  );
}

async function Transfers({ id, database, lang }: Props) {
  initLingui(lang);
  // eslint-disable-next-line react-hooks/rules-of-hooks
  const { t } = useLingui();
  const url = `${BASE}/transfers/${id}.json?_shape=array`;
  const data = await jsonFetcher(url);
  if (!data || data.length === 0) {
    const fallback = await findFederalRecordByKey(database, id);
    if (!fallback) return notFound();
    return (
      <TypesenseFallbackDetails
        record={fallback}
        typeLabel={t`Federal Transfer`}
        database={database}
        lang={lang}
      />
    );
  }
  const transfer = data[0];

  const isFr = lang === "fr";
  const fiscalYear = transfer.FSCL_YR || "—";
  const ministry = isFr
    ? transfer.MINF || transfer.MINE || transfer.MINC || "—"
    : transfer.MINE || transfer.MINC || transfer.MINF || "—";
  const recipient = isFr
    ? transfer.RCPNT_NML_FR_DESC || transfer.RCPNT_NML_EN_DESC || "—"
    : transfer.RCPNT_NML_EN_DESC || "—";
  const department = isFr
    ? transfer.DEPT_FR_DESC || transfer.DEPT_EN_DESC || "—"
    : transfer.DEPT_EN_DESC || "—";
  const recipientClass = isFr
    ? transfer.RCPNT_CLS_FR_DESC || transfer.RCPNT_CLS_EN_DESC || "—"
    : transfer.RCPNT_CLS_EN_DESC || "—";
  const amount = transfer.AGRG_PYMT_AMT || 0;
  const location =
    [
      isFr ? transfer.CTY_FR_NM || transfer.CTY_EN_NM : transfer.CTY_EN_NM,
      isFr ? transfer.PROVTER_FR || transfer.PROVTER_EN : transfer.PROVTER_EN,
      isFr
        ? transfer.CNTRY_FR_NM || transfer.CNTRY_EN_NM
        : transfer.CNTRY_EN_NM,
    ]
      .filter(Boolean)
      .join(", ") || "—";

  const datasetPageUrl = isFr
    ? "https://ouvert.canada.ca/data/fr/dataset/69bdc3eb-e919-4854-bc52-a435a3e19092"
    : "https://open.canada.ca/data/en/dataset/69bdc3eb-e919-4854-bc52-a435a3e19092";

  return (
    <DetailsPage
      fiscal_year={fiscalYear}
      title={recipientClass}
      source_url={datasetPageUrl}
      recipient={recipient}
      award_amount={amount}
      program={department}
      type={t`Federal Transfer`}
      summary=""
      database={database}
      lang={lang}
    >
      <Detail label={<Trans>Department</Trans>} value={department} />
      <Detail label={<Trans>Ministry</Trans>} value={ministry} />
      <Detail label={<Trans>Fiscal Year</Trans>} value={fiscalYear} />
      <Detail label={<Trans>Recipient Class</Trans>} value={recipientClass} />
      <Detail label={<Trans>Recipient</Trans>} value={recipient} />
      <Detail label={<Trans>Location</Trans>} value={location} />
      <Detail
        label={<Trans>Payment Amount</Trans>}
        value={formatSignedCurrency(Number(amount), lang)}
      />
    </DetailsPage>
  );
}

function Detail({
  label,
  value,
  className,
}: {
  label: React.ReactNode;
  value: unknown;
  className?: string;
}) {
  const display =
    typeof value === "string"
      ? decodeHtmlEntities(value) || "—"
      : String(value || "—");
  return (
    <div className={className}>
      <div className="font-bold text-foreground">{label}</div>
      <div className="text-foreground-muted">{display}</div>
    </div>
  );
}
