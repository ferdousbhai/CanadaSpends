import {
  type BudgetPeerGroup,
  type JurisdictionLevel,
  isTerritorySlug,
} from "@/lib/budgets/schema";
import { BASE_URL } from "@/lib/constants";
import { formatShare } from "@/lib/format";
import { cleanSourceLabel } from "@/lib/home/budgetView";
import {
  NON_COMPARABLE_PEER_CITIES,
  isLikelyReorganization,
} from "@/lib/home/findings";
import {
  normalizeLang,
  outlierCardImagePath,
  outlierSharePath,
} from "@/lib/share";
import { sortAnomalies } from "./engine";
import { AnomalyCategory, SpendingAnomaly } from "./types";

export const X_POST_MAX_LENGTH = 280;
export const DEFAULT_WEEKLY_DIGEST_LIMIT = 7;

export interface BriefingOptions {
  lang?: string;
  origin?: string;
  limit?: number;
  title?: string;
  generatedAt?: string;
}

export interface WeeklyDigest {
  title: string;
  lang: "en" | "fr";
  origin: string;
  generatedAt?: string;
  leads: SpendingAnomaly[];
  posts: string[];
  xThread: string;
  markdown: string;
}

const CATEGORY_LABELS_EN: Record<AnomalyCategory, string> = {
  yoy_total_spending_jump: "Total spending (1-yr)",
  yoy_department_surge: "Department (1-yr)",
  per_capita_peer_outlier: "Per-person spending",
  debt_service_burden: "Debt interest",
  deficit_pressure: "Deficit",
  property_tax_outlier: "Property tax",
  data_reconciliation_drift: "Data check",
  granular_large_award: "Large federal award",
  granular_vendor_concentration: "Vendor concentration",
};

const CATEGORY_LABELS_FR: Record<AnomalyCategory, string> = {
  yoy_total_spending_jump: "Dépenses totales (1 an)",
  yoy_department_surge: "Ministère (1 an)",
  per_capita_peer_outlier: "Dépenses par personne",
  debt_service_burden: "Intérêts de la dette",
  deficit_pressure: "Déficit",
  property_tax_outlier: "Impôt foncier",
  data_reconciliation_drift: "Vérification",
  granular_large_award: "Contrat fédéral",
  granular_vendor_concentration: "Concentration fournisseurs",
};

const PEER_GROUP_LABELS_EN: Record<BudgetPeerGroup, string> = {
  federal: "Federal",
  provincial: "Provincial",
  territorial: "Territorial",
  municipal: "Municipal",
};

const PEER_GROUP_LABELS_FR: Record<BudgetPeerGroup, string> = {
  federal: "Fédéral",
  provincial: "Provincial",
  territorial: "Territorial",
  municipal: "Municipal",
};

function anomalyPeerGroup(lead: SpendingAnomaly): BudgetPeerGroup {
  if (lead.level === "federal") return "federal";
  if (lead.level === "municipal") return "municipal";
  const slug = lead.jurisdictionId.toLowerCase().split("/")[1] ?? "";
  return isTerritorySlug(slug) ? "territorial" : "provincial";
}

function isGranularCategory(category: AnomalyCategory): boolean {
  return (
    category === "granular_large_award" ||
    category === "granular_vendor_concentration"
  );
}

function normalizeOrigin(origin?: string): string {
  const trimmed = origin?.trim();
  return (trimmed && trimmed.length > 0 ? trimmed : BASE_URL).replace(
    /\/+$/,
    "",
  );
}

function sanitizeProse(text: string): string {
  return text
    .replace(/\s*\u2014\s*/g, ", ")
    .replace(/\r?\n+/g, " ")
    .replace(/\s{2,}/g, " ")
    .trim();
}

function ensurePeriod(text: string): string {
  const clean = text.trim();
  if (!clean) return clean;
  return /[.!?]$/.test(clean) ? clean : `${clean}.`;
}

function truncateWords(text: string, maxLength: number): string {
  if (maxLength <= 0) return "";
  if (text.length <= maxLength) return text;
  if (maxLength <= 3) return text.slice(0, maxLength);
  const cutoff = maxLength - 3;
  const slice = text.slice(0, cutoff);
  const lastSpace = slice.lastIndexOf(" ");
  const trimmed =
    lastSpace >= Math.floor(cutoff * 0.5) ? slice.slice(0, lastSpace) : slice;
  return `${trimmed.replace(/[,:;.\s-]+$/, "")}...`;
}

function isRevenueShareCategory(category: AnomalyCategory): boolean {
  return category === "deficit_pressure" || category === "debt_service_burden";
}

function formatTableDelta(lead: SpendingAnomaly, locale: "en" | "fr"): string {
  if (lead.deltaPct === undefined) return "-";
  if (isRevenueShareCategory(lead.category)) {
    return formatShare(lead.metricValue, locale);
  }
  return formatShare(lead.deltaPct, locale, { signed: true });
}

function formatDateStamp(generatedAt?: string): string | null {
  if (!generatedAt) return null;
  const trimmed = generatedAt.trim();
  if (!trimmed) return null;
  const isoDateMatch = /^(\d{4}-\d{2}-\d{2})/.exec(trimmed);
  if (isoDateMatch) return isoDateMatch[1];
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toISOString().slice(0, 10);
}

function jurisdictionKey(anomaly: SpendingAnomaly): string {
  const stripped = anomaly.jurisdictionId
    .trim()
    .toLowerCase()
    .replace(/\/(\d{4}(?:-\d{2,4})?)$/, "");
  return (
    stripped || `${anomaly.level}:${anomaly.jurisdictionName.toLowerCase()}`
  );
}

function isComparableDigestLead(anomaly: SpendingAnomaly): boolean {
  if (anomaly.category === "data_reconciliation_drift") {
    return false;
  }
  if (isLikelyReorganization(anomaly)) {
    return false;
  }
  if (
    anomaly.category === "per_capita_peer_outlier" ||
    anomaly.category === "property_tax_outlier"
  ) {
    const idLower = anomaly.jurisdictionId.toLowerCase();
    if (
      NON_COMPARABLE_PEER_CITIES.some(
        (slug) => idLower.includes(`/${slug}/`) || idLower.endsWith(`/${slug}`),
      )
    ) {
      return false;
    }
  }
  return true;
}

function sanitizeDigestLead(lead: SpendingAnomaly): SpendingAnomaly {
  return {
    ...lead,
    jurisdictionName: sanitizeProse(lead.jurisdictionName),
    headline: sanitizeProse(lead.headline),
    summary: sanitizeProse(lead.summary),
    metricFormatted: sanitizeProse(lead.metricFormatted),
    ...(lead.baselineFormatted !== undefined
      ? { baselineFormatted: sanitizeProse(lead.baselineFormatted) }
      : {}),
    contentAngle: sanitizeProse(lead.contentAngle),
    caveat: sanitizeProse(lead.caveat),
    citations: lead.citations.map((cite) => ({
      ...cite,
      label: sanitizeProse(cleanSourceLabel(cite.label)),
    })),
  };
}

function buildLeadShareUrl(
  lead: SpendingAnomaly,
  lang: "en" | "fr",
  origin: string,
): string {
  if (isGranularCategory(lead.category)) {
    if (/^https?:\/\//i.test(lead.webPath)) return lead.webPath;
    const cleanPath = lead.webPath.startsWith("/")
      ? lead.webPath
      : `/${lead.webPath}`;
    const stripped = cleanPath.replace(/^\/(en|fr)(?=\/|$)/, "") || "/";
    return `${origin}/${lang}${stripped}`;
  }
  return `${origin}${outlierSharePath(lead.id, lang)}`;
}

function formatBaselineContext(
  lead: SpendingAnomaly,
  lang: "en" | "fr",
): string {
  const raw = lead.baselineFormatted
    ? sanitizeProse(lead.baselineFormatted)
    : "";
  if (!raw) return "";
  const isFr = lang === "fr";
  switch (lead.category) {
    case "deficit_pressure":
    case "debt_service_burden":
      return isFr ? `Sur ${raw}.` : `On ${raw}.`;
    case "yoy_total_spending_jump":
    case "yoy_department_surge":
      return isFr ? `Contre ${raw}.` : `From ${raw}.`;
    default:
      return isFr ? `c. ${raw}.` : `vs ${raw}.`;
  }
}

function formatShortSource(lead: SpendingAnomaly, lang: "en" | "fr"): string {
  const primary = lead.citations[0];
  if (!primary?.label) return "";
  const label = sanitizeProse(cleanSourceLabel(primary.label));
  if (!label) return "";
  return lang === "fr"
    ? ensurePeriod(`Source : ${label}`)
    : ensurePeriod(`Source: ${label}`);
}

function toOneLineCaveat(caveat: string): string {
  const clean = sanitizeProse(caveat)
    .replace(/^Figures are drawn from [^.]+\.\s+/i, "")
    .replace(/^Chiffres tirés des annexes ministérielles[^.]+\.\s+/i, "");
  const sentenceEnd = /[.!?](?:\s+|$)/.exec(clean);
  if (!sentenceEnd) return ensurePeriod(clean);
  return clean.slice(0, sentenceEnd.index + 1).trim();
}

function escapeMarkdownCell(text: string): string {
  return sanitizeProse(text).replace(/\|/g, "\\|");
}

function escapeMarkdownAlt(text: string): string {
  return sanitizeProse(text).replace(/[[\]]/g, "");
}

function defaultDigestTitle(lang: "en" | "fr", customTitle?: string): string {
  const trimmed = customTitle ? sanitizeProse(customTitle) : "";
  if (trimmed) return trimmed;
  return lang === "fr" ? "Canada Spends Hebdo" : "Canada Spends Weekly";
}

function formatLevelPhrase(
  leads: SpendingAnomaly[],
  lang: "en" | "fr",
): string {
  const order: BudgetPeerGroup[] = [
    "federal",
    "provincial",
    "territorial",
    "municipal",
  ];
  const present = order.filter((group) =>
    leads.some((l) => anomalyPeerGroup(l) === group),
  );
  if (lang === "fr") {
    const map: Record<BudgetPeerGroup, string> = {
      federal: "fédéraux",
      provincial: "provinciaux",
      territorial: "territoriaux",
      municipal: "municipaux",
    };
    const words = present.map((group) => map[group]);
    if (words.length === 0 || words.length >= 3) return "canadiens";
    if (words.length === 1) return words[0];
    return `${words[0]} et ${words[1]}`;
  }
  const words = present;
  if (words.length === 0 || words.length >= 3) return "Canadian";
  if (words.length === 1) return words[0];
  return `${words[0]} and ${words[1]}`;
}

/**
 * Selects up to `limit` diverse, high-signal, comparable leads across federal,
 * provincial/territorial, and municipal budgets:
 * - Excludes data audit drifts, >=75% department reorganization artifacts,
 *   pass-through municipal tax cities, and lower-tier regional cities from
 *   per-capita/property-tax peer outliers.
 * - Enforces at most 1 lead per jurisdiction.
 * - Guarantees coverage across available government levels and balances across
 *   anomaly categories while prioritizing the highest-scoring stories.
 */
export function selectWeeklyDigestLeads(
  anomalies: SpendingAnomaly[],
  limit = DEFAULT_WEEKLY_DIGEST_LIMIT,
): SpendingAnomaly[] {
  const cappedLimit = Math.max(0, Math.floor(limit));
  if (cappedLimit === 0 || anomalies.length === 0) return [];

  const ranked = sortAnomalies(anomalies.filter(isComparableDigestLead));
  if (ranked.length === 0) return [];

  const selected: SpendingAnomaly[] = [];
  const usedJurisdictions = new Set<string>();
  const categoryCounts = new Map<AnomalyCategory, number>();

  const addLead = (lead: SpendingAnomaly) => {
    selected.push(lead);
    usedJurisdictions.add(jurisdictionKey(lead));
    categoryCounts.set(
      lead.category,
      (categoryCounts.get(lead.category) ?? 0) + 1,
    );
  };

  // Phase 1: Seed 1 top-ranked lead for each level present (ordered by top score).
  const levelsPresent: JurisdictionLevel[] = [];
  for (const candidate of ranked) {
    if (!levelsPresent.includes(candidate.level)) {
      levelsPresent.push(candidate.level);
    }
  }
  for (const level of levelsPresent) {
    if (selected.length >= cappedLimit) break;
    const pick = ranked.find(
      (c) => c.level === level && !usedJurisdictions.has(jurisdictionKey(c)),
    );
    if (pick) addLead(pick);
  }

  // Phase 2: Cover remaining unused categories, highest score first.
  while (selected.length < cappedLimit) {
    const pick = ranked.find(
      (c) =>
        !usedJurisdictions.has(jurisdictionKey(c)) &&
        (categoryCounts.get(c.category) ?? 0) === 0,
    );
    if (!pick) break;
    addLead(pick);
  }

  // Phase 3: Fill remaining slots from the least-represented category first.
  while (selected.length < cappedLimit) {
    let best: SpendingAnomaly | null = null;
    let bestCatCount = Infinity;
    for (const candidate of ranked) {
      if (usedJurisdictions.has(jurisdictionKey(candidate))) continue;
      const catCount = categoryCounts.get(candidate.category) ?? 0;
      if (catCount < bestCatCount) {
        best = candidate;
        bestCatCount = catCount;
      }
    }
    if (!best) break;
    addLead(best);
  }

  return sortAnomalies(selected);
}

function formatXPostWithPrefix(
  lead: SpendingAnomaly,
  options: BriefingOptions = {},
  prefix = "",
): string {
  const locale = normalizeLang(options.lang);
  const origin = normalizeOrigin(options.origin);
  const shareUrl = buildLeadShareUrl(lead, locale, origin);
  const headline = ensurePeriod(sanitizeProse(lead.headline));
  const prefixedHead = `${prefix}${headline}`;
  const baselineLine = formatBaselineContext(lead, locale);
  const sourceLine = formatShortSource(lead, locale);

  const candidates: string[] = [];
  if (baselineLine && sourceLine) {
    candidates.push(
      `${prefixedHead}\n${baselineLine}\n${sourceLine}\n\n${shareUrl}`,
    );
  }
  if (baselineLine) {
    candidates.push(`${prefixedHead}\n${baselineLine}\n\n${shareUrl}`);
  }
  if (sourceLine) {
    candidates.push(`${prefixedHead}\n${sourceLine}\n\n${shareUrl}`);
  }
  candidates.push(`${prefixedHead}\n\n${shareUrl}`);
  candidates.push(`${prefixedHead}\n${shareUrl}`);

  for (const candidate of candidates) {
    if (candidate.length <= X_POST_MAX_LENGTH) {
      return candidate;
    }
  }

  const deltaSuffix =
    lead.deltaPct !== undefined && !isRevenueShareCategory(lead.category)
      ? ` (${formatShare(lead.deltaPct, locale, { signed: true })})`
      : "";
  const compactHead = ensurePeriod(
    `${prefix}${sanitizeProse(lead.jurisdictionName)} (${lead.financialYear}): ${sanitizeProse(lead.metricFormatted)}${deltaSuffix}`,
  );
  const compactPost = `${compactHead}\n${shareUrl}`;
  if (compactPost.length <= X_POST_MAX_LENGTH) {
    return compactPost;
  }

  const maxBodyLength = X_POST_MAX_LENGTH - shareUrl.length - 1;
  if (maxBodyLength >= 4) {
    return `${truncateWords(compactHead, maxBodyLength)}\n${shareUrl}`;
  }
  return shareUrl.slice(0, X_POST_MAX_LENGTH);
}

/**
 * Formats a single neutral, source-linked X post strictly within 280 characters.
 */
export function formatXPost(
  lead: SpendingAnomaly,
  options: BriefingOptions = {},
): string {
  return formatXPostWithPrefix(lead, options, "");
}

function buildHookPost(
  leads: SpendingAnomaly[],
  totalPosts: number,
  options: BriefingOptions,
): string {
  const locale = normalizeLang(options.lang);
  const origin = normalizeOrigin(options.origin);
  const isFr = locale === "fr";
  const title = defaultDigestTitle(locale, options.title);
  const dateStamp = formatDateStamp(options.generatedAt);
  const leadsUrl = `${origin}/${locale}/leads`;
  const count = leads.length;
  const levels = formatLevelPhrase(leads, locale);
  const titleWithDate = dateStamp ? `${title} (${dateStamp})` : title;
  const prefix = `1/${totalPosts} `;

  const line1 = isFr
    ? count === 1
      ? `${prefix}${titleWithDate} : 1 écart budgétaire tiré des comptes publics ${levels}.`
      : `${prefix}${titleWithDate} : ${count} écarts budgétaires tirés des comptes publics ${levels}.`
    : count === 1
      ? `${prefix}${titleWithDate}: 1 ${levels} budget outlier from audited Public Accounts.`
      : `${prefix}${titleWithDate}: ${count} budget outliers from audited ${levels} Public Accounts.`;

  const line2 = isFr
    ? "Chaque chiffre renvoie vers son document officiel."
    : "Each figure links to its official source document.";

  const full = `${line1}\n\n${line2}\n\n${leadsUrl}`;
  if (full.length <= X_POST_MAX_LENGTH) return full;

  const short = `${line1}\n\n${leadsUrl}`;
  if (short.length <= X_POST_MAX_LENGTH) return short;

  const compact = `${line1}\n${leadsUrl}`;
  if (compact.length <= X_POST_MAX_LENGTH) return compact;

  const maxBodyLength = X_POST_MAX_LENGTH - leadsUrl.length - 1;
  if (maxBodyLength >= 4) {
    return `${truncateWords(line1, maxBodyLength)}\n${leadsUrl}`;
  }
  return leadsUrl.slice(0, X_POST_MAX_LENGTH);
}

function buildClosingPost(
  totalPosts: number,
  options: BriefingOptions,
): string {
  const locale = normalizeLang(options.lang);
  const origin = normalizeOrigin(options.origin);
  const isFr = locale === "fr";
  const leadsUrl = `${origin}/${locale}/leads`;
  const prefix = `${totalPosts}/${totalPosts} `;

  const fullBody = isFr
    ? `${prefix}Méthodologie : chaque chiffre provient des comptes publics consolidés. Les écarts ministériels >=75 %, taxes perçues pour d'autres administrations et villes de palier inférieur sont exclus.`
    : `${prefix}Methodology: figures come from audited Public Accounts and consolidated statements. Department swings >=75%, pass-through tax cities, and lower-tier regional cities are excluded.`;

  const cta = isFr
    ? "Tous les écarts et sources :"
    : "Browse all outliers and sources:";

  const full = `${fullBody}\n\n${cta}\n${leadsUrl}`;
  if (full.length <= X_POST_MAX_LENGTH) return full;

  const mediumBody = isFr
    ? `${prefix}Méthodologie : comptes publics consolidés. Écarts ministériels >=75 %, taxes perçues pour d'autres administrations et villes de palier inférieur exclus.`
    : `${prefix}Methodology: audited Public Accounts figures only. Department swings >=75%, pass-through tax cities, and lower-tier regional cities excluded.`;

  const medium = `${mediumBody}\n\n${leadsUrl}`;
  if (medium.length <= X_POST_MAX_LENGTH) return medium;

  const compact = `${mediumBody}\n${leadsUrl}`;
  if (compact.length <= X_POST_MAX_LENGTH) return compact;

  const maxBodyLength = X_POST_MAX_LENGTH - leadsUrl.length - 1;
  if (maxBodyLength >= 4) {
    return `${truncateWords(mediumBody, maxBodyLength)}\n${leadsUrl}`;
  }
  return leadsUrl.slice(0, X_POST_MAX_LENGTH);
}

/**
 * Formats a numbered 1/N..N/N X thread (hook + 1 post per lead + closing
 * methodology post), with every single post guaranteed <= 280 characters.
 */
export function formatXThread(
  leads: SpendingAnomaly[],
  options: BriefingOptions = {},
): string[] {
  if (leads.length === 0) return [];
  const totalPosts = leads.length + 2;
  const hook = buildHookPost(leads, totalPosts, options);
  const items = leads.map((lead, idx) =>
    formatXPostWithPrefix(lead, options, `${idx + 2}/${totalPosts} `),
  );
  const closing = buildClosingPost(totalPosts, options);
  return [hook, ...items, closing];
}

export function joinXThread(posts: readonly string[]): string {
  return posts.join("\n\n---\n\n");
}

/**
 * Formats a Substack/newsletter-ready Markdown digest with summary table,
 * embedded 1200x630 PNG card URLs, exact figures, one-line caveats, and
 * clickable official primary source links.
 */
export function formatNewsletterMarkdown(
  leads: SpendingAnomaly[],
  options: BriefingOptions = {},
): string {
  const locale = normalizeLang(options.lang);
  const origin = normalizeOrigin(options.origin);
  const isFr = locale === "fr";
  const title = defaultDigestTitle(locale, options.title);
  const dateStamp = formatDateStamp(options.generatedAt);
  const leadsUrl = `${origin}/${locale}/leads`;
  const categoryLabels = isFr ? CATEGORY_LABELS_FR : CATEGORY_LABELS_EN;
  const levelLabels = isFr ? PEER_GROUP_LABELS_FR : PEER_GROUP_LABELS_EN;

  const lines: string[] = [];
  lines.push(`# ${title}`);
  lines.push("");

  const metaParts: string[] = [];
  if (dateStamp) {
    metaParts.push(isFr ? `Publié le ${dateStamp}` : `Published ${dateStamp}`);
  }
  metaParts.push(
    isFr
      ? leads.length === 1
        ? "1 écart budgétaire tiré des comptes publics canadiens"
        : `${leads.length} écarts budgétaires tirés des comptes publics canadiens`
      : leads.length === 1
        ? "1 budget outlier from audited Canadian Public Accounts"
        : `${leads.length} budget outliers from audited Canadian Public Accounts`,
  );
  metaParts.push(
    isFr
      ? `[Voir tous les écarts](${leadsUrl})`
      : `[Browse all outliers](${leadsUrl})`,
  );
  lines.push(metaParts.join(" | "));
  lines.push("");

  if (leads.length === 0) {
    lines.push(
      isFr
        ? `Aucun écart budgétaire comparable ne correspond à cette sélection. [Voir tous les écarts](${leadsUrl}).`
        : `No comparable budget outliers matched this selection. [Browse all outliers](${leadsUrl}).`,
    );
    return `${lines.join("\n")}\n`;
  }

  lines.push(isFr ? "## En bref" : "## At a glance");
  lines.push("");
  if (isFr) {
    lines.push(
      "| # | Palier | Administration | Exercice | Catégorie | Chiffre | Référence | Écart |",
    );
  } else {
    lines.push(
      "| # | Level | Jurisdiction | FY | Category | Figure | Baseline | Delta |",
    );
  }
  lines.push("|---:|---|---|---|---|---|---|---:|");

  leads.forEach((lead, idx) => {
    const peerGroup = anomalyPeerGroup(lead);
    const levelText = levelLabels[peerGroup] ?? lead.level;
    const catText = categoryLabels[lead.category] ?? lead.category;
    const baselineText = lead.baselineFormatted
      ? escapeMarkdownCell(lead.baselineFormatted)
      : "-";
    const deltaText = formatTableDelta(lead, locale);
    lines.push(
      `| ${idx + 1} | ${levelText} | ${escapeMarkdownCell(lead.jurisdictionName)} | ${escapeMarkdownCell(lead.financialYear)} | ${catText} | ${escapeMarkdownCell(lead.metricFormatted)} | ${baselineText} | ${deltaText} |`,
    );
  });

  lines.push("");
  lines.push(isFr ? "## Les écarts de la semaine" : "## Weekly leads");
  lines.push("");

  leads.forEach((lead, idx) => {
    const headline = sanitizeProse(lead.headline);
    const shareUrl = buildLeadShareUrl(lead, locale, origin);
    const cardImageUrl = !isGranularCategory(lead.category)
      ? `${origin}${outlierCardImagePath(lead.id, locale)}`
      : null;
    const peerGroup = anomalyPeerGroup(lead);
    const levelText = levelLabels[peerGroup] ?? lead.level;

    lines.push(`### ${idx + 1}. ${headline}`);
    lines.push("");

    if (cardImageUrl) {
      lines.push(`![${escapeMarkdownAlt(headline)}](${cardImageUrl})`);
      lines.push("");
    }

    const statParts: string[] = [
      isFr
        ? `${levelText}, ${lead.financialYear}`
        : `${levelText}, FY ${lead.financialYear}`,
      sanitizeProse(lead.metricFormatted),
    ];
    if (lead.baselineFormatted) {
      statParts.push(
        isFr
          ? `Référence : ${sanitizeProse(lead.baselineFormatted)}`
          : `Baseline: ${sanitizeProse(lead.baselineFormatted)}`,
      );
    }
    if (lead.deltaPct !== undefined && !isRevenueShareCategory(lead.category)) {
      const signed = formatShare(lead.deltaPct, locale, { signed: true });
      statParts.push(isFr ? `Écart : ${signed}` : `Change: ${signed}`);
    }
    lines.push(statParts.join(" | "));
    lines.push("");

    lines.push(sanitizeProse(lead.summary));
    lines.push("");

    const oneLineCaveat = toOneLineCaveat(lead.caveat);
    lines.push(
      isFr ? `*Précaution : ${oneLineCaveat}*` : `*Caveat: ${oneLineCaveat}*`,
    );
    lines.push("");

    const sourceLinks = lead.citations.map((cite) => {
      const label = sanitizeProse(cleanSourceLabel(cite.label));
      const recordTag = cite.recordId ? ` (#${cite.recordId})` : "";
      return `[${label}${recordTag}](${cite.url})`;
    });
    if (!lead.citations.some((c) => c.url === shareUrl)) {
      sourceLinks.push(
        isFr
          ? `[Voir cet écart sur Canada Spends](${shareUrl})`
          : `[View outlier on Canada Spends](${shareUrl})`,
      );
    }
    lines.push(
      isFr
        ? `Sources : ${sourceLinks.join(" | ")}`
        : `Sources: ${sourceLinks.join(" | ")}`,
    );
    lines.push("");
  });

  lines.push(
    isFr ? "## Méthodologie et sources" : "## Methodology and sources",
  );
  lines.push("");
  lines.push(
    isFr
      ? "Chaque chiffre de ce bulletin provient directement des comptes publics fédéraux, provinciaux, territoriaux et municipaux. Les variations ministérielles de 75 % ou plus (souvent liées à des transferts de programmes entre ministères), les villes incluant des taxes perçues pour d'autres administrations et les villes de palier inférieur sont exclues des comparaisons par habitant de cette sélection hebdomadaire."
      : "Every figure in this digest comes directly from audited Canadian Public Accounts and municipal financial statements. Department swings of 75% or more (often caused by programs moving between ministries), cities that collect pass-through provincial or regional taxes, and lower-tier regional cities are excluded from per-person peer comparisons in the weekly digest.",
  );
  lines.push("");
  lines.push(
    isFr
      ? `[Explorer tous les écarts budgétaires et sources officielles sur Canada Spends](${leadsUrl})`
      : `[Explore all spending outliers and official sources on Canada Spends](${leadsUrl})`,
  );

  return `${lines.join("\n")}\n`;
}

/**
 * Runs the complete weekly digest pipeline (lead selection + X thread +
 * Substack/newsletter Markdown) from a pool of ranked anomalies.
 */
export function buildWeeklyDigest(
  anomalies: SpendingAnomaly[],
  options: BriefingOptions = {},
): WeeklyDigest {
  const locale = normalizeLang(options.lang);
  const origin = normalizeOrigin(options.origin);
  const limit = options.limit ?? DEFAULT_WEEKLY_DIGEST_LIMIT;
  const title = defaultDigestTitle(locale, options.title);
  const normalizedOptions: BriefingOptions = {
    lang: locale,
    origin,
    limit,
    title,
    generatedAt: options.generatedAt,
  };

  const leads = selectWeeklyDigestLeads(anomalies, limit).map(
    sanitizeDigestLead,
  );
  const posts = formatXThread(leads, normalizedOptions);
  const xThread = joinXThread(posts);
  const markdown = formatNewsletterMarkdown(leads, normalizedOptions);

  return {
    title,
    lang: locale,
    origin,
    ...(options.generatedAt ? { generatedAt: options.generatedAt } : {}),
    leads,
    posts,
    xThread,
    markdown,
  };
}
