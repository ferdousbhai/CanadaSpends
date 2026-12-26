import type { Metadata } from "next";
import { headers } from "next/headers";
import { decodeHtmlEntities } from "@/lib/htmlEntities";
import { resolveOriginFromHeaders } from "@/lib/siteUrl";
import { findFederalRecordByKey } from "@/lib/typesense";
import { generateHreflangAlternates } from "@/lib/utils";

const BASE = "https://api.canadasbuilding.com/canada-spends";

const ALLOWED_DATABASES: ReadonlySet<string> = new Set([
  "contracts-over-10k",
  "cihr_grants",
  "nserc_grants",
  "sshrc_grants",
  "global_affairs_grants",
  "transfers",
]);

type DatasetteRecord = Record<string, unknown>;

async function fetchDatasetteRows(
  url: string,
): Promise<DatasetteRecord[] | null> {
  try {
    const res = await fetch(url, {
      cache: "no-store",
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) return null;
    const data: unknown = await res.json();
    return Array.isArray(data) ? (data as DatasetteRecord[]) : null;
  } catch {
    return null;
  }
}

function asString(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function asNumber(value: unknown): number {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string") {
    const parsed = Number.parseFloat(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return 0;
}

function formatCurrency(value: number, lang: string): string {
  return new Intl.NumberFormat(lang === "fr" ? "fr-CA" : "en-CA", {
    style: "currency",
    currency: "CAD",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(value);
}

function optimizeTitle(baseTitle: string, suffix = " | Canada Spends"): string {
  const title = baseTitle + suffix;

  if (title.length > 70) {
    const maxBaseLength = 70 - suffix.length;
    if (maxBaseLength > 3) {
      return baseTitle.substring(0, maxBaseLength - 3) + "..." + suffix;
    }
    return baseTitle.substring(0, 67) + "...";
  }

  return title;
}

function appendTruncatedSnippet(description: string, snippet: string): string {
  if (!snippet || description.length >= 100) return description;
  const availableSpace = 155 - description.length - 3;
  if (availableSpace <= 3) return description;
  const truncated =
    snippet.length > availableSpace
      ? snippet.substring(0, availableSpace).trim() + "..."
      : snippet;
  return `${description}. ${truncated}`;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string; database: string; lang: string }>;
}): Promise<Metadata> {
  const { id, database, lang } = await params;
  const isFr = lang === "fr";
  const origin = resolveOriginFromHeaders(await headers());
  const defaultOgImage = `${origin}/${isFr ? "fr" : "en"}/og/budget`;
  const alternates = generateHreflangAlternates(
    lang,
    "/search/[database]/[id]",
    {
      database,
      id,
    },
  );

  if (!ALLOWED_DATABASES.has(database)) {
    return {
      title: isFr
        ? "Dossier introuvable | Canada Spends"
        : "Record Not Found | Canada Spends",
      robots: { index: false, follow: false },
    };
  }

  const url = `${BASE}/${encodeURIComponent(database)}/${encodeURIComponent(id)}.json?_shape=array`;
  const data = await fetchDatasetteRows(url);

  if (!data || data.length === 0) {
    const fallback = await findFederalRecordByKey(database, id);
    if (fallback) {
      const recipient =
        fallback.recipient ||
        (isFr ? "Dossier de dépenses fédérales" : "Federal Spending Record");
      const amount = formatCurrency(fallback.amount || 0, lang);
      const baseTitle = `${recipient} - ${amount}${fallback.fiscal_year ? ` (${fallback.fiscal_year})` : ""}`;
      const title = optimizeTitle(baseTitle);
      const description =
        fallback.description?.slice(0, 155) ||
        `${recipient} - ${amount} (${fallback.payer})`;
      return {
        title,
        description,
        alternates,
        openGraph: {
          title,
          description,
          siteName: "Canada Spends",
          type: "website",
          images: [
            { url: defaultOgImage, width: 1200, height: 630, alt: title },
          ],
        },
        twitter: {
          card: "summary_large_image",
          title,
          description,
          images: [defaultOgImage],
        },
      };
    }
    return {
      title: isFr
        ? "Dossier introuvable | Canada Spends"
        : "Record Not Found | Canada Spends",
      robots: { index: false, follow: false },
      alternates,
    };
  }

  const record = data[0];
  let title = "";
  let description = "";
  let ogTitle = "";

  switch (database) {
    case "contracts-over-10k": {
      const vendorName =
        decodeHtmlEntities(asString(record.vendor_name)) ||
        (isFr ? "Fournisseur inconnu" : "Unknown Vendor");
      const contractValue = asNumber(record.contract_value);
      const reportingPeriod = asString(record.reporting_period);
      const rawDesc = isFr
        ? asString(record.description_fr) || asString(record.description_en)
        : asString(record.description_en);
      const contractDescription =
        decodeHtmlEntities(rawDesc) ||
        (isFr ? "Contrat gouvernemental" : "Government Contract");
      const rawComments = isFr
        ? asString(record.comments_fr) ||
          asString(record.additional_comments_fr) ||
          asString(record.comments_en)
        : asString(record.comments_en) ||
          asString(record.additional_comments_en);
      const comments = decodeHtmlEntities(rawComments);

      const formattedValue = formatCurrency(contractValue, lang);
      const contractWord = isFr ? "Contrat" : "Contract";
      let baseTitle = `${vendorName} - ${formattedValue} ${contractWord}`;
      if (reportingPeriod) {
        baseTitle += ` (${reportingPeriod})`;
      }
      title = optimizeTitle(baseTitle);

      description = isFr
        ? `${vendorName} - contrat gouvernemental de ${formattedValue}`
        : `${vendorName} - ${formattedValue} government contract`;
      if (
        contractDescription &&
        contractDescription !== "Government Contract" &&
        contractDescription !== "Contrat gouvernemental"
      ) {
        description += isFr
          ? ` pour ${contractDescription}`
          : ` for ${contractDescription}`;
      }
      if (reportingPeriod) {
        description += ` (${reportingPeriod})`;
      }
      description = appendTruncatedSnippet(description, comments);

      ogTitle = isFr
        ? `${vendorName} - Contrat gouvernemental de ${formattedValue}`
        : `${vendorName} - ${formattedValue} Government Contract`;
      break;
    }

    case "nserc_grants": {
      const institution =
        decodeHtmlEntities(asString(record.institution)) ||
        (isFr ? "Établissement inconnu" : "Unknown Institution");
      const amount = asNumber(record.award_amount);
      const projectTitle =
        decodeHtmlEntities(asString(record.title)) ||
        (isFr ? "Subvention de recherche" : "Research Grant");
      const fiscalYear = asString(record.fiscal_year);
      const investigator = decodeHtmlEntities(
        asString(record.project_lead_name),
      );

      const formattedAmount = formatCurrency(amount, lang);
      const baseTitle = isFr
        ? `${institution} - Subvention CRSNG ${formattedAmount}${fiscalYear ? ` (${fiscalYear})` : ""}`
        : `${institution} - ${formattedAmount} NSERC Grant${fiscalYear ? ` (${fiscalYear})` : ""}`;
      title = optimizeTitle(baseTitle);

      description = isFr
        ? `${institution} - subvention de recherche du CRSNG de ${formattedAmount}`
        : `${institution} - ${formattedAmount} NSERC research grant`;
      if (investigator) {
        description += isFr
          ? ` accordée à ${investigator}`
          : ` awarded to ${investigator}`;
      }
      if (fiscalYear) {
        description += ` (${fiscalYear})`;
      }
      description = appendTruncatedSnippet(description, projectTitle);

      ogTitle = isFr
        ? `${institution} - Subvention de recherche CRSNG de ${formattedAmount}`
        : `${institution} - ${formattedAmount} NSERC Research Grant`;
      break;
    }

    case "cihr_grants": {
      const institution =
        decodeHtmlEntities(asString(record.institution)) ||
        (isFr ? "Établissement inconnu" : "Unknown Institution");
      const amount = asNumber(record.award_amount);
      const projectTitle =
        decodeHtmlEntities(asString(record.title)) ||
        (isFr ? "Subvention de recherche" : "Research Grant");
      const competitionYear = asString(record.competition_year);
      const investigator = decodeHtmlEntities(
        asString(record.project_lead_name),
      );

      const formattedAmount = formatCurrency(amount, lang);
      const baseTitle = isFr
        ? `${institution} - Subvention IRSC ${formattedAmount}${competitionYear ? ` (${competitionYear})` : ""}`
        : `${institution} - ${formattedAmount} CIHR Grant${competitionYear ? ` (${competitionYear})` : ""}`;
      title = optimizeTitle(baseTitle);

      description = isFr
        ? `${institution} - subvention de recherche des IRSC de ${formattedAmount}`
        : `${institution} - ${formattedAmount} CIHR research grant`;
      if (investigator) {
        description += isFr
          ? ` accordée à ${investigator}`
          : ` awarded to ${investigator}`;
      }
      if (competitionYear) {
        description += ` (${competitionYear})`;
      }
      description = appendTruncatedSnippet(description, projectTitle);

      ogTitle = isFr
        ? `${institution} - Subvention de recherche IRSC de ${formattedAmount}`
        : `${institution} - ${formattedAmount} CIHR Research Grant`;
      break;
    }

    case "sshrc_grants": {
      const applicant =
        decodeHtmlEntities(
          asString(record.applicant) || asString(record.organization),
        ) || (isFr ? "Candidat inconnu" : "Unknown Applicant");
      const amount = asNumber(record.amount);
      const projectTitle =
        decodeHtmlEntities(asString(record.title)) ||
        (isFr ? "Subvention de recherche" : "Research Grant");
      const fiscalYear = asString(record.fiscal_year);
      const organization = decodeHtmlEntities(asString(record.organization));

      const formattedAmount = formatCurrency(amount, lang);
      const baseTitle = isFr
        ? `${applicant} - Subvention CRSH ${formattedAmount}${fiscalYear ? ` (${fiscalYear})` : ""}`
        : `${applicant} - ${formattedAmount} SSHRC Grant${fiscalYear ? ` (${fiscalYear})` : ""}`;
      title = optimizeTitle(baseTitle);

      description = isFr
        ? `${applicant} - subvention de recherche du CRSH de ${formattedAmount}`
        : `${applicant} - ${formattedAmount} SSHRC research grant`;
      if (organization && organization !== applicant) {
        description += isFr ? ` à ${organization}` : ` at ${organization}`;
      }
      if (fiscalYear) {
        description += ` (${fiscalYear})`;
      }
      description = appendTruncatedSnippet(description, projectTitle);

      ogTitle = isFr
        ? `${applicant} - Subvention de recherche CRSH de ${formattedAmount}`
        : `${applicant} - ${formattedAmount} SSHRC Research Grant`;
      break;
    }

    case "global_affairs_grants": {
      const recipient =
        decodeHtmlEntities(asString(record.executingAgencyPartner)) ||
        (isFr ? "Partenaire inconnu" : "Unknown Partner");
      const amount = asNumber(record.maximumContribution);
      const projectTitle =
        decodeHtmlEntities(asString(record.title)) ||
        (isFr ? "Subvention internationale" : "International Grant");
      const programName = decodeHtmlEntities(asString(record.programName));
      const startStr = asString(record.start);
      const year = startStr ? new Date(startStr).getFullYear().toString() : "";

      const formattedAmount = formatCurrency(amount, lang);
      const baseTitle = isFr
        ? `${recipient} - Subvention Affaires mondiales ${formattedAmount}${year ? ` (${year})` : ""}`
        : `${recipient} - ${formattedAmount} Global Affairs Grant${year ? ` (${year})` : ""}`;
      title = optimizeTitle(baseTitle);

      description = isFr
        ? `${recipient} - subvention d'Affaires mondiales Canada de ${formattedAmount}`
        : `${recipient} - ${formattedAmount} Global Affairs Canada grant`;
      if (programName) {
        description += isFr
          ? ` dans le cadre de ${programName}`
          : ` under ${programName}`;
      }
      if (year) {
        description += ` (${year})`;
      }
      description = appendTruncatedSnippet(description, projectTitle);

      ogTitle = isFr
        ? `${recipient} - Subvention Affaires mondiales de ${formattedAmount}`
        : `${recipient} - ${formattedAmount} Global Affairs Grant`;
      break;
    }

    case "transfers": {
      const recipient =
        decodeHtmlEntities(
          isFr
            ? asString(record.RCPNT_NML_FR_DESC) ||
                asString(record.RCPNT_NML_EN_DESC)
            : asString(record.RCPNT_NML_EN_DESC),
        ) || (isFr ? "Bénéficiaire inconnu" : "Unknown Recipient");
      const amount = asNumber(record.AGRG_PYMT_AMT);
      const recipientClass =
        decodeHtmlEntities(
          isFr
            ? asString(record.RCPNT_CLS_FR_DESC) ||
                asString(record.RCPNT_CLS_EN_DESC)
            : asString(record.RCPNT_CLS_EN_DESC),
        ) || (isFr ? "Paiement de transfert" : "Transfer Payment");
      const fiscalYear = asString(record.FSCL_YR);
      const department = decodeHtmlEntities(
        isFr
          ? asString(record.DEPT_FR_DESC) || asString(record.DEPT_EN_DESC)
          : asString(record.DEPT_EN_DESC),
      );

      const formattedAmount = formatCurrency(amount, lang);
      const baseTitle = isFr
        ? `${recipient} - Transfert fédéral ${formattedAmount}${fiscalYear ? ` (${fiscalYear})` : ""}`
        : `${recipient} - ${formattedAmount} Federal Transfer${fiscalYear ? ` (${fiscalYear})` : ""}`;
      title = optimizeTitle(baseTitle);

      description = isFr
        ? `${recipient} - paiement de transfert fédéral de ${formattedAmount}`
        : `${recipient} - ${formattedAmount} federal transfer payment`;
      if (
        recipientClass &&
        recipientClass !== "Transfer Payment" &&
        recipientClass !== "Paiement de transfert"
      ) {
        description += ` (${recipientClass})`;
      }
      if (department) {
        description += isFr ? ` de ${department}` : ` from ${department}`;
      }
      if (fiscalYear) {
        description += ` (${fiscalYear})`;
      }

      ogTitle = isFr
        ? `${recipient} - Transfert fédéral de ${formattedAmount}`
        : `${recipient} - ${formattedAmount} Federal Transfer`;
      break;
    }

    default: {
      const fallbackTitle = isFr
        ? "Détails des dépenses | Canada Spends"
        : "Spending Details | Canada Spends";
      const fallbackDesc = isFr
        ? "Consultez les détails des dépenses fédérales sur Canada Spends."
        : "View detailed information about government spending on Canada Spends.";
      return {
        title: fallbackTitle,
        description: fallbackDesc,
        alternates,
        openGraph: {
          title: fallbackTitle,
          description: fallbackDesc,
          siteName: "Canada Spends",
          type: "website",
          images: [
            {
              url: defaultOgImage,
              width: 1200,
              height: 630,
              alt: fallbackTitle,
            },
          ],
        },
        twitter: {
          card: "summary_large_image",
          title: fallbackTitle,
          description: fallbackDesc,
          images: [defaultOgImage],
        },
      };
    }
  }

  return {
    title,
    description,
    alternates,
    openGraph: {
      title: ogTitle,
      description,
      siteName: "Canada Spends",
      type: "website",
      images: [{ url: defaultOgImage, width: 1200, height: 630, alt: ogTitle }],
    },
    twitter: {
      card: "summary_large_image",
      title: ogTitle,
      description,
      images: [defaultOgImage],
    },
  };
}
