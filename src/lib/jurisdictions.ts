import { SankeyData } from "@/components/Sankey/SankeyChartD3";
import contentBundle from "./generated/content-bundle.json";
import { provinceNames } from "./provinceNames";

// ============================================================================
// STATIC DATA LOADING (Bundled at build time — zero runtime disk I/O)
// ============================================================================

type StaticData = {
  fileStats: Record<string, string | null>;
  structure: {
    provincial: Record<
      string,
      { years: string[]; departmentsByYear: Record<string, string[]> }
    >;
    municipal: Record<
      string,
      Record<
        string,
        {
          name?: string;
          years: string[];
          departmentsByYear: Record<string, string[]>;
        }
      >
    >;
    articles: Record<string, string[]>;
  };
};

interface BundledJurisdictionRecord {
  level: "provincial" | "municipal";
  province: string;
  slug: string;
  year: string;
  dirPath: string;
  summary: Record<string, unknown>;
  sankey: SankeyData;
  departments: Record<string, Omit<Department, "slug">>;
}

const bundle = contentBundle as unknown as {
  staticData: StaticData;
  jurisdictions: Record<string, BundledJurisdictionRecord>;
};

let cachedProvincialSlugs: string[] | null = null;
let cachedMunicipalitiesByProvince: Array<{
  province: string;
  municipalities: Array<{ slug: string; name: string }>;
}> | null = null;
const jurisdictionDataCache = new Map<string, Data>();
const departmentDataCache = new Map<string, Department>();

function loadStaticData(): StaticData {
  return bundle.staticData;
}

// ============================================================================
// PUBLIC API - JURISDICTION QUERIES
// ============================================================================

/**
 * Get available years for a jurisdiction path.
 * Uses bundled build-time structure instead of filesystem lookups.
 * Returns an array of year strings (e.g., ["2024", "2023"]) sorted descending.
 *
 * @internal Used by generateStaticParams in page components
 */
export function getAvailableYears(jurisdictionPath: string): string[] {
  const staticData = loadStaticData();
  const pathParts = jurisdictionPath.split(/[\\/]+/).filter(Boolean);

  const provincialIndex = pathParts.indexOf("provincial");
  const municipalIndex = pathParts.indexOf("municipal");

  if (provincialIndex !== -1 && provincialIndex + 1 < pathParts.length) {
    const province = pathParts[provincialIndex + 1];
    const provinceData = staticData.structure.provincial[province];
    if (provinceData?.years) {
      return [...provinceData.years].sort(
        (a, b) => parseInt(b, 10) - parseInt(a, 10),
      );
    }
  } else if (municipalIndex !== -1 && municipalIndex + 2 < pathParts.length) {
    const province = pathParts[municipalIndex + 1];
    const municipality = pathParts[municipalIndex + 2];
    const municipalityData =
      staticData.structure.municipal[province]?.[municipality];
    if (municipalityData?.years) {
      return [...municipalityData.years].sort(
        (a, b) => parseInt(b, 10) - parseInt(a, 10),
      );
    }
  }

  return [];
}

function resolveJurisdictionBundleKey(
  jurisdiction: string,
  year: string | null = null,
): string | null {
  const staticData = loadStaticData();
  const parts = jurisdiction.split("/");

  if (parts.length === 1) {
    const prov = staticData.structure.provincial[jurisdiction];
    if (prov?.years?.length) {
      const targetYear = year ?? prov.years[0];
      const key = `provincial/${jurisdiction}/${targetYear}`;
      return bundle.jurisdictions[key] ? key : null;
    }

    for (const province of Object.keys(staticData.structure.municipal)) {
      const muni = staticData.structure.municipal[province]?.[jurisdiction];
      if (muni?.years?.length) {
        const targetYear = year ?? muni.years[0];
        const key = `municipal/${province}/${jurisdiction}/${targetYear}`;
        return bundle.jurisdictions[key] ? key : null;
      }
    }
  } else if (parts.length === 2) {
    const [province, municipality] = parts;
    const muni = staticData.structure.municipal[province]?.[municipality];
    if (muni?.years?.length) {
      const targetYear = year ?? muni.years[0];
      const key = `municipal/${province}/${municipality}/${targetYear}`;
      return bundle.jurisdictions[key] ? key : null;
    }
  }

  return null;
}

/**
 * Get available years for a jurisdiction slug.
 * Returns an array of year strings (e.g., ["2024", "2023"]) sorted descending.
 */
export function getAvailableYearsForJurisdiction(
  jurisdiction: string,
): string[] {
  const staticData = loadStaticData();
  const parts = jurisdiction.split("/");

  if (parts.length === 1) {
    const provinceData = staticData.structure.provincial[jurisdiction];
    if (provinceData?.years?.length > 0) {
      return [...provinceData.years];
    }

    for (const province of Object.keys(staticData.structure.municipal)) {
      const municipalityData =
        staticData.structure.municipal[province]?.[jurisdiction];
      if (municipalityData?.years?.length > 0) {
        return [...municipalityData.years];
      }
    }
  } else if (parts.length === 2) {
    const [province, municipality] = parts;
    const municipalityData =
      staticData.structure.municipal[province]?.[municipality];
    if (municipalityData?.years?.length > 0) {
      return [...municipalityData.years];
    }
  }

  return [];
}

function getLatestYearForJurisdiction(jurisdiction: string): string | null {
  const years = getAvailableYearsForJurisdiction(jurisdiction);
  return years.length > 0 ? years[0] : null;
}

export type Jurisdiction = {
  slug: string;
  name: string;
  financialYear: string;
  totalEmployees?: number;
  totalProvincialSpendingFormatted: string;
  totalProvincialSpending: number;
  total: number;
  source: string;
  sources?: Array<{
    label: string;
    url: string;
    scope?: string;
  }>;
  ministries?: unknown[];
  debtInterest: number;
  netDebt: number;
  totalDebt: number;
  methodology?: string;
  credits?: string;
};

type Category = {
  name: string;
  amount: number;
};

export type Department = {
  slug: string;
  name: string;
  totalSpending: number;
  totalSpendingFormatted: string;
  percentage: number;
  percentageFormatted: string;
  categories: Category[];
  spending_data: {
    name: string;
    children: Category[];
  };
  generatedAt: string;
  introText: string;
  descriptionText: string;
  roleText: string;
  programsHeading: string;
  programsDescription: string;
  leadershipHeading?: string;
  leadershipDescription?: string;
  prioritiesHeading?: string;
  prioritiesDescription?: string;
  agenciesHeading?: string;
  agenciesDescription?: string;
  budgetHeading?: string;
  budgetDescription?: string;
  budgetProjectionsText?: string;
};

type Data = {
  jurisdiction: Jurisdiction;
  sankey: SankeyData;
};

/**
 * Get all provincial jurisdiction slugs, sorted alphabetically.
 */
export function getProvincialSlugs(): string[] {
  if (cachedProvincialSlugs) {
    return cachedProvincialSlugs;
  }
  const staticData = loadStaticData();
  cachedProvincialSlugs = Object.keys(staticData.structure.provincial).sort();
  return cachedProvincialSlugs;
}

/**
 * Get all municipalities grouped by their province.
 */
export function getMunicipalitiesByProvince(): Array<{
  province: string;
  municipalities: Array<{ slug: string; name: string }>;
}> {
  if (cachedMunicipalitiesByProvince) {
    return cachedMunicipalitiesByProvince;
  }

  const staticData = loadStaticData();
  const result: Array<{
    province: string;
    municipalities: Array<{ slug: string; name: string }>;
  }> = [];

  for (const province of Object.keys(staticData.structure.municipal)) {
    const provinceMunicipalities =
      staticData.structure.municipal[province] || {};
    const municipalitySlugs = Object.keys(provinceMunicipalities);

    const municipalities = municipalitySlugs
      .map((slug) => {
        const entry = provinceMunicipalities[slug];
        const name = entry?.name || slug;
        return { slug, name };
      })
      .sort((a, b) => a.name.localeCompare(b.name));

    if (municipalities.length > 0) {
      result.push({ province, municipalities });
    }
  }

  cachedMunicipalitiesByProvince = result.sort((a, b) => {
    const nameA = provinceNames[a.province] || a.province;
    const nameB = provinceNames[b.province] || b.province;
    return nameA.localeCompare(nameB);
  });

  return cachedMunicipalitiesByProvince;
}

/**
 * Get jurisdiction data, supporting both provincial and municipal paths.
 */
export function getJurisdictionData(
  jurisdiction: string,
  year: string | null = null,
): Data {
  const cacheKey = `${jurisdiction}::${year ?? "latest"}`;
  const cached = jurisdictionDataCache.get(cacheKey);
  if (cached) {
    return cached;
  }

  const parts = jurisdiction.split("/");
  const bundleKey = resolveJurisdictionBundleKey(jurisdiction, year);

  if (!bundleKey) {
    throw new Error(
      `Jurisdiction data not found: ${jurisdiction}${year ? ` for year ${year}` : ""}`,
    );
  }

  const entry = bundle.jurisdictions[bundleKey];
  if (!entry) {
    throw new Error(`Jurisdiction data not found: ${jurisdiction}`);
  }

  const data: Data = {
    jurisdiction: {
      slug: parts[parts.length - 1],
      ...(entry.summary as unknown as Omit<Jurisdiction, "slug">),
    },
    sankey: entry.sankey,
  };
  jurisdictionDataCache.set(cacheKey, data);
  return data;
}

/**
 * Get department data for a specific jurisdiction and department.
 */
export function getDepartmentData(
  jurisdiction: string,
  department: string,
  year: string | null = null,
): Department {
  const cacheKey = `${jurisdiction}::${year ?? "latest"}::${department}`;
  const cached = departmentDataCache.get(cacheKey);
  if (cached) {
    return cached;
  }

  const bundleKey = resolveJurisdictionBundleKey(jurisdiction, year);
  if (!bundleKey) {
    throw new Error(`Jurisdiction data not found: ${jurisdiction}`);
  }

  const dept = bundle.jurisdictions[bundleKey]?.departments?.[department];
  if (!dept) {
    throw new Error(
      `Department data not found: ${department} for jurisdiction ${jurisdiction}`,
    );
  }

  const data: Department = {
    slug: department,
    ...dept,
  };
  departmentDataCache.set(cacheKey, data);
  return data;
}

/**
 * Get list of department slugs for a jurisdiction.
 */
export function getDepartmentsForJurisdiction(
  jurisdiction: string,
  year: string | null = null,
): string[] {
  const staticData = loadStaticData();
  const parts = jurisdiction.split("/");

  const targetYear = year || getLatestYearForJurisdiction(jurisdiction);
  if (!targetYear) {
    return [];
  }

  if (parts.length === 1) {
    const provinceData = staticData.structure.provincial[jurisdiction];
    if (provinceData?.departmentsByYear?.[targetYear]) {
      return provinceData.departmentsByYear[targetYear];
    }

    for (const province of Object.keys(staticData.structure.municipal)) {
      const municipalityData =
        staticData.structure.municipal[province]?.[jurisdiction];
      if (municipalityData?.departmentsByYear?.[targetYear]) {
        return municipalityData.departmentsByYear[targetYear];
      }
    }
  } else if (parts.length === 2) {
    const [province, municipality] = parts;
    const municipalityData =
      staticData.structure.municipal[province]?.[municipality];
    if (municipalityData?.departmentsByYear?.[targetYear]) {
      return municipalityData.departmentsByYear[targetYear];
    }
  }

  return [];
}

/**
 * Get expanded department data for all departments in a jurisdiction.
 */
export function getExpandedDepartments(
  jurisdiction: string,
  year: string | null = null,
): Department[] {
  const slugs = getDepartmentsForJurisdiction(jurisdiction, year);
  return slugs.map((slug) => getDepartmentData(jurisdiction, slug, year));
}

/**
 * Get the last modified date for a file path from static data.
 */
export function getFileLastModified(relativePath: string): Date | undefined {
  const staticData = loadStaticData();
  const isoString = staticData.fileStats[relativePath];
  return isoString ? new Date(isoString) : undefined;
}
