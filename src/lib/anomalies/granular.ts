import { BASE_URL } from "@/lib/constants";
import { formatCompactCurrency } from "@/components/search/insights";
import { decodeHtmlEntities } from "@/lib/htmlEntities";
import {
  FederalSpendingRecord,
  escapeTypesenseFilterValue,
  searchFederalRecords,
} from "@/lib/typesense";
import {
  AnomalyCitation,
  AnomalySeverity,
  GranularAnomalyOptions,
  SpendingAnomaly,
} from "./types";
import { sortAnomalies } from "./engine";

const DEFAULT_RECENT_FISCAL_YEARS = ["2025-2026", "2024-2025", "2023-2024"];

const STATUTORY_INTERGOV_RECIPIENT =
  /^(PROVINCE OF|GOVERNMENT OF|TERRITORY OF|NUNAVUT TERRITORY|NORTHWEST TERRITORIES|YUKON TERRITORY|NAMES WITHHELD|EMPLOYMENT INSURANCE OPERATING ACCOUNT)/i;

function formatDollarsCompact(amount: number, lang = "en"): string {
  if (lang === "fr") {
    return formatCompactCurrency(amount, "fr");
  }
  const abs = Math.abs(amount);
  const sign = amount < 0 ? "-" : "";
  if (abs >= 1_000_000_000) {
    return `${sign}$${(abs / 1_000_000_000).toFixed(2).replace(/\.00$/, "")}B`;
  }
  if (abs >= 1_000_000) {
    return `${sign}$${(abs / 1_000_000).toFixed(1).replace(/\.0$/, "")}M`;
  }
  return `${sign}$${Math.round(abs).toLocaleString("en-CA")}`;
}

function federalJurisdictionIdForFiscalYear(fiscalYear?: string): string {
  if (!fiscalYear) return "federal/canada";
  const trimmed = fiscalYear.trim();
  const rangeMatch = /^\d{4}-(\d{2,4})$/.exec(trimmed);
  if (rangeMatch) {
    const endPart = rangeMatch[1];
    const endYear = endPart.length === 2 ? `20${endPart}` : endPart;
    return `federal/canada/${endYear}`;
  }
  const singleYearMatch = /^(\d{4})$/.exec(trimmed);
  if (singleYearMatch) {
    return `federal/canada/${singleYearMatch[1]}`;
  }
  return "federal/canada";
}

function getRecordWebPath(record: FederalSpendingRecord): string {
  const typeSlug = record.type?.split("/")[1] || "contracts-over-10k";
  const detailKey = encodeURIComponent(String(record.key || record.id));
  return `/search/${typeSlug}/${detailKey}`;
}

function buildRecordCitations(
  record: FederalSpendingRecord,
  lang = "en",
): AnomalyCitation[] {
  const isFr = lang === "fr";
  const locale = isFr ? "fr" : "en";
  const webPath = getRecordWebPath(record);
  const citations: AnomalyCitation[] = [
    {
      label: isFr
        ? `Fiche Canada Spends n° ${record.id} (${record.payer})`
        : `Canada Spends record #${record.id} (${record.payer})`,
      url: `${BASE_URL}/${locale}${webPath}`,
      recordId: record.id,
    },
  ];
  if (record.source_url && /^https?:\/\/.+/.test(record.source_url.trim())) {
    citations.push({
      label: isFr
        ? `Divulgation Gouvernement ouvert (${record.fiscal_year})`
        : `Open Canada primary disclosure (${record.fiscal_year})`,
      url: record.source_url.trim(),
      recordId: record.id,
    });
  }
  return citations;
}

function normalizeVendorKey(recipient: string): string {
  return recipient
    .trim()
    .toUpperCase()
    .replace(/\s+/g, " ")
    .replace(/[.,]+$/, "");
}

function formatVendorLabel(recipient: string): string {
  return decodeHtmlEntities(recipient.trim().replace(/\s+/g, " "));
}

function medianNumber(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1
    ? sorted[mid]
    : (sorted[mid - 1] + sorted[mid]) / 2;
}

export function analyzeGranularRecords(
  input: {
    contracts: FederalSpendingRecord[];
    grants: FederalSpendingRecord[];
  },
  options: GranularAnomalyOptions = {},
): SpendingAnomaly[] {
  const lang = options.lang ?? "en";
  const isFr = lang === "fr";
  const anomalies: SpendingAnomaly[] = [];
  const minContractAmount = options.minAmount ?? 500_000_000;
  const minGrantAmount = options.minAmount ?? 15_000_000;

  // 1. Standout large single federal contracts
  const contracts = input.contracts.filter(
    (r) =>
      !r.is_aggregated &&
      typeof r.amount === "number" &&
      Number.isFinite(r.amount) &&
      r.amount > 0 &&
      Boolean(r.recipient),
  );

  if (contracts.length > 0 && options.awardType !== "grant") {
    const contractMedian = medianNumber(contracts.map((c) => c.amount));
    const topContracts = contracts
      .filter((c) => c.amount >= minContractAmount)
      .slice(0, 5);

    for (const record of topContracts) {
      const recipient = formatVendorLabel(record.recipient);
      const payer = decodeHtmlEntities(record.payer);
      const program = decodeHtmlEntities(
        record.program || (isFr ? "Contrat fédéral" : "Federal contract"),
      );
      const descLower = (record.description || "").toLowerCase();
      const hasNegativeAmendmentFlag = descLower.includes("negative amendment");
      const hasOmittedDisclosureFlag = descLower.includes(
        "omitted from a previous public disclosure",
      );

      const deltaPct =
        contractMedian > 0
          ? Number(
              (
                ((record.amount - contractMedian) / contractMedian) *
                100
              ).toFixed(1),
            )
          : undefined;

      const severity: AnomalySeverity =
        record.amount >= 2_000_000_000
          ? "high"
          : record.amount >= 750_000_000
            ? "medium"
            : "low";

      const score = Number(
        Math.min(
          94,
          Math.max(
            52,
            52 + Math.log10(Math.max(1, record.amount / 1_000_000)) * 9.5,
          ),
        ).toFixed(1),
      );

      const amountText = formatDollarsCompact(record.amount, lang);
      const medianText = formatDollarsCompact(contractMedian, lang);

      const amendmentCaveat = isFr
        ? hasNegativeAmendmentFlag
          ? " Remarque : la divulgation mentionne une modification négative omise. Vérifier la fiche sur Gouvernement ouvert avant de citer le montant."
          : hasOmittedDisclosureFlag
            ? " Remarque : cette entrée a été omise d'un cycle de divulgation antérieur ; confirmer la date initiale et l'historique des modifications sur Gouvernement ouvert."
            : ""
        : hasNegativeAmendmentFlag
          ? " Note: the disclosure text flags an omitted negative amendment. Verify the Open Canada proactive disclosure record for a potential sign or data-entry anomaly before quoting the headline dollar amount."
          : hasOmittedDisclosureFlag
            ? " Note: this entry was reported as omitted from a prior public disclosure cycle; confirm the original contract date and amendment history in Open Canada."
            : "";

      anomalies.push({
        id: `granular_large_award:contract:${record.id}`,
        category: "granular_large_award",
        severity,
        score,
        level: "federal",
        jurisdictionId: federalJurisdictionIdForFiscalYear(record.fiscal_year),
        jurisdictionName: isFr
          ? "Gouvernement du Canada"
          : "Government of Canada",
        financialYear: record.fiscal_year || (isFr ? "Récent" : "Recent"),
        headline: isFr
          ? `Contrat fédéral de ${amountText} attribué à ${recipient} (${payer})`
          : `${amountText} federal contract to ${recipient} (${payer})`,
        summary: isFr
          ? `La fiche n° ${record.id} divulgue un contrat de ${amountText} de ${payer} à ${recipient} en ${record.fiscal_year} dans le cadre de « ${program} ».`
          : `Record #${record.id} discloses a ${amountText} contract from ${payer} to ${recipient} in FY ${record.fiscal_year} under "${program}".`,
        metricValue: record.amount,
        metricFormatted: amountText,
        baselineValue: Math.round(contractMedian),
        baselineFormatted: isFr
          ? `${medianText} (médiane des ${contracts.length} plus gros contrats)`
          : `${medianText} (top-${contracts.length} contract median)`,
        deltaPct,
        contentAngle: isFr
          ? hasNegativeAmendmentFlag
            ? `Vérifier la divulgation n° ${record.id} sur Gouvernement ouvert pour confirmer si ce montant de ${amountText} attribué à ${recipient} est un total réel ou une erreur de saisie liée à une modification négative.`
            : `Examiner les livrables, la concurrence lors de l'appel d'offres et le calendrier pluriannuel de ce contrat de ${amountText} (${payer}) avec ${recipient}.`
          : hasNegativeAmendmentFlag
            ? `Audit Open Canada disclosure #${record.id}: confirm whether this ${amountText} entry to ${recipient} is a real contract total or a negative-amendment reporting error.`
            : `Examine deliverables, procurement competitiveness, and multi-year payout schedule for ${payer}'s ${amountText} contract with ${recipient}.`,
        caveat: isFr
          ? `Les montants divulgués représentent souvent les plafonds pluriannuels totaux des contrats (modifications incluses), et non les sommes déboursées au cours d'un seul exercice.${amendmentCaveat}`
          : `Proactive disclosure amounts often represent total multi-year contract ceilings (including amendments), not cash disbursed in a single fiscal year.${amendmentCaveat}`,
        citations: buildRecordCitations(record, lang),
        webPath: getRecordWebPath(record),
      });
    }

    // 2. Vendor concentration across top federal contracts
    const byVendor = new Map<
      string,
      {
        displayName: string;
        records: FederalSpendingRecord[];
        totalAmount: number;
        payers: Set<string>;
        fiscalYears: Set<string>;
      }
    >();

    for (const record of contracts) {
      const key = normalizeVendorKey(record.recipient);
      const entry = byVendor.get(key) ?? {
        displayName: formatVendorLabel(record.recipient),
        records: [],
        totalAmount: 0,
        payers: new Set<string>(),
        fiscalYears: new Set<string>(),
      };
      entry.records.push(record);
      entry.totalAmount += record.amount;
      if (record.payer) entry.payers.add(decodeHtmlEntities(record.payer));
      if (record.fiscal_year) entry.fiscalYears.add(record.fiscal_year);
      byVendor.set(key, entry);
    }

    const totalPoolAmount = contracts.reduce((sum, r) => sum + r.amount, 0);

    const concentratedVendors = [...byVendor.entries()]
      .filter(([, entry]) => entry.records.length >= 2)
      .sort((a, b) => {
        if (b[1].records.length !== a[1].records.length) {
          return b[1].records.length - a[1].records.length;
        }
        return b[1].totalAmount - a[1].totalAmount;
      })
      .slice(0, 4);

    for (const [vendorKey, entry] of concentratedVendors) {
      const shareOfTopPct =
        totalPoolAmount > 0
          ? Number(((entry.totalAmount / totalPoolAmount) * 100).toFixed(1))
          : 0;
      const payersList = [...entry.payers];
      const fyLabel =
        [...entry.fiscalYears].sort().join(", ") ||
        (isFr ? "Récent" : "Recent");

      const severity: AnomalySeverity =
        entry.records.length >= 4 || entry.totalAmount >= 2_000_000_000
          ? "high"
          : entry.records.length >= 3 || entry.totalAmount >= 500_000_000
            ? "medium"
            : "low";

      const score = Number(
        Math.min(
          91,
          50 +
            entry.records.length * 5.5 +
            Math.log10(Math.max(1, entry.totalAmount / 1_000_000)) * 5.5,
        ).toFixed(1),
      );

      const totalText = formatDollarsCompact(entry.totalAmount, lang);
      const poolText = formatDollarsCompact(totalPoolAmount, lang);

      const locale = isFr ? "fr" : "en";
      const citations: AnomalyCitation[] = entry.records
        .slice(0, 3)
        .map((r) => ({
          label: isFr
            ? `Fiche n° ${r.id} : ${formatDollarsCompact(r.amount, "fr")} (${decodeHtmlEntities(r.payer)}, ${r.fiscal_year})`
            : `Record #${r.id}: ${formatDollarsCompact(r.amount)} (${decodeHtmlEntities(r.payer)}, FY ${r.fiscal_year})`,
          url: `${BASE_URL}/${locale}${getRecordWebPath(r)}`,
          recordId: r.id,
        }));
      const sourceUrl = entry.records.find((r) => r.source_url)?.source_url;
      if (sourceUrl && /^https?:\/\/.+/.test(sourceUrl)) {
        citations.push({
          label: isFr
            ? "Divulgation proactive des contrats (Gouvernement ouvert)"
            : "Open Canada proactive contract disclosures",
          url: sourceUrl,
          recordId: entry.records[0].id,
        });
      }

      anomalies.push({
        id: `granular_vendor_concentration:${vendorKey.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
        category: "granular_vendor_concentration",
        severity,
        score,
        level: "federal",
        jurisdictionId:
          entry.fiscalYears.size === 1
            ? federalJurisdictionIdForFiscalYear([...entry.fiscalYears][0])
            : "federal/canada",
        jurisdictionName: isFr
          ? "Gouvernement du Canada"
          : "Government of Canada",
        financialYear: fyLabel,
        headline: isFr
          ? `${entry.displayName} détient ${entry.records.length} des ${contracts.length} plus gros contrats fédéraux récents (${totalText} au total)`
          : `${entry.displayName} holds ${entry.records.length} of the top ${contracts.length} recent federal contracts (${totalText} combined)`,
        summary: isFr
          ? `${entry.displayName} figure ${entry.records.length} fois parmi les ${contracts.length} plus gros contrats fédéraux divulgués (${fyLabel}), pour un total de ${totalText} (${shareOfTopPct.toFixed(1).replace(".", ",")} % de cet ensemble) auprès de ${payersList.join(", ")}.`
          : `${entry.displayName} appears ${entry.records.length} times among the top ${contracts.length} disclosed federal contracts (${fyLabel}), totaling ${totalText} (${shareOfTopPct}% of this top-${contracts.length} pool) across ${payersList.join(", ")}.`,
        metricValue: Number(entry.totalAmount.toFixed(2)),
        metricFormatted: isFr
          ? `${totalText} (${entry.records.length} contrats)`
          : `${totalText} (${entry.records.length} awards)`,
        baselineValue: Math.round(totalPoolAmount),
        baselineFormatted: isFr
          ? `${poolText} (ensemble des ${contracts.length} premiers)`
          : `${poolText} top-${contracts.length} pool`,
        deltaPct: shareOfTopPct,
        contentAngle: isFr
          ? `Vérifier pourquoi ${entry.displayName} a remporté ${entry.records.length} contrats majeurs (${totalText}) auprès de ${payersList.join(", ")}, en examinant les appels d'offres concurrentiels et l'historique des modifications.`
          : `Review why ${entry.displayName} won ${entry.records.length} major awards (${totalText}) across ${payersList.join(", ")}, checking sole-source vs competitive bidding flags and amendment histories.`,
        caveat: isFr
          ? "Une forte concentration est courante dans des secteurs spécialisés (défense, construction navale, télécommunications et grands chantiers). Les montants représentent les plafonds des contrats et modifications plutôt que les décaissements annuels."
          : "Concentration in top federal contracts is common in specialized sectors (defence platforms, shipbuilding, national telecom infrastructure, and major construction). Disclosed figures represent contract and amendment ceilings rather than annual cash outlays.",
        citations,
        webPath: `/search?records%5Bquery%5D=${encodeURIComponent(entry.displayName)}`,
      });
    }
  }

  // 3. Standout large federal grants / non-provincial transfers
  const grants = input.grants.filter(
    (r) =>
      !r.is_aggregated &&
      typeof r.amount === "number" &&
      Number.isFinite(r.amount) &&
      r.amount >= minGrantAmount &&
      Boolean(r.recipient) &&
      !STATUTORY_INTERGOV_RECIPIENT.test(r.recipient.trim()),
  );

  if (grants.length > 0 && options.awardType !== "contract") {
    const grantMedian = medianNumber(grants.map((g) => g.amount));
    const topGrants = grants.slice(0, 4);

    for (const record of topGrants) {
      const recipient = formatVendorLabel(record.recipient);
      const payer = decodeHtmlEntities(record.payer);
      const program = decodeHtmlEntities(
        record.program || (isFr ? "Subvention fédérale" : "Federal grant"),
      );
      const deltaPct =
        grantMedian > 0
          ? Number(
              (((record.amount - grantMedian) / grantMedian) * 100).toFixed(1),
            )
          : undefined;

      const severity: AnomalySeverity =
        record.amount >= 500_000_000
          ? "high"
          : record.amount >= 100_000_000
            ? "medium"
            : "low";

      const score = Number(
        Math.min(
          86,
          Math.max(
            48,
            45 + Math.log10(Math.max(1, record.amount / 1_000_000)) * 12,
          ),
        ).toFixed(1),
      );

      const amountText = formatDollarsCompact(record.amount, lang);
      const medianText = formatDollarsCompact(grantMedian, lang);

      anomalies.push({
        id: `granular_large_award:grant:${record.id}`,
        category: "granular_large_award",
        severity,
        score,
        level: "federal",
        jurisdictionId: federalJurisdictionIdForFiscalYear(record.fiscal_year),
        jurisdictionName: isFr
          ? "Gouvernement du Canada"
          : "Government of Canada",
        financialYear: record.fiscal_year || (isFr ? "Récent" : "Recent"),
        headline: isFr
          ? `Subvention ou transfert fédéral de ${amountText} à ${recipient} (${payer})`
          : `${amountText} federal grant/transfer to ${recipient} (${payer})`,
        summary: isFr
          ? `La fiche n° ${record.id} divulgue un transfert ou une subvention fédérale de ${amountText} de ${payer} à ${recipient} en ${record.fiscal_year} pour « ${program} ».`
          : `Record #${record.id} discloses a ${amountText} federal transfer/grant from ${payer} to ${recipient} in FY ${record.fiscal_year} for "${program}".`,
        metricValue: record.amount,
        metricFormatted: amountText,
        baselineValue: Math.round(grantMedian),
        baselineFormatted: isFr
          ? `${medianText} (médiane des ${grants.length} plus grosses subventions)`
          : `${medianText} (top-${grants.length} grant median)`,
        deltaPct,
        contentAngle: isFr
          ? `Suivre les résultats et les sous-bénéficiaires de cet octroi de ${amountText} (${payer}) à ${recipient} dans le programme « ${program} ».`
          : `Trace the outcomes and sub-recipients behind ${payer}'s ${amountText} award to ${recipient} under "${program}".`,
        caveat: isFr
          ? "Les paiements de transfert importants aux associations, régies de la santé et réseaux de recherche sont souvent des enveloppes redistribuées à des municipalités, hôpitaux ou universités."
          : "Large federal transfer payments to associations, health authorities, and research networks are frequently pass-through or multi-institution funding envelopes redistributed across local municipalities, hospitals, or universities.",
        citations: buildRecordCitations(record, lang),
        webPath: getRecordWebPath(record),
      });
    }
  }

  const sorted = sortAnomalies(anomalies);
  if (options.limit !== undefined && options.limit > 0) {
    return sorted.slice(0, options.limit);
  }
  return sorted;
}

export async function detectGranularAnomalies(
  options: GranularAnomalyOptions = {},
): Promise<SpendingAnomaly[]> {
  try {
    const fyFilter = options.fiscalYear
      ? `fiscal_year:=${escapeTypesenseFilterValue(options.fiscalYear)}`
      : `fiscal_year:=[${DEFAULT_RECENT_FISCAL_YEARS.map(escapeTypesenseFilterValue).join(",")}]`;

    const wantContracts = options.awardType !== "grant";
    const wantGrants = options.awardType !== "contract";

    const [contractsRes, transfersRes, researchGrantsRes] = await Promise.all([
      wantContracts
        ? searchFederalRecords({
            q: "*",
            filterBy: `award_type:=contract && is_aggregated:=false && ${fyFilter}`,
            sortBy: "amount:desc",
            perPage: 50,
          })
        : Promise.resolve(null),
      wantGrants
        ? searchFederalRecords({
            q: "*",
            filterBy: `award_type:=grant && is_aggregated:=false && ${fyFilter}`,
            sortBy: "amount:desc",
            perPage: 50,
          })
        : Promise.resolve(null),
      wantGrants
        ? searchFederalRecords({
            q: "*",
            filterBy: `award_type:=grant && is_aggregated:=false && ${fyFilter} && type:!=[${escapeTypesenseFilterValue("canada-spends.db/transfers")}]`,
            sortBy: "amount:desc",
            perPage: 20,
          })
        : Promise.resolve(null),
    ]);

    let contracts = contractsRes?.hits ?? [];
    const seenGrantIds = new Set<string>();
    const grants: FederalSpendingRecord[] = [];
    for (const hit of [
      ...(transfersRes?.hits ?? []),
      ...(researchGrantsRes?.hits ?? []),
    ]) {
      if (seenGrantIds.has(hit.id)) continue;
      seenGrantIds.add(hit.id);
      grants.push(hit);
    }

    // Fallback without fiscal-year filter if a requested default window returned empty
    if (!options.fiscalYear && wantContracts && contracts.length === 0) {
      const fallback = await searchFederalRecords({
        q: "*",
        filterBy: "award_type:=contract && is_aggregated:=false",
        sortBy: "amount:desc",
        perPage: 50,
      });
      contracts = fallback.hits;
    }
    if (!options.fiscalYear && wantGrants && grants.length === 0) {
      const fallback = await searchFederalRecords({
        q: "*",
        filterBy: "award_type:=grant && is_aggregated:=false",
        sortBy: "amount:desc",
        perPage: 50,
      });
      grants.push(...fallback.hits);
    }

    return analyzeGranularRecords({ contracts, grants }, options);
  } catch {
    // Graceful offline / timeout degradation: never crash macro radar or static pages
    return [];
  }
}
