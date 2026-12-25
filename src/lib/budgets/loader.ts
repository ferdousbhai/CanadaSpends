import contentBundle from "../generated/content-bundle.json";
import {
  BudgetSankeyInput,
  BudgetSummaryInput,
  JurisdictionLevel,
  NormalizedJurisdiction,
  ValidationOptions,
  ValidationReport,
  normalizeJurisdiction,
  validateJurisdictionBudget,
} from "./schema";

interface RawJurisdictionEntry {
  level: JurisdictionLevel;
  province: string;
  slug: string;
  year: string;
  dirPath: string;
  summary: BudgetSummaryInput;
  sankey: BudgetSankeyInput;
}

const bundledJurisdictions = (
  contentBundle as unknown as {
    jurisdictions: Record<string, RawJurisdictionEntry>;
  }
).jurisdictions;

let cachedJurisdictions: NormalizedJurisdiction[] | null = null;
let cachedRawEntries: RawJurisdictionEntry[] | null = null;

export function clearBudgetCache(): void {
  cachedJurisdictions = null;
  cachedRawEntries = null;
}

/**
 * Returns the normalized Government of Canada Public Accounts snapshot
 * (latest available fiscal year by default, or a specific folder year).
 */
export function getFederalBudgetSnapshot(
  year?: string,
): NormalizedJurisdiction {
  const federal = loadAllJurisdictions({ level: "federal" });
  const match = year
    ? federal.find((j) => j.year === year || j.financialYear === year)
    : federal[0];
  if (!match) {
    throw new Error(
      `Federal budget snapshot not found${year ? ` for year ${year}` : ""}`,
    );
  }
  return match;
}

function discoverRawJurisdictions(): RawJurisdictionEntry[] {
  if (cachedRawEntries) return cachedRawEntries;

  cachedRawEntries = Object.keys(bundledJurisdictions)
    .sort()
    .map((key) => {
      const entry = bundledJurisdictions[key];
      return {
        level: entry.level,
        province: entry.province,
        slug: entry.slug,
        year: entry.year,
        dirPath: entry.dirPath,
        summary: entry.summary,
        sankey: entry.sankey,
      };
    });

  return cachedRawEntries;
}

export function loadAllJurisdictions(options?: {
  includeFederal?: boolean;
  level?: JurisdictionLevel;
  province?: string;
  year?: string;
  latestOnly?: boolean;
}): NormalizedJurisdiction[] {
  if (!cachedJurisdictions) {
    const raw = discoverRawJurisdictions();
    const list = raw.map((entry) =>
      normalizeJurisdiction({
        level: entry.level,
        province: entry.province,
        slug: entry.slug,
        year: entry.year,
        summary: entry.summary,
        sankey: entry.sankey,
      }),
    );
    cachedJurisdictions = list.sort((a, b) => {
      const order: Record<JurisdictionLevel, number> = {
        federal: 0,
        provincial: 1,
        municipal: 2,
      };
      if (order[a.level] !== order[b.level]) {
        return order[a.level] - order[b.level];
      }
      if (a.slug !== b.slug) return a.slug.localeCompare(b.slug);
      return Number(b.year) - Number(a.year);
    });
  }

  let result = cachedJurisdictions;
  if (options?.includeFederal === false) {
    result = result.filter((j) => j.level !== "federal");
  }
  if (options?.level) {
    result = result.filter((j) => j.level === options.level);
  }
  if (options?.province) {
    const p = options.province.toLowerCase();
    result = result.filter((j) => j.province.toLowerCase() === p);
  }
  if (options?.year) {
    result = result.filter((j) => j.year === options.year);
  }
  if (options?.latestOnly) {
    const seen = new Set<string>();
    result = result.filter((j) => {
      const k = `${j.level}:${j.province}:${j.slug}`;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
  }
  return result;
}

export function getJurisdictionByKey(
  level: JurisdictionLevel,
  slug: string,
  year?: string | null,
): NormalizedJurisdiction | null {
  const all = loadAllJurisdictions({ level });
  const slugLower = slug.toLowerCase();
  const matches = all.filter(
    (j) =>
      j.slug.toLowerCase() === slugLower ||
      `${j.province}/${j.slug}`.toLowerCase() === slugLower,
  );
  if (matches.length === 0) return null;
  if (year) {
    return (
      matches.find((j) => j.year === year || j.financialYear === year) ?? null
    );
  }
  return matches[0];
}

export function getRawJurisdictionSankey(
  level: JurisdictionLevel,
  slug: string,
  year?: string | null,
): BudgetSankeyInput | null {
  const raw = discoverRawJurisdictions();
  const slugLower = slug.toLowerCase();
  const matches = raw
    .filter(
      (e) =>
        e.level === level &&
        (e.slug.toLowerCase() === slugLower ||
          `${e.province}/${e.slug}`.toLowerCase() === slugLower),
    )
    .sort((a, b) => Number(b.year) - Number(a.year));
  if (matches.length === 0) return null;
  const target = year ? matches.find((m) => m.year === year) : matches[0];
  return target?.sankey ?? null;
}

export function validateAllJurisdictions(
  options: ValidationOptions = {},
): ValidationReport[] {
  const raw = discoverRawJurisdictions();
  return raw.map((entry) => {
    const id =
      entry.level === "municipal"
        ? `municipal/${entry.province}/${entry.slug}/${entry.year}`
        : entry.level === "federal"
          ? `federal/${entry.slug}/${entry.year}`
          : `provincial/${entry.slug}/${entry.year}`;
    return validateJurisdictionBudget(
      id,
      entry.dirPath,
      entry.summary,
      entry.sankey,
      options,
    );
  });
}

function escapeCsvCell(value: unknown): string {
  if (value === null || value === undefined) return "";
  const str = String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function toCsv(
  rows: Array<Record<string, unknown>>,
  columns?: string[],
): string {
  if (rows.length === 0) {
    return columns ? `${columns.join(",")}\n` : "";
  }
  const cols = columns ?? Object.keys(rows[0]);
  const header = cols.map(escapeCsvCell).join(",");
  const lines = rows.map((row) =>
    cols.map((c) => escapeCsvCell(row[c])).join(","),
  );
  return `${header}\n${lines.join("\n")}\n`;
}
