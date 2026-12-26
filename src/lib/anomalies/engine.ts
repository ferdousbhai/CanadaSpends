import {
  loadAllJurisdictions,
  validateAllJurisdictions,
} from "@/lib/budgets/loader";
import {
  NormalizedCategory,
  NormalizedJurisdiction,
  TERRITORY_SLUGS,
  ValidationReport,
  formatBillions,
  slugify,
} from "@/lib/budgets/schema";
import { translateDataLabel } from "@/lib/dataLabelsFr";
import {
  formatBudgetAmount,
  formatCount,
  formatPerPerson,
  formatShare,
} from "@/lib/format";
import { cleanFlowName } from "@/lib/home/budgetView";
import { NON_COMPARABLE_PEER_CITY_SET } from "@/lib/home/findings";
import {
  AnomalyCitation,
  AnomalySeverity,
  MacroAnomalyOptions,
  SpendingAnomaly,
} from "./types";

const SEVERITY_RANK: Record<AnomalySeverity, number> = {
  high: 3,
  medium: 2,
  low: 1,
};

const RESIDUAL_DEPARTMENT_PATTERNS = [
  /^other programs?$/i,
  /^other appropriations?$/i,
  /^unreported$/i,
  /^unallocated$/i,
  /^consolidation/i,
  /^change in inventory/i,
  /^general adjustments?$/i,
  /^net actuarial losses$/i,
  /^provision for valuation/i,
];

const NON_PROGRAM_DEPARTMENT_PATTERNS = [
  /\bdebt\b/i,
  /\binterest\b/i,
  /^consolidated fund services$/i,
  /^consumption of fixed capital$/i,
  /^general government(?:\s+services)?$/i,
  /^general public services$/i,
  /^central government$/i,
  /^financing (?:charges|costs|expenses)$/i,
];

/**
 * Department-level YoY pairs whose accounting segment structure changed between
 * publications without a restated comparative baseline (Federal FY 2023-24 uses
 * PAC 2024/2025 segments whereas FY 2024-25 was restated to PAC 2026 Vol I
 * Table 12 / Note 2 segments for apples-to-apples comparison against FY 2025-26).
 */
const UNRESTATED_DEPARTMENT_YOY_PAIRS: ReadonlySet<string> = new Set([
  "federal/canada/2024->federal/canada/2025",
]);

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function round(value: number, decimals = 2): number {
  return Number(value.toFixed(decimals));
}

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1
    ? sorted[mid]
    : (sorted[mid - 1] + sorted[mid]) / 2;
}

function formatCad(value: number, lang = "en"): string {
  if (lang === "fr") {
    return formatPerPerson(value, "fr");
  }
  const abs = Math.abs(Math.round(value));
  return `${value < 0 ? "-" : ""}$${abs.toLocaleString("en-CA")}`;
}

function formatMoney(value: number, lang = "en"): string {
  return lang === "fr"
    ? formatBudgetAmount(value, "fr")
    : formatBillions(value);
}

function formatSignedMoney(value: number, lang = "en"): string {
  if (lang === "fr") {
    return formatBudgetAmount(value, "fr", { signed: true });
  }
  const sign = value > 0 ? "+" : "";
  return `${sign}${formatBillions(value)}`;
}

function formatSignedPct(value: number, decimals = 1, lang = "en"): string {
  if (lang === "fr") {
    return formatShare(value, "fr", { signed: true });
  }
  const sign = value > 0 ? "+" : "";
  return `${sign}${value.toFixed(decimals)}%`;
}

function formatPct(value: number, lang = "en"): string {
  if (lang === "fr") {
    return formatShare(value, "fr");
  }
  return `${value.toFixed(1)}%`;
}

function placeName(name: string, lang: string): string {
  return translateDataLabel(name, lang);
}

function deptName(name: string, lang: string): string {
  if (lang !== "fr") return name;
  return translateDataLabel(cleanFlowName(name), "fr");
}

function buildCitations(
  ...jurisdictions: NormalizedJurisdiction[]
): AnomalyCitation[] {
  const seen = new Set<string>();
  const citations: AnomalyCitation[] = [];

  for (const j of jurisdictions) {
    const refs =
      j.sources.length > 0
        ? j.sources
        : j.sourceUrl
          ? [
              {
                label: `${j.name} Financial Report (${j.financialYear})`,
                url: j.sourceUrl,
              },
            ]
          : [];
    for (const ref of refs) {
      if (!ref.url || seen.has(ref.url)) continue;
      seen.add(ref.url);
      citations.push({
        label: ref.label || `${j.name} (${j.financialYear})`,
        url: ref.url,
      });
    }
  }

  return citations;
}

function normalizeDepartmentMatchKey(dept: NormalizedCategory): string {
  const cleaned = dept.name
    .replace(/^(ministry|department|office)\s+of\s+(the\s+)?/i, "")
    .replace(/\s*→\s*.+$/, "")
    .trim();
  return slugify(cleaned || dept.name);
}

function isResidualDepartment(name: string): boolean {
  const trimmed = name.trim();
  return RESIDUAL_DEPARTMENT_PATTERNS.some((pattern) => pattern.test(trimmed));
}

function isNonProgramDepartment(name: string): boolean {
  const trimmed = name.trim();
  return (
    isResidualDepartment(trimmed) ||
    NON_PROGRAM_DEPARTMENT_PATTERNS.some((pattern) => pattern.test(trimmed))
  );
}

function getLatestByJurisdiction(
  jurisdictions: NormalizedJurisdiction[],
): NormalizedJurisdiction[] {
  const latest = new Map<string, NormalizedJurisdiction>();
  for (const j of jurisdictions) {
    const key = `${j.level}:${j.province}:${j.slug}`;
    const existing = latest.get(key);
    if (!existing || Number(j.year) > Number(existing.year)) {
      latest.set(key, j);
    }
  }
  return [...latest.values()];
}

function groupSeriesByJurisdiction(
  jurisdictions: NormalizedJurisdiction[],
): Map<string, NormalizedJurisdiction[]> {
  const groups = new Map<string, NormalizedJurisdiction[]>();
  for (const j of jurisdictions) {
    const key = `${j.level}:${j.province}:${j.slug}`;
    const list = groups.get(key) ?? [];
    list.push(j);
    groups.set(key, list);
  }
  for (const list of groups.values()) {
    list.sort((a, b) => Number(a.year) - Number(b.year));
  }
  return groups;
}

function detectYoYTotalSpendingJumps(
  seriesMap: Map<string, NormalizedJurisdiction[]>,
  lang: string,
): SpendingAnomaly[] {
  const anomalies: SpendingAnomaly[] = [];
  const isFr = lang === "fr";

  for (const series of seriesMap.values()) {
    if (series.length < 2) continue;

    for (let i = 1; i < series.length; i++) {
      const prev = series[i - 1];
      const curr = series[i];
      if (Number(curr.year) - Number(prev.year) !== 1) continue;
      if (UNRESTATED_DEPARTMENT_YOY_PAIRS.has(`${prev.id}->${curr.id}`)) {
        continue;
      }
      if (prev.spendingBillions <= 0 || curr.spendingBillions <= 0) continue;

      const diffBillions = curr.spendingBillions - prev.spendingBillions;
      const deltaPct = (diffBillions / prev.spendingBillions) * 100;

      if (deltaPct < 8 && deltaPct > -5) continue;

      const direction = deltaPct >= 0 ? "rose" : "fell";
      const directionFr = deltaPct >= 0 ? "augmenté" : "baissé";
      const severity: AnomalySeverity =
        deltaPct >= 12 ||
        deltaPct <= -10 ||
        (deltaPct >= 8 && Math.abs(diffBillions) >= 10)
          ? "high"
          : "medium";

      const score = round(
        clamp(
          62 +
            Math.min(24, Math.abs(deltaPct) * 1.4) +
            Math.min(
              12,
              Math.log10(Math.max(1, Math.abs(diffBillions) * 1000)) * 2.8,
            ),
          0,
          98,
        ),
        1,
      );

      const prevDepts = new Map(
        prev.departments.map((d) => [normalizeDepartmentMatchKey(d), d]),
      );
      const drivers = curr.departments
        .filter((d) => d.amountBillions > 0 && !isResidualDepartment(d.name))
        .map((d) => {
          const prevDept = prevDepts.get(normalizeDepartmentMatchKey(d));
          if (!prevDept || prevDept.amountBillions <= 0) return null;
          return {
            name: d.name,
            diff: d.amountBillions - prevDept.amountBillions,
          };
        })
        .filter((x): x is { name: string; diff: number } => x !== null)
        .sort((a, b) => (deltaPct >= 0 ? b.diff - a.diff : a.diff - b.diff))
        .slice(0, 3);

      const jName = placeName(curr.name, lang);
      const driverPhrase =
        drivers.length > 0
          ? isFr
            ? ` Principaux postes explicatifs : ${drivers
                .map(
                  (d) =>
                    `${deptName(d.name, "fr")} (${formatSignedMoney(d.diff, "fr")})`,
                )
                .join(", ")}.`
            : ` Largest line-item drivers: ${drivers
                .map((d) => `${d.name} (${formatSignedMoney(d.diff, "en")})`)
                .join(", ")}.`
          : "";

      const revDiffPct =
        prev.revenueBillions > 0
          ? ((curr.revenueBillions - prev.revenueBillions) /
              prev.revenueBillions) *
            100
          : null;
      const revContext =
        revDiffPct !== null
          ? isFr
            ? ` Les revenus ont varié de ${formatSignedPct(revDiffPct, 1, "fr")} sur la même période (pour atteindre ${formatMoney(curr.revenueBillions, "fr")}).`
            : ` Revenue moved ${formatSignedPct(revDiffPct)} over the same period (to ${formatBillions(curr.revenueBillions)}).`
          : "";

      anomalies.push({
        id: `yoy_total_spending_jump:${curr.id}`,
        category: "yoy_total_spending_jump",
        severity,
        score,
        level: curr.level,
        jurisdictionId: curr.id,
        jurisdictionName: jName,
        financialYear: curr.financialYear,
        headline: isFr
          ? `${jName} : les dépenses totales ont ${directionFr} de ${formatPct(Math.abs(deltaPct), "fr")} à ${formatMoney(curr.spendingBillions, "fr")} en ${curr.financialYear}`
          : `${curr.name} total spending ${direction} ${Math.abs(deltaPct).toFixed(1)}% to ${formatBillions(curr.spendingBillions)} in FY ${curr.financialYear}`,
        summary: isFr
          ? `Les dépenses consolidées (${jName}) ont varié de ${formatSignedMoney(diffBillions, "fr")} (${formatSignedPct(deltaPct, 1, "fr")}), passant de ${formatMoney(prev.spendingBillions, "fr")} en ${prev.financialYear} à ${formatMoney(curr.spendingBillions, "fr")} en ${curr.financialYear}.${revContext}`
          : `${curr.name} consolidated spending moved ${formatSignedMoney(diffBillions)} (${formatSignedPct(deltaPct)}) from ${formatBillions(prev.spendingBillions)} in FY ${prev.financialYear} to ${formatBillions(curr.spendingBillions)} in FY ${curr.financialYear}.${revContext}`,
        metricValue: round(curr.spendingBillions, 3),
        metricFormatted: formatMoney(curr.spendingBillions, lang),
        baselineValue: round(prev.spendingBillions, 3),
        baselineFormatted: isFr
          ? `${formatMoney(prev.spendingBillions, "fr")} (${prev.financialYear})`
          : `${formatBillions(prev.spendingBillions)} (FY ${prev.financialYear})`,
        deltaPct: round(deltaPct, 1),
        contentAngle: isFr
          ? `Comparer la variation nominale de ${formatSignedPct(deltaPct, 1, "fr")} (${jName}) à l'inflation et à la croissance démographique.${driverPhrase}`
          : `Track how ${curr.name}'s ${formatSignedPct(deltaPct)} nominal spending shift compares against inflation and population growth.${driverPhrase}`,
        caveat: isFr
          ? "Les comptes publics consolidés utilisent la comptabilité d'exercice et incluent les règlements juridiques ponctuels, les paiements rétroactifs de conventions collectives et l'amortissement des immobilisations. Comparer aux dépenses réelles par personne avant de conclure à une hausse durable des programmes."
          : "Consolidated Public Accounts figures use accrual accounting and include one-time legal settlements, retroactive collective bargaining payments, and capital amortization. Compare against real per-capita spending before attributing changes to ongoing program expansion.",
        citations: buildCitations(curr, prev),
        webPath: curr.webPath,
      });
    }
  }

  return anomalies;
}

function detectYoYDepartmentSurges(
  seriesMap: Map<string, NormalizedJurisdiction[]>,
  lang: string,
): SpendingAnomaly[] {
  const anomalies: SpendingAnomaly[] = [];
  const isFr = lang === "fr";

  for (const series of seriesMap.values()) {
    if (series.length < 2) continue;

    for (let i = 1; i < series.length; i++) {
      const prev = series[i - 1];
      const curr = series[i];
      if (Number(curr.year) - Number(prev.year) !== 1) continue;
      if (UNRESTATED_DEPARTMENT_YOY_PAIRS.has(`${prev.id}->${curr.id}`)) {
        continue;
      }

      const prevBySlug = new Map<string, NormalizedCategory>();
      const prevByNormalized = new Map<string, NormalizedCategory>();
      for (const d of prev.departments) {
        if (d.amountBillions <= 0 || isResidualDepartment(d.name)) continue;
        prevBySlug.set(d.slug, d);
        const norm = normalizeDepartmentMatchKey(d);
        if (!prevByNormalized.has(norm)) {
          prevByNormalized.set(norm, d);
        }
      }

      const matchedPrevSlugs = new Set<string>();

      for (const currDept of curr.departments) {
        if (
          currDept.amountBillions <= 0 ||
          isResidualDepartment(currDept.name)
        ) {
          continue;
        }
        const prevDept =
          prevBySlug.get(currDept.slug) ??
          prevByNormalized.get(normalizeDepartmentMatchKey(currDept));

        if (!prevDept || matchedPrevSlugs.has(prevDept.slug)) continue;
        if (prevDept.amountBillions < 0.1) continue;

        matchedPrevSlugs.add(prevDept.slug);

        const diffBillions = currDept.amountBillions - prevDept.amountBillions;
        const deltaPct = (diffBillions / prevDept.amountBillions) * 100;
        if (Math.abs(deltaPct) < 15) continue;

        const isSurge = deltaPct > 0;
        const absDelta = Math.abs(deltaPct);
        const absDiff = Math.abs(diffBillions);

        const severity: AnomalySeverity =
          (absDelta >= 30 && absDiff >= 0.5) ||
          (absDiff >= 2.0 && absDelta >= 20) ||
          absDelta >= 100
            ? "high"
            : absDelta >= 20 || absDiff >= 0.5
              ? "medium"
              : "low";

        const score = round(
          clamp(
            44 +
              Math.min(26, Math.log1p(absDelta) * 5.2) +
              Math.min(26, Math.log10(Math.max(10, absDiff * 1000)) * 6.5),
            0,
            96,
          ),
          1,
        );

        const jName = placeName(curr.name, lang);
        const dName = deptName(currDept.name, lang);

        const extremeReorgNote = isFr
          ? absDelta >= 75
            ? " Un écart annuel de cette ampleur reflète souvent un transfert de programmes entre ministères ou un règlement juridique ponctuel ; vérifier les notes des rapports annuels avant de l'interpréter comme une croissance organique."
            : " Les totaux ministériels peuvent varier selon les réorganisations, le calendrier des immobilisations, les indemnités de sinistres ou les ajustements comptables."
          : absDelta >= 75
            ? " A year-over-year swing of this magnitude frequently reflects machinery-of-government transfers between ministries or one-time legal/treaty settlements; verify the ministry annual report notes before treating it as organic spending growth."
            : " Ministry totals can shift due to machinery-of-government reorganizations, capital timing, crop/disaster payouts, or accrual adjustments between fiscal years.";

        anomalies.push({
          id: `yoy_department_surge:${curr.id}:${currDept.slug}`,
          category: "yoy_department_surge",
          severity,
          score,
          level: curr.level,
          jurisdictionId: curr.id,
          jurisdictionName: jName,
          financialYear: curr.financialYear,
          headline: isFr
            ? `${jName} : ${dName} a ${isSurge ? "augmenté" : "baissé"} de ${formatPct(absDelta, "fr")} à ${formatMoney(currDept.amountBillions, "fr")} en ${curr.financialYear}`
            : `${curr.name} ${currDept.name} spending ${isSurge ? "rose" : "fell"} ${absDelta.toFixed(1)}% to ${formatBillions(currDept.amountBillions)} in FY ${curr.financialYear}`,
          summary: isFr
            ? `En ${curr.financialYear}, le poste ${dName} (${jName}) a varié de ${formatSignedMoney(diffBillions, "fr")} (${formatSignedPct(deltaPct, 1, "fr")}), passant de ${formatMoney(prevDept.amountBillions, "fr")} en ${prev.financialYear} à ${formatMoney(currDept.amountBillions, "fr")}, soit ${formatPct(currDept.shareOfTotalPct, "fr")} des dépenses totales.`
            : `In FY ${curr.financialYear}, ${curr.name}'s ${currDept.name} moved ${formatSignedMoney(diffBillions)} (${formatSignedPct(deltaPct)}) from ${formatBillions(prevDept.amountBillions)} in FY ${prev.financialYear} to ${formatBillions(currDept.amountBillions)}, now representing ${currDept.shareOfTotalPct.toFixed(1)}% of total spending.`,
          metricValue: round(currDept.amountBillions, 4),
          metricFormatted: formatMoney(currDept.amountBillions, lang),
          baselineValue: round(prevDept.amountBillions, 4),
          baselineFormatted: isFr
            ? `${formatMoney(prevDept.amountBillions, "fr")} (${prev.financialYear})`
            : `${formatBillions(prevDept.amountBillions)} (FY ${prev.financialYear})`,
          deltaPct: round(deltaPct, 1),
          contentAngle: isFr
            ? `Examiner quels sous-programmes du poste ${dName} (${jName}) expliquent cet écart de ${formatSignedMoney(diffBillions, "fr")} en ${curr.financialYear} et vérifier s'il est récurrent ou ponctuel.`
            : `Examine which sub-programs inside ${curr.name}'s ${currDept.name} accounted for the ${formatSignedMoney(diffBillions)} swing in FY ${curr.financialYear} and whether the change is recurring or one-time.`,
          caveat: isFr
            ? `Chiffres tirés des annexes ministérielles des comptes publics (${jName}).${extremeReorgNote}`
            : `Figures are drawn from ${curr.name} Public Accounts ministry schedules.${extremeReorgNote}`,
          citations: buildCitations(curr, prev),
          webPath: curr.webPath,
        });
      }
    }
  }

  return anomalies;
}

function detectPerCapitaPeerOutliers(
  latestJurisdictions: NormalizedJurisdiction[],
  lang: string,
): SpendingAnomaly[] {
  const anomalies: SpendingAnomaly[] = [];
  const isFr = lang === "fr";
  const peerGroups: Array<{
    key: "province" | "territory" | "city";
    level: "provincial" | "municipal";
    filter: (j: NormalizedJurisdiction) => boolean;
    plural: string;
    pluralFr: string;
    medianLabelEn: string;
    medianLabelFr: string;
    shortUnitEn: string;
    shortUnitFr: string;
  }> = [
    {
      key: "province",
      level: "provincial",
      filter: (j) => j.level === "provincial" && !TERRITORY_SLUGS.has(j.slug),
      plural: "provinces",
      pluralFr: "provinces",
      medianLabelEn: "the provincial median",
      medianLabelFr: "la médiane provinciale",
      shortUnitEn: "province",
      shortUnitFr: "provinces",
    },
    {
      key: "territory",
      level: "provincial",
      filter: (j) => j.level === "provincial" && TERRITORY_SLUGS.has(j.slug),
      plural: "territories",
      pluralFr: "territoires",
      medianLabelEn: "the territorial median",
      medianLabelFr: "la médiane territoriale",
      shortUnitEn: "territory",
      shortUnitFr: "territoires",
    },
    {
      key: "city",
      level: "municipal",
      filter: (j) =>
        j.level === "municipal" &&
        !NON_COMPARABLE_PEER_CITY_SET.has(j.slug.toLowerCase()),
      plural: "municipalities",
      pluralFr: "municipalités",
      medianLabelEn: "the municipal median",
      medianLabelFr: "la médiane municipale",
      shortUnitEn: "city",
      shortUnitFr: "villes",
    },
  ];

  for (const group of peerGroups) {
    const peers = latestJurisdictions.filter(
      (j) =>
        group.filter(j) &&
        j.perCapitaSpendingCad !== null &&
        j.perCapitaSpendingCad > 0,
    );
    if (peers.length < 2) continue;

    const peerMedian = median(peers.map((p) => p.perCapitaSpendingCad!));
    if (peerMedian <= 0) continue;

    for (const j of peers) {
      const value = j.perCapitaSpendingCad!;
      const deltaPct = ((value - peerMedian) / peerMedian) * 100;
      if (Math.abs(deltaPct) < 15) continue;

      const above = deltaPct > 0;
      const absDelta = Math.abs(deltaPct);
      const severity: AnomalySeverity =
        absDelta >= 30 ? "high" : absDelta >= 20 ? "medium" : "low";

      const score = round(clamp(50 + Math.min(35, absDelta * 0.9), 0, 90), 1);
      const diffCad = value - peerMedian;
      const jName = placeName(j.name, lang);

      const caveat = isFr
        ? group.key === "city"
          ? "Les responsabilités municipales varient selon les provinces : Toronto finance directement le transport en commun (TTC), le logement social et les services sociaux dans son budget, alors que dans d'autres villes plusieurs de ces fonctions relèvent de la province ou d'autorités régionales. La médiane exclut les villes percevant des taxes pour d'autres administrations (Vancouver, Edmonton, Halifax) et les villes de palier inférieur (Mississauga, Brampton)."
          : group.key === "territory"
            ? "Les dépenses territoriales par personne reflètent la logistique arctique et éloignée, la dispersion démographique et le financement fédéral par formule (FFPT), qui représente 73 % à 85 % des revenus territoriaux."
            : "Les dépenses provinciales par personne varient selon la démographie, les coûts de desserte des régions nordiques et éloignées, les revenus des ressources naturelles et l'exercice financier. Les populations proviennent des rapports ou des estimations 2024 de Statistique Canada."
        : group.key === "city"
          ? "Municipal service mandates vary widely across provinces: Toronto directly funds transit (TTC), social housing, and social/family services on the city balance sheet, while in other cities several of those functions are funded provincially or by regional authorities. Peer medians exclude pass-through tax cities (Vancouver, Edmonton, Halifax) and lower-tier regional cities (Mississauga, Brampton)."
          : group.key === "territory"
            ? "Territorial per-capita spending reflects Arctic and remote service delivery costs, small dispersed populations, and federal Territorial Formula Financing, which supplies 73% to 85% of territorial revenues."
            : "Provincial per-capita spending varies with age demographics, northern and remote service delivery costs, natural-resource revenue cycles, and fiscal year coverage. Population figures use summary.json where provided or Statistics Canada 2024 estimates.";

      anomalies.push({
        id: `per_capita_peer_outlier:${j.id}`,
        category: "per_capita_peer_outlier",
        severity,
        score,
        level: j.level,
        jurisdictionId: j.id,
        jurisdictionName: jName,
        financialYear: j.financialYear,
        headline: isFr
          ? `${jName} dépense ${formatCad(value, "fr")} par personne (${formatPct(absDelta, "fr")} ${above ? "au-dessus de" : "sous"} ${group.medianLabelFr})`
          : `${j.name} spends ${formatCad(value)} per person (${absDelta.toFixed(1)}% ${above ? "above" : "below"} ${group.medianLabelEn})`,
        summary: isFr
          ? `${jName} a dépensé ${formatCad(value, "fr")} par habitant en ${j.financialYear} (${formatMoney(j.spendingBillions, "fr")} pour ${formatCount(j.population!, "fr")} habitants), soit un écart de ${formatCad(diffCad, "fr")} (${formatSignedPct(deltaPct, 1, "fr")}) par rapport à la médiane de ${formatCad(peerMedian, "fr")} des ${peers.length} ${group.pluralFr} suivies.`
          : `${j.name} spent ${formatCad(value)} per resident in FY ${j.financialYear} (${formatBillions(j.spendingBillions)} across ${j.population!.toLocaleString("en-CA")} residents), which is ${formatCad(diffCad)} (${formatSignedPct(deltaPct)}) relative to the ${formatCad(peerMedian)} median across ${peers.length} tracked ${group.plural}.`,
        metricValue: value,
        metricFormatted: isFr
          ? `${formatCad(value, "fr")}/hab.`
          : `${formatCad(value)}/capita`,
        baselineValue: Math.round(peerMedian),
        baselineFormatted: isFr
          ? `${formatCad(peerMedian, "fr")}/hab. (médiane de ${peers.length} ${group.shortUnitFr})`
          : `${formatCad(peerMedian)}/capita (${peers.length}-${group.shortUnitEn} median)`,
        deltaPct: round(deltaPct, 1),
        contentAngle: isFr
          ? `Comparer les principaux postes de dépenses par habitant (${jName}) aux autres ${group.pluralFr} pour distinguer les différences de mandat des écarts de coûts unitaires.`
          : `Compare ${j.name}'s top spending categories per resident against peer ${group.plural} to separate structural mandate differences from unit-cost or program-scale differences.`,
        caveat,
        citations: buildCitations(j),
        webPath: j.webPath,
      });
    }
  }

  return anomalies;
}

function detectDebtServiceBurden(
  latestJurisdictions: NormalizedJurisdiction[],
  lang: string,
): SpendingAnomaly[] {
  const isFr = lang === "fr";
  const candidates = latestJurisdictions
    .filter(
      (j) =>
        (j.level === "federal" || j.level === "provincial") &&
        j.debtInterestBillions !== null &&
        j.debtInterestShareOfRevenuePct !== null &&
        j.debtInterestShareOfRevenuePct >= 5,
    )
    .sort(
      (a, b) =>
        (b.debtInterestShareOfRevenuePct ?? 0) -
        (a.debtInterestShareOfRevenuePct ?? 0),
    );

  // Rank provinces strictly against provinces (and territories against
  // territories); keep sovereign federal debt standalone instead of mixing
  // sovereign and sub-national budgets into a single ranking.
  const provincialRanks = new Map<string, number>();
  const territorialRanks = new Map<string, number>();
  let provRank = 0;
  let terrRank = 0;
  for (const j of candidates) {
    if (j.level !== "provincial") continue;
    if (TERRITORY_SLUGS.has(j.slug)) {
      terrRank += 1;
      territorialRanks.set(j.id, terrRank);
    } else {
      provRank += 1;
      provincialRanks.set(j.id, provRank);
    }
  }

  return candidates.map((j) => {
    const sharePct = j.debtInterestShareOfRevenuePct!;
    const debtInt = j.debtInterestBillions!;
    const perCapitaInterest =
      j.population && j.population > 0
        ? Math.round((debtInt * 1_000_000_000) / j.population)
        : null;

    const severity: AnomalySeverity =
      sharePct >= 9 ? "high" : sharePct >= 6.5 ? "medium" : "low";
    const score = round(clamp(55 + Math.min(38, sharePct * 3.5), 0, 95), 1);

    const smallerMajorDept = j.departments.find(
      (d) =>
        d.amountBillions > 0 &&
        d.amountBillions < debtInt &&
        !isNonProgramDepartment(d.name) &&
        d.amountBillions >= debtInt * 0.4,
    );

    const jName = placeName(j.name, lang);
    const comparisonNote = smallerMajorDept
      ? isFr
        ? ` Le service de la dette dépasse ${deptName(smallerMajorDept.name, "fr")} (${formatMoney(smallerMajorDept.amountBillions, "fr")}).`
        : ` Debt servicing exceeds ${smallerMajorDept.name} (${formatBillions(smallerMajorDept.amountBillions)}).`
      : "";
    const perCapitaNote =
      perCapitaInterest !== null
        ? isFr
          ? ` (${formatCad(perCapitaInterest, "fr")} par habitant)`
          : ` (${formatCad(perCapitaInterest)} per resident)`
        : "";

    let summary: string;
    if (j.level === "federal") {
      summary = isFr
        ? `Le ${jName} a consacré ${formatMoney(debtInt, "fr")} aux intérêts de la dette publique en ${j.financialYear}, soit ${formatPct(sharePct, "fr")} des ${formatMoney(j.revenueBillions, "fr")} de revenus fédéraux totaux.${comparisonNote}`
        : `${j.name} spent ${formatBillions(debtInt)} on public debt interest in FY ${j.financialYear}, absorbing ${sharePct.toFixed(1)}% of ${formatBillions(j.revenueBillions)} in total federal revenue.${comparisonNote}`;
    } else if (TERRITORY_SLUGS.has(j.slug)) {
      const rank = territorialRanks.get(j.id) ?? 1;
      summary = isFr
        ? territorialRanks.size > 1
          ? `Au rang n° ${rank} parmi les territoires suivis, ${jName} a consacré ${formatMoney(debtInt, "fr")} aux intérêts de la dette publique en ${j.financialYear}, soit ${formatPct(sharePct, "fr")} des ${formatMoney(j.revenueBillions, "fr")} de revenus totaux.${comparisonNote}`
          : `${jName} a consacré ${formatMoney(debtInt, "fr")} aux intérêts de la dette publique en ${j.financialYear}, soit ${formatPct(sharePct, "fr")} des ${formatMoney(j.revenueBillions, "fr")} de revenus totaux.${comparisonNote}`
        : territorialRanks.size > 1
          ? `Ranked #${rank} among tracked territories, ${j.name} spent ${formatBillions(debtInt)} on public debt interest in FY ${j.financialYear}, absorbing ${sharePct.toFixed(1)}% of ${formatBillions(j.revenueBillions)} in total revenue.${comparisonNote}`
          : `${j.name} spent ${formatBillions(debtInt)} on public debt interest in FY ${j.financialYear}, absorbing ${sharePct.toFixed(1)}% of ${formatBillions(j.revenueBillions)} in total revenue.${comparisonNote}`;
    } else {
      const rank = provincialRanks.get(j.id) ?? 1;
      summary = isFr
        ? `Au rang n° ${rank} parmi les provinces suivies, ${jName} a consacré ${formatMoney(debtInt, "fr")} aux intérêts de la dette publique en ${j.financialYear}, soit ${formatPct(sharePct, "fr")} des ${formatMoney(j.revenueBillions, "fr")} de revenus totaux.${comparisonNote}`
        : `Ranked #${rank} among tracked provinces, ${j.name} spent ${formatBillions(debtInt)} on public debt interest in FY ${j.financialYear}, absorbing ${sharePct.toFixed(1)}% of ${formatBillions(j.revenueBillions)} in total revenue.${comparisonNote}`;
    }

    return {
      id: `debt_service_burden:${j.id}`,
      category: "debt_service_burden",
      severity,
      score,
      level: j.level,
      jurisdictionId: j.id,
      jurisdictionName: jName,
      financialYear: j.financialYear,
      headline: isFr
        ? `Les intérêts de la dette absorbent ${formatPct(sharePct, "fr")} des revenus (${jName}, ${formatMoney(debtInt, "fr")} en ${j.financialYear})`
        : `Debt interest takes ${sharePct.toFixed(1)}% of ${j.name} revenue (${formatBillions(debtInt)} in FY ${j.financialYear})`,
      summary,
      metricValue: round(sharePct, 2),
      metricFormatted: isFr
        ? `${formatPct(sharePct, "fr")} des rev. (${formatMoney(debtInt, "fr")})`
        : `${sharePct.toFixed(1)}% of rev (${formatBillions(debtInt)})`,
      baselineValue: round(j.revenueBillions, 3),
      baselineFormatted: isFr
        ? `${formatMoney(j.revenueBillions, "fr")} de revenus`
        : `${formatBillions(j.revenueBillions)} revenue`,
      deltaPct: round(sharePct, 1),
      contentAngle: isFr
        ? `En termes concrets, ${sharePct.toFixed(1).replace(".", ",")} cents sur chaque dollar de revenu${perCapitaNote} ont servi à payer des intérêts en ${j.financialYear}.${comparisonNote}`
        : `Translate the debt-service share into taxpayer terms: ${sharePct.toFixed(1)} cents of every revenue dollar${perCapitaNote} went to interest charges in FY ${j.financialYear}.${comparisonNote}`,
      caveat: isFr
        ? "Le fardeau du service de la dette dépend à la fois de la dette nette accumulée et des taux de refinancement. À examiner avec le ratio dette nette/PIB, la croissance du PIB nominal et la part d'emprunts consacrée aux immobilisations."
        : "Debt-service burdens reflect both accumulated net debt and interest-rate refinancing cycles. Assess alongside net debt-to-GDP, nominal GDP growth, and whether borrowing financed long-lived capital assets or operating deficits.",
      citations: buildCitations(j),
      webPath: j.webPath,
    };
  });
}

function detectDeficitPressure(
  latestJurisdictions: NormalizedJurisdiction[],
  lang: string,
): SpendingAnomaly[] {
  const anomalies: SpendingAnomaly[] = [];
  const isFr = lang === "fr";

  for (const j of latestJurisdictions) {
    if (j.surplusDeficitBillions >= 0 || j.revenueBillions <= 0) continue;

    const deficitBillions = Math.abs(j.surplusDeficitBillions);
    const deficitPctOfRev = (deficitBillions / j.revenueBillions) * 100;
    if (deficitPctOfRev < 5) continue;

    const severity: AnomalySeverity =
      deficitPctOfRev >= 10 ? "high" : deficitPctOfRev >= 7 ? "medium" : "low";
    const score = round(
      clamp(58 + Math.min(36, deficitPctOfRev * 1.9), 0, 96),
      1,
    );

    const perCapitaDeficit =
      j.population && j.population > 0
        ? Math.round((deficitBillions * 1_000_000_000) / j.population)
        : null;
    const perCapitaClause =
      perCapitaDeficit !== null
        ? isFr
          ? ` (${formatCad(perCapitaDeficit, "fr")} par habitant)`
          : ` (${formatCad(perCapitaDeficit)} per resident)`
        : "";
    const jName = placeName(j.name, lang);

    anomalies.push({
      id: `deficit_pressure:${j.id}`,
      category: "deficit_pressure",
      severity,
      score,
      level: j.level,
      jurisdictionId: j.id,
      jurisdictionName: jName,
      financialYear: j.financialYear,
      headline: isFr
        ? `${jName} affiche un déficit de ${formatMoney(deficitBillions, "fr")} (${formatPct(deficitPctOfRev, "fr")} des revenus) en ${j.financialYear}`
        : `${j.name} ran a ${formatBillions(deficitBillions)} deficit (${deficitPctOfRev.toFixed(1)}% of revenue) in FY ${j.financialYear}`,
      summary: isFr
        ? `${jName} a dépensé ${formatMoney(j.spendingBillions, "fr")} face à ${formatMoney(j.revenueBillions, "fr")} de revenus en ${j.financialYear}, dégageant un déficit de ${formatMoney(deficitBillions, "fr")}${perCapitaClause}, soit ${formatPct(deficitPctOfRev, "fr")} des revenus totaux.`
        : `${j.name} spent ${formatBillions(j.spendingBillions)} against ${formatBillions(j.revenueBillions)} in revenue during FY ${j.financialYear}, leaving a ${formatBillions(deficitBillions)} shortfall${perCapitaClause} equal to ${deficitPctOfRev.toFixed(1)}% of total revenue.`,
      metricValue: round(deficitPctOfRev, 2),
      metricFormatted: isFr
        ? `${formatPct(deficitPctOfRev, "fr")} des rev. (-${formatMoney(deficitBillions, "fr")})`
        : `${deficitPctOfRev.toFixed(1)}% of rev (-${formatBillions(deficitBillions)})`,
      baselineValue: round(j.revenueBillions, 3),
      baselineFormatted: isFr
        ? `${formatMoney(j.revenueBillions, "fr")} de revenus`
        : `${formatBillions(j.revenueBillions)} revenue`,
      deltaPct: round(-deficitPctOfRev, 1),
      contentAngle: isFr
        ? `Examiner si ce déficit de ${formatMoney(deficitBillions, "fr")} (${jName}) tient à un ralentissement cyclique des revenus, à la hausse des intérêts ou à une croissance structurelle des programmes.`
        : `Break down whether ${j.name}'s ${formatBillions(deficitBillions)} deficit reflects cyclical revenue softening, rising debt charges, or structural program growth relative to peer jurisdictions.`,
      caveat: isFr
        ? "Les déficits des comptes publics reposent sur la comptabilité d'exercice intégrale (amortissement, rajustements actuariels et passifs éventuels ponctuels) et peuvent différer des flux de trésorerie annuels."
        : "Public Accounts deficits use full accrual accounting (including non-cash amortization, pension/actuarial adjustments, and one-time contingent liabilities) and can diverge from single-year cash flow or structural multi-year fiscal paths.",
      citations: buildCitations(j),
      webPath: j.webPath,
    });
  }

  return anomalies;
}

function detectPropertyTaxOutliers(
  latestJurisdictions: NormalizedJurisdiction[],
  lang: string,
): SpendingAnomaly[] {
  const isFr = lang === "fr";
  const cities = latestJurisdictions.filter(
    (j) =>
      j.level === "municipal" &&
      !NON_COMPARABLE_PEER_CITY_SET.has(j.slug.toLowerCase()) &&
      j.propertyTaxPerCapitaCad !== null &&
      j.propertyTaxPerCapitaCad > 0,
  );
  if (cities.length < 2) return [];

  const medianPropTax = median(cities.map((c) => c.propertyTaxPerCapitaCad!));
  if (medianPropTax <= 0) return [];

  const anomalies: SpendingAnomaly[] = [];

  for (const city of cities) {
    const value = city.propertyTaxPerCapitaCad!;
    const deltaPct = ((value - medianPropTax) / medianPropTax) * 100;
    if (Math.abs(deltaPct) < 20) continue;

    const above = deltaPct > 0;
    const absDelta = Math.abs(deltaPct);
    const severity: AnomalySeverity =
      absDelta >= 35 ? "high" : absDelta >= 25 ? "medium" : "low";
    const score = round(clamp(48 + Math.min(34, absDelta * 0.85), 0, 88), 1);

    const cName = placeName(city.name, lang);
    const propTaxRevStr =
      city.propertyTaxRevenueBillions !== null
        ? isFr
          ? ` (${formatMoney(city.propertyTaxRevenueBillions, "fr")} de revenus fonciers totaux)`
          : ` (${formatBillions(city.propertyTaxRevenueBillions)} total property tax revenue)`
        : "";

    anomalies.push({
      id: `property_tax_outlier:${city.id}`,
      category: "property_tax_outlier",
      severity,
      score,
      level: city.level,
      jurisdictionId: city.id,
      jurisdictionName: cName,
      financialYear: city.financialYear,
      headline: isFr
        ? `${cName} perçoit ${formatCad(value, "fr")} par personne en impôt foncier (${formatPct(absDelta, "fr")} ${above ? "au-dessus de" : "sous"} la médiane des villes)`
        : `${city.name} collects ${formatCad(value)} per person in property tax (${absDelta.toFixed(1)}% ${above ? "above" : "below"} the city median)`,
      summary: isFr
        ? `${cName} a enregistré ${formatCad(value, "fr")} par habitant en impôt foncier en ${city.financialYear}${propTaxRevStr}, comparativement à une médiane de ${formatCad(medianPropTax, "fr")} pour les ${cities.length} municipalités suivies.`
        : `${city.name} recorded ${formatCad(value)} per resident in property taxation in FY ${city.financialYear}${propTaxRevStr}, compared with a ${formatCad(medianPropTax)} median across ${cities.length} tracked municipalities with property tax breakdowns.`,
      metricValue: value,
      metricFormatted: isFr
        ? `${formatCad(value, "fr")}/hab.`
        : `${formatCad(value)}/capita`,
      baselineValue: Math.round(medianPropTax),
      baselineFormatted: isFr
        ? `${formatCad(medianPropTax, "fr")}/hab. (médiane de ${cities.length} villes)`
        : `${formatCad(medianPropTax)}/capita (${cities.length}-city median)`,
      deltaPct: round(deltaPct, 1),
      contentAngle: isFr
        ? `Distinguer dans ces ${formatCad(value, "fr")}/hab. (${cName}) la part des taxes résidentielles de celle des immeubles commerciaux et industriels et des taxes perçues pour d'autres administrations.`
        : `Disentangle how much of ${city.name}'s ${formatCad(value)}/capita property tax figure comes from residential levies versus commercial/industrial assessment bases and pass-through provincial or regional requisitions.`,
      caveat: isFr
        ? "L'impôt foncier par personne inclut les immeubles résidentiels, commerciaux et industriels. La médiane exclut les villes percevant des taxes pour d'autres administrations (Vancouver, Edmonton, Halifax) et les villes de palier inférieur (Mississauga, Brampton). Une forte assiette commerciale ou les navetteurs peuvent hausser le total par habitant sans refléter directement le taux résidentiel."
        : "Per-capita property tax figures include both residential and commercial/industrial taxes. Peer medians exclude pass-through tax cities (Vancouver, Edmonton, Halifax) and lower-tier regional cities (Mississauga, Brampton). High commercial assessment density or commuter inflows lift per-resident totals without directly reflecting household tax rates.",
      citations: buildCitations(city),
      webPath: city.webPath,
    });
  }

  return anomalies;
}

function detectDataReconciliationDrift(
  jurisdictions: NormalizedJurisdiction[],
  validationReports: ValidationReport[],
  lang: string,
): SpendingAnomaly[] {
  const isFr = lang === "fr";
  const byId = new Map(jurisdictions.map((j) => [j.id, j]));
  const anomalies: SpendingAnomaly[] = [];

  const driftCheckCodes = new Set([
    "summary_matches_sankey_spending",
    "spending_tree_reconciles",
    "revenue_tree_reconciles",
    "ministries_sum_reconciles",
  ]);

  for (const report of validationReports) {
    const j = byId.get(report.id);
    if (!j) continue;

    for (const check of report.checks) {
      if (
        !driftCheckCodes.has(check.code) ||
        check.diffPct === undefined ||
        check.diffPct <= 1.0
      ) {
        continue;
      }

      const diffPct = check.diffPct;
      const severity: AnomalySeverity =
        diffPct >= 10 ? "high" : diffPct >= 3 ? "medium" : "low";
      const score = round(
        clamp(40 + Math.min(40, Math.log1p(diffPct) * 7.5), 0, 85),
        1,
      );

      const expectedNum =
        typeof check.expected === "number" ? check.expected : undefined;
      const actualNum =
        typeof check.actual === "number" ? check.actual : diffPct;

      const labelMap: Record<string, string> = isFr
        ? {
            summary_matches_sankey_spending:
              "total de summary.json vs dépenses de sankey.json",
            spending_tree_reconciles: "postes de dépenses vs total sankey.json",
            revenue_tree_reconciles: "postes de revenus vs total sankey.json",
            ministries_sum_reconciles:
              "somme des ministères vs total summary.json",
          }
        : {
            summary_matches_sankey_spending:
              "summary.json total vs sankey.json spending",
            spending_tree_reconciles: "sankey.json spending leaves vs total",
            revenue_tree_reconciles: "sankey.json revenue leaves vs total",
            ministries_sum_reconciles:
              "summary.json ministries sum vs summary total",
          };
      const checkLabel = labelMap[check.code] ?? check.code;
      const jName = placeName(j.name, lang);

      anomalies.push({
        id: `data_reconciliation_drift:${report.id}:${check.code}`,
        category: "data_reconciliation_drift",
        severity,
        score,
        level: j.level,
        jurisdictionId: j.id,
        jurisdictionName: jName,
        financialYear: j.financialYear,
        headline: isFr
          ? `Écart de rapprochement (${formatPct(diffPct, "fr")}) pour ${jName} ${j.year} : ${checkLabel}`
          : `Data reconciliation drift (${diffPct.toFixed(1)}%) in ${j.name} ${j.year}: ${checkLabel}`,
        summary: isFr
          ? `La vérification interne a relevé un écart de ${diffPct.toFixed(2).replace(".", ",")} % dans ${report.path} : ${check.message}.`
          : `Repository audit found a ${diffPct.toFixed(2)}% discrepancy in ${report.path}: ${check.message}.`,
        metricValue: round(actualNum, 4),
        metricFormatted:
          typeof check.actual === "number"
            ? isFr
              ? `${formatMoney(check.actual, "fr")} (écart de ${formatPct(diffPct, "fr")})`
              : `${formatBillions(check.actual)} (${diffPct.toFixed(1)}% drift)`
            : isFr
              ? `écart de ${formatPct(diffPct, "fr")}`
              : `${diffPct.toFixed(1)}% drift`,
        baselineValue:
          expectedNum !== undefined ? round(expectedNum, 4) : undefined,
        baselineFormatted:
          expectedNum !== undefined
            ? formatMoney(expectedNum, lang)
            : undefined,
        deltaPct: round(diffPct, 2),
        contentAngle: isFr
          ? `Contrôle qualité des données : rapprocher ${report.path}/summary.json et sankey.json de la source officielle avant publication.`
          : `Data QA action item for Product & Data: reconcile ${report.path}/summary.json and sankey.json against the audited primary source before quoting sub-totals externally.`,
        caveat: isFr
          ? "Ce signalement porte sur un écart interne de rapprochement dans le jeu de données Canada Spends, et non sur une erreur dans les états financiers publics."
          : "This flag reflects an internal reconciliation discrepancy in the Canada Spends dataset (such as unit scaling or operating vs consolidated scope mismatch), not an error in government financial statements.",
        citations: buildCitations(j),
        webPath: j.webPath,
      });
    }
  }

  return anomalies;
}

export function sortAnomalies(anomalies: SpendingAnomaly[]): SpendingAnomaly[] {
  return [...anomalies].sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (SEVERITY_RANK[b.severity] !== SEVERITY_RANK[a.severity]) {
      return SEVERITY_RANK[b.severity] - SEVERITY_RANK[a.severity];
    }
    const aDelta = Math.abs(a.deltaPct ?? 0);
    const bDelta = Math.abs(b.deltaPct ?? 0);
    if (bDelta !== aDelta) return bDelta - aDelta;
    return a.id.localeCompare(b.id);
  });
}

export function detectMacroAnomaliesFromData(
  jurisdictions: NormalizedJurisdiction[],
  validationReports: ValidationReport[],
  options: MacroAnomalyOptions = {},
): SpendingAnomaly[] {
  const lang = options.lang ?? "en";
  const seriesMap = groupSeriesByJurisdiction(jurisdictions);
  const latestJurisdictions = getLatestByJurisdiction(jurisdictions);

  const raw: SpendingAnomaly[] = [
    ...detectYoYTotalSpendingJumps(seriesMap, lang),
    ...detectYoYDepartmentSurges(seriesMap, lang),
    ...detectPerCapitaPeerOutliers(latestJurisdictions, lang),
    ...detectDebtServiceBurden(latestJurisdictions, lang),
    ...detectDeficitPressure(latestJurisdictions, lang),
    ...detectPropertyTaxOutliers(latestJurisdictions, lang),
    ...(options.includeDataAudit
      ? detectDataReconciliationDrift(jurisdictions, validationReports, lang)
      : []),
  ];

  let filtered = raw;
  if (options.level) {
    filtered = filtered.filter((a) => a.level === options.level);
  }
  if (options.severity) {
    filtered = filtered.filter((a) => a.severity === options.severity);
  }
  if (options.category) {
    filtered = filtered.filter((a) => a.category === options.category);
  }

  const sorted = sortAnomalies(filtered);
  if (options.limit !== undefined && options.limit > 0) {
    return sorted.slice(0, options.limit);
  }
  return sorted;
}

export function detectMacroAnomalies(
  options: MacroAnomalyOptions = {},
): SpendingAnomaly[] {
  const jurisdictions = loadAllJurisdictions();
  const validationReports = options.includeDataAudit
    ? validateAllJurisdictions()
    : [];
  return detectMacroAnomaliesFromData(
    jurisdictions,
    validationReports,
    options,
  );
}
