import type { SpendingAnomaly } from "@/lib/anomalies/types";
import {
  getBudgetPeerGroup,
  isTerritorySlug,
  type NormalizedJurisdiction,
} from "@/lib/budgets/schema";
import { translateDataLabel } from "@/lib/dataLabelsFr";
import { formatBudgetAmount, formatPerPerson, formatShare } from "@/lib/format";
import { cleanSourceLabel } from "@/lib/home/budgetView";

export type CompareScope = "provincial" | "territorial" | "municipal";

export type CompareMetricKey =
  | "perCapitaSpendingCad"
  | "spendingBillions"
  | "surplusDeficitBillions"
  | "debtInterestShareOfRevenuePct"
  | "propertyTaxPerCapitaCad";

export type CompareViewMode = "rank" | "head2head";

export interface CompareUrlState {
  scope: CompareScope;
  metric: CompareMetricKey;
  a?: string;
  b?: string;
  view?: CompareViewMode;
}

const PROVINCIAL_METRICS: readonly CompareMetricKey[] = [
  "perCapitaSpendingCad",
  "spendingBillions",
  "surplusDeficitBillions",
  "debtInterestShareOfRevenuePct",
];

const MUNICIPAL_METRICS: readonly CompareMetricKey[] = [
  "perCapitaSpendingCad",
  "spendingBillions",
  "surplusDeficitBillions",
  "propertyTaxPerCapitaCad",
];

function firstParam(
  value: string | string[] | null | undefined,
): string | undefined {
  if (Array.isArray(value)) return value[0];
  return value ?? undefined;
}

function readParam(
  input: URLSearchParams | Record<string, string | string[] | undefined>,
  key: string,
): string | undefined {
  if (input instanceof URLSearchParams) {
    return input.get(key) ?? undefined;
  }
  return firstParam(input[key]);
}

export function normalizeLang(lang: string | null | undefined): "en" | "fr" {
  return lang === "fr" ? "fr" : "en";
}

function isTerritoryJurisdictionId(id: string | undefined): boolean {
  if (!id) return false;
  const parts = id.toLowerCase().split("/");
  return (
    parts[0] === "provincial" && Boolean(parts[1]) && isTerritorySlug(parts[1])
  );
}

export function filterByCompareScope<
  T extends Pick<NormalizedJurisdiction, "level" | "slug">,
>(jurisdictions: readonly T[], scope: CompareScope): T[] {
  return jurisdictions.filter((j) => getBudgetPeerGroup(j) === scope);
}

export function parseCompareUrlState(
  input: URLSearchParams | Record<string, string | string[] | undefined>,
): CompareUrlState {
  const rawScope = readParam(input, "scope");
  const a = readParam(input, "a")?.trim() || undefined;
  const b = readParam(input, "b")?.trim() || undefined;

  let scope: CompareScope;
  if (rawScope === "municipal") {
    scope = "municipal";
  } else if (rawScope === "territorial") {
    scope = "territorial";
  } else if (
    !rawScope &&
    (isTerritoryJurisdictionId(a) || isTerritoryJurisdictionId(b))
  ) {
    scope = "territorial";
  } else {
    scope = "provincial";
  }

  const rawMetric = readParam(input, "metric") as CompareMetricKey | undefined;
  const allowedMetrics =
    scope === "municipal" ? MUNICIPAL_METRICS : PROVINCIAL_METRICS;
  const metric: CompareMetricKey =
    rawMetric && allowedMetrics.includes(rawMetric)
      ? rawMetric
      : "perCapitaSpendingCad";

  const rawView = readParam(input, "view");
  const view: CompareViewMode | undefined =
    rawView === "head2head" || rawView === "rank" ? rawView : undefined;

  return { scope, metric, a, b, view };
}

export function serializeCompareQuery(state: CompareUrlState): string {
  const sp = new URLSearchParams();
  if (state.scope !== "provincial") sp.set("scope", state.scope);
  if (state.metric !== "perCapitaSpendingCad") sp.set("metric", state.metric);
  if (state.a) sp.set("a", state.a);
  if (state.b) sp.set("b", state.b);
  if (state.view) sp.set("view", state.view);
  return sp.toString();
}

export function comparePagePath(state: CompareUrlState, lang = "en"): string {
  const locale = normalizeLang(lang);
  const query = serializeCompareQuery(state);
  return query ? `/${locale}/compare?${query}` : `/${locale}/compare`;
}

export function compareCardImagePath(
  state: CompareUrlState,
  lang = "en",
  options?: { download?: boolean },
): string {
  const locale = normalizeLang(lang);
  const sp = new URLSearchParams(serializeCompareQuery(state));
  if (options?.download) sp.set("download", "1");
  const query = sp.toString();
  return query ? `/${locale}/og/compare?${query}` : `/${locale}/og/compare`;
}

export function compareEmbedPath(state: CompareUrlState, lang = "en"): string {
  const locale = normalizeLang(lang);
  const query = serializeCompareQuery(state);
  return query
    ? `/${locale}/embed/compare?${query}`
    : `/${locale}/embed/compare`;
}

export function budgetCardImagePath(
  jurisdictionId: string,
  lang = "en",
  options?: { download?: boolean },
): string {
  const locale = normalizeLang(lang);
  const sp = new URLSearchParams({ id: jurisdictionId });
  if (options?.download) sp.set("download", "1");
  return `/${locale}/og/budget?${sp.toString()}`;
}

export function budgetEmbedPath(jurisdictionId: string, lang = "en"): string {
  const locale = normalizeLang(lang);
  const sp = new URLSearchParams({ id: jurisdictionId });
  return `/${locale}/embed/budget?${sp.toString()}`;
}

export function outlierSharePath(anomalyId: string, lang = "en"): string {
  const locale = normalizeLang(lang);
  const sp = new URLSearchParams({ id: anomalyId });
  return `/${locale}/leads?${sp.toString()}`;
}

export function outlierCardImagePath(
  anomalyId: string,
  lang = "en",
  options?: { download?: boolean },
): string {
  const locale = normalizeLang(lang);
  const sp = new URLSearchParams({ id: anomalyId });
  if (options?.download) sp.set("download", "1");
  return `/${locale}/og/outlier?${sp.toString()}`;
}

export function outlierEmbedPath(anomalyId: string, lang = "en"): string {
  const locale = normalizeLang(lang);
  const sp = new URLSearchParams({ id: anomalyId });
  return `/${locale}/embed/outlier?${sp.toString()}`;
}

export function buildIframeSnippet(
  embedUrl: string,
  title: string,
  height = 460,
): string {
  const escapedTitle = title.replace(/"/g, "&quot;");
  return `<iframe src="${embedUrl}" title="${escapedTitle}" width="100%" height="${height}" style="border:0;max-width:100%;" loading="lazy"></iframe>`;
}

export function formatBudgetCitation(
  j: Pick<
    NormalizedJurisdiction,
    | "name"
    | "financialYear"
    | "spendingBillions"
    | "revenueBillions"
    | "surplusDeficitBillions"
    | "perCapitaSpendingCad"
    | "sourceUrl"
    | "sources"
  >,
  pageUrl: string,
  lang = "en",
): string {
  const isFr = lang === "fr";
  const name = translateDataLabel(j.name, lang);
  const spending = formatBudgetAmount(j.spendingBillions, lang);
  const balanceAbs = formatBudgetAmount(
    Math.abs(j.surplusDeficitBillions),
    lang,
  );
  const balanceText =
    j.surplusDeficitBillions < 0
      ? isFr
        ? `déficit de ${balanceAbs}`
        : `${balanceAbs} deficit`
      : isFr
        ? `surplus de ${balanceAbs}`
        : `${balanceAbs} surplus`;
  const perPerson =
    j.perCapitaSpendingCad !== null
      ? isFr
        ? `, ${formatPerPerson(j.perCapitaSpendingCad, lang)}/hab.`
        : `, ${formatPerPerson(j.perCapitaSpendingCad, lang)} per person`
      : "";
  const primary = j.sources[0];
  const sourceLine = primary
    ? `${cleanSourceLabel(primary.label)}: ${primary.url}`
    : j.sourceUrl;

  const headline = isFr
    ? `${name} (${j.financialYear}) : ${spending} de dépenses, ${balanceText}${perPerson}.`
    : `${name} (FY ${j.financialYear}): ${spending} spent, ${balanceText}${perPerson}.`;

  const lines = [headline, `Source: ${sourceLine}`];
  if (pageUrl) lines.push(`Canada Spends: ${pageUrl}`);
  return lines.join("\n");
}

export function formatOutlierCitation(
  lead: SpendingAnomaly,
  shareUrl: string,
): string {
  const primary = lead.citations[0];
  const sourceLine = primary
    ? `${cleanSourceLabel(primary.label)}: ${primary.url}`
    : "";
  const lines = [lead.headline];
  if (sourceLine) {
    lines.push(`Source: ${sourceLine}`);
  }
  if (shareUrl) {
    lines.push(`Canada Spends: ${shareUrl}`);
  }
  return lines.join("\n");
}

export function formatCompareCitation(
  a: NormalizedJurisdiction,
  b: NormalizedJurisdiction,
  shareUrl: string,
  lang = "en",
): string {
  const isFr = lang === "fr";
  const nameA = translateDataLabel(a.name, lang);
  const nameB = translateDataLabel(b.name, lang);
  const spendA = formatBudgetAmount(a.spendingBillions, lang);
  const spendB = formatBudgetAmount(b.spendingBillions, lang);
  const ppA =
    a.perCapitaSpendingCad !== null
      ? formatPerPerson(a.perCapitaSpendingCad, lang)
      : null;
  const ppB =
    b.perCapitaSpendingCad !== null
      ? formatPerPerson(b.perCapitaSpendingCad, lang)
      : null;
  const deltaStr =
    a.perCapitaSpendingCad && b.perCapitaSpendingCad
      ? ` (${formatShare(((b.perCapitaSpendingCad - a.perCapitaSpendingCad) / a.perCapitaSpendingCad) * 100, lang, { signed: true })})`
      : "";

  const headline =
    ppA && ppB
      ? isFr
        ? `${nameA} (${spendA}, ${ppA}/hab.) c. ${nameB} (${spendB}, ${ppB}/hab.)${deltaStr}.`
        : `${nameA} (${spendA}, ${ppA}/person) vs ${nameB} (${spendB}, ${ppB}/person)${deltaStr}.`
      : isFr
        ? `${nameA} (${spendA}) c. ${nameB} (${spendB}).`
        : `${nameA} (${spendA}) vs ${nameB} (${spendB}).`;

  const sources = [a.sourceUrl, b.sourceUrl].filter(Boolean);
  const lines = [headline];
  if (sources.length > 0) lines.push(`Sources: ${sources.join(" | ")}`);
  if (shareUrl) lines.push(`Canada Spends: ${shareUrl}`);
  return lines.join("\n");
}
