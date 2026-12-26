import type { AnomalyCategory, SpendingAnomaly } from "@/lib/anomalies/types";

/**
 * City totals that include taxes collected for other authorities
 * (Vancouver $965.9M, Edmonton $533.7M, Halifax $208.7M in FY 2024-25, per
 * each statement's notes). Calgary and Ottawa report theirs net, so per-person
 * comparisons against these three are not like for like.
 */
export const PASS_THROUGH_TAX_CITIES = ["vancouver", "edmonton", "halifax"];

/**
 * Lower-tier municipalities in a two-tier regional government (Region of Peel)
 * whose statements exclude regional taxes and services (policing, paramedics,
 * water, wastewater, waste, social housing), making per-person comparisons
 * against single-tier cities unlike for like.
 */
export const LOWER_TIER_CITIES = ["mississauga", "brampton"];

export const NON_COMPARABLE_PEER_CITIES = [
  ...PASS_THROUGH_TAX_CITIES,
  ...LOWER_TIER_CITIES,
];

export const NON_COMPARABLE_PEER_CITY_SET: ReadonlySet<string> = new Set(
  NON_COMPARABLE_PEER_CITIES,
);

/**
 * The engine's own caveat: swings this large usually mean programs moved
 * between ministries.
 */
const REORGANIZATION_PCT = 75;

const HOME_CATEGORIES: ReadonlySet<AnomalyCategory> = new Set([
  "deficit_pressure",
  "debt_service_burden",
  "yoy_total_spending_jump",
  "yoy_department_surge",
  "per_capita_peer_outlier",
  "property_tax_outlier",
]);

export function isLikelyReorganization(anomaly: SpendingAnomaly): boolean {
  return (
    anomaly.category === "yoy_department_surge" &&
    Math.abs(anomaly.deltaPct ?? 0) >= REORGANIZATION_PCT
  );
}

function isComparable(anomaly: SpendingAnomaly): boolean {
  switch (anomaly.category) {
    case "yoy_department_surge":
      return !isLikelyReorganization(anomaly);
    case "per_capita_peer_outlier":
    case "property_tax_outlier":
      return !NON_COMPARABLE_PEER_CITIES.some((slug) =>
        anomaly.jurisdictionId.includes(`/${slug}/`),
      );
    default:
      return true;
  }
}

/**
 * One comparable finding of each kind, spread over as many governments as
 * possible. Kinds with the fewest candidates choose first. Expects and keeps
 * engine order (highest score first).
 */
export function selectHomeFindings(
  anomalies: SpendingAnomaly[],
): SpendingAnomaly[] {
  const byCategory = new Map<AnomalyCategory, SpendingAnomaly[]>();
  for (const a of anomalies) {
    if (!HOME_CATEGORIES.has(a.category) || !isComparable(a)) continue;
    byCategory.set(a.category, [...(byCategory.get(a.category) ?? []), a]);
  }

  const picked = new Map<string, SpendingAnomaly>();
  const scarcestFirst = [...byCategory.values()].sort(
    (a, b) => a.length - b.length,
  );
  for (const candidates of scarcestFirst) {
    const pick = candidates.find((c) => !picked.has(c.jurisdictionName));
    if (pick) picked.set(pick.jurisdictionName, pick);
  }

  const chosen = new Set(picked.values());
  return anomalies.filter((a) => chosen.has(a));
}
