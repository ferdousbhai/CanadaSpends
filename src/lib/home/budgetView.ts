import {
  getBudgetPeerGroup,
  type BudgetPeerGroup,
  type JurisdictionLevel,
  type NormalizedCategory,
  type NormalizedJurisdiction,
} from "@/lib/budgets/schema";

type FlowKind = "revenue" | "deficit" | "spending" | "surplus";

export interface Flow {
  id: string;
  kind: FlowKind;
  /** Source name, untranslated. Empty for the folded tail, deficit and surplus. */
  name: string;
  /** Number of smaller lines folded into this flow, when it is the tail. */
  foldedCount?: number;
  amountBillions: number;
  /** Share of revenue for revenue and surplus, of spending for spending and deficit. */
  sharePct: number;
  perPersonCad: number | null;
  href: string;
}

export interface BudgetView {
  id: string;
  level: JurisdictionLevel;
  peerGroup: BudgetPeerGroup;
  slug: string;
  name: string;
  year: string;
  financialYear: string;
  href: string;
  source: { label: string; url: string } | null;
  spendingBillions: number;
  revenueBillions: number;
  balanceBillions: number;
  perPersonCad: number | null;
  debtInterestPct: number | null;
  /** Both sides sum to the larger of revenue and spending. */
  inflows: Flow[];
  outflows: Flow[];
}

const FEDERAL_SPENDING = "/federal/spending";

/** Federal lines that belong to one department; the rest span several. */
const FEDERAL_DEPARTMENT_PATHS: Record<string, string> = {
  // FY 2025-26 / restated FY 2024-25 Public Accounts segment names
  "Finance and National Revenue": "department-of-finance",
  "Employment and Workforce Development":
    "employment-and-social-development-canada",
  "Indigenous Services": "indigenous-services-and-northern-affairs",
  "Crown-Indigenous Relations and Northern Affairs":
    "indigenous-services-and-northern-affairs",
  // Legacy FY 2023-24 Public Accounts segment names
  Finance: "department-of-finance",
  "Employment and Social Development":
    "employment-and-social-development-canada",
  "National Revenue": "canada-revenue-agency",
  "Indigenous Services and Crown-Indigenous Relations":
    "indigenous-services-and-northern-affairs",
  "National Defence": "national-defence",
  "Public Safety": "public-safety-canada",
  "Housing, Infrastructure and Communities":
    "housing-infrastructure-communities",
  Health: "health-canada",
  "Innovation, Science and Industry": "innovation-science-and-industry",
  "Global Affairs": "global-affairs-canada",
  "Immigration, Refugees and Citizenship":
    "immigration-refugees-and-citizenship",
  "Public Services and Procurement": "public-services-and-procurement-canada",
  Transport: "transport-canada",
  "Veterans Affairs": "veterans-affairs",
};

const MAX_NAMED_FLOWS = 8;
const MIN_NAMED_SHARE = 0.005;

export function cleanFlowName(name: string): string {
  return name.replace(/^Revenue → /, "").replace(/^Ministry of /, "");
}

export function cleanSourceLabel(label: string): string {
  return label.replace(/\s+—\s+/g, ", ");
}

export function localizeSourceLabel(raw: string, lang: string): string {
  if (lang !== "fr") return raw;
  return raw
    .replace(/^Public Accounts of Canada\b/i, "Comptes publics du Canada")
    .replace(/^Public Accounts\b/i, "Comptes publics")
    .replace(/^Statistics Canada Table\b/i, "Tableau de Statistique Canada")
    .replace(
      /\(Audited Consolidated Financial Statements\)/gi,
      "(états financiers consolidés vérifiés)",
    );
}

/**
 * Keeps the largest lines by name and folds the rest into one net remainder,
 * so the flows always add up to the published total. Consolidation offsets
 * (negative lines) land in the remainder.
 */
export function foldCategories(
  categories: Pick<NormalizedCategory, "name" | "amountBillions">[],
  totalBillions: number,
): Array<{ name: string; amountBillions: number; foldedCount?: number }> {
  const sorted = [...categories].sort(
    (a, b) => b.amountBillions - a.amountBillions,
  );
  let count = sorted.filter(
    (c) => c.amountBillions >= totalBillions * MIN_NAMED_SHARE,
  ).length;
  if (count > MAX_NAMED_FLOWS && sorted.length > MAX_NAMED_FLOWS + 1) {
    count = MAX_NAMED_FLOWS;
  }

  const remainderAfter = (n: number) =>
    totalBillions -
    sorted.slice(0, n).reduce((s, c) => s + c.amountBillions, 0);
  while (count > 1 && remainderAfter(count) < -1e-6) count--;

  const named = sorted.slice(0, count).map((c) => ({
    name: cleanFlowName(c.name),
    amountBillions: c.amountBillions,
  }));
  const folded = sorted.slice(count);
  const remainder = Number(remainderAfter(count).toFixed(6));
  if (remainder <= 1e-6) return named;
  if (folded.length === 1) {
    return [
      ...named,
      { name: cleanFlowName(folded[0].name), amountBillions: remainder },
    ];
  }
  return [
    ...named,
    { name: "", amountBillions: remainder, foldedCount: folded.length },
  ];
}

function toBudgetView(j: NormalizedJurisdiction): BudgetView {
  const perPerson = (billions: number) =>
    j.population ? Math.round((billions * 1e9) / j.population) : null;
  const share = (billions: number, total: number) =>
    total > 0 ? (billions / total) * 100 : 0;

  const toFlows = (
    kind: "revenue" | "spending",
    categories: NormalizedCategory[],
    total: number,
  ): Flow[] =>
    foldCategories(categories, total).map((c, index) => ({
      id: `${kind}-${index}`,
      kind,
      name: c.name,
      ...(c.foldedCount ? { foldedCount: c.foldedCount } : {}),
      amountBillions: c.amountBillions,
      sharePct: share(c.amountBillions, total),
      perPersonCad: perPerson(c.amountBillions),
      href:
        kind === "spending" &&
        j.level === "federal" &&
        FEDERAL_DEPARTMENT_PATHS[c.name]
          ? `${FEDERAL_SPENDING}/${FEDERAL_DEPARTMENT_PATHS[c.name]}`
          : j.webPath,
    }));

  const balanceFlow = (kind: "deficit" | "surplus", total: number): Flow => {
    const amount = Math.abs(j.surplusDeficitBillions);
    return {
      id: kind,
      kind,
      name: "",
      amountBillions: amount,
      sharePct: share(amount, total),
      perPersonCad: perPerson(amount),
      href: j.webPath,
    };
  };

  const inflows = toFlows("revenue", j.revenueStreams, j.revenueBillions);
  const outflows = toFlows("spending", j.departments, j.spendingBillions);
  if (j.surplusDeficitBillions < 0) {
    inflows.push(balanceFlow("deficit", j.spendingBillions));
  } else if (j.surplusDeficitBillions > 0) {
    outflows.push(balanceFlow("surplus", j.revenueBillions));
  }

  const source = j.sources[0] ?? null;
  return {
    id: j.id,
    level: j.level,
    peerGroup: getBudgetPeerGroup(j),
    slug: j.slug,
    name: j.name,
    year: j.year,
    financialYear: j.financialYear,
    href: j.webPath,
    source: source && {
      label: cleanSourceLabel(source.label),
      url: source.url,
    },
    spendingBillions: j.spendingBillions,
    revenueBillions: j.revenueBillions,
    balanceBillions: j.surplusDeficitBillions,
    perPersonCad: j.perCapitaSpendingCad,
    debtInterestPct: j.debtInterestShareOfRevenuePct,
    inflows,
    outflows,
  };
}

const PEER_GROUP_ORDER: Record<BudgetPeerGroup, number> = {
  federal: 0,
  provincial: 1,
  territorial: 2,
  municipal: 3,
};

/** Federal, then provinces, territories, and cities, each by spending. */
export function toBudgetViews(
  jurisdictions: NormalizedJurisdiction[],
): BudgetView[] {
  return jurisdictions
    .map(toBudgetView)
    .sort(
      (a, b) =>
        PEER_GROUP_ORDER[a.peerGroup] - PEER_GROUP_ORDER[b.peerGroup] ||
        b.spendingBillions - a.spendingBillions,
    );
}
