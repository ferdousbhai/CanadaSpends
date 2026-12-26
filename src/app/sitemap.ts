import { MetadataRoute } from "next";
import { BASE_URL, locales } from "@/lib/constants";
import path from "path";
import {
  getProvincialSlugs,
  getMunicipalitiesByProvince,
  getAvailableYearsForJurisdiction,
  getFileLastModified,
} from "@/lib/jurisdictions";

const FEDERAL_DEPARTMENT_SLUGS = [
  "canada-revenue-agency",
  "department-of-finance",
  "employment-and-social-development-canada",
  "global-affairs-canada",
  "health-canada",
  "housing-infrastructure-communities",
  "immigration-refugees-and-citizenship",
  "indigenous-services-and-northern-affairs",
  "innovation-science-and-industry",
  "national-defence",
  "public-safety-canada",
  "public-services-and-procurement-canada",
  "transport-canada",
  "veterans-affairs",
] as const;

export default function sitemap(): MetadataRoute.Sitemap {
  const urls: MetadataRoute.Sitemap = [];

  const addUrl = (
    url: string,
    changeFreq: MetadataRoute.Sitemap[number]["changeFrequency"] = "yearly",
    relativeFilePath?: string,
  ) => {
    urls.push({
      url: `${BASE_URL}${url}`,
      lastModified: relativeFilePath
        ? getFileLastModified(relativeFilePath)
        : new Date(),
      changeFrequency: changeFreq,
    });
  };

  // Home, federal, and tool pages
  for (const lang of locales) {
    addUrl(`/${lang}`, "daily");
    addUrl(`/${lang}/federal/spending`);
    for (const dept of FEDERAL_DEPARTMENT_SLUGS) {
      addUrl(`/${lang}/federal/spending/${dept}`);
    }
    addUrl(`/${lang}/compare`, "weekly");
    addUrl(`/${lang}/leads`, "weekly");
    addUrl(`/${lang}/first-nations`, "monthly");
    addUrl(`/${lang}/first-nations/remuneration`, "monthly");
    addUrl(`/${lang}/tax-visualizer`);
    addUrl(`/${lang}/tax/simulator`);
    addUrl(`/${lang}/search`);
    addUrl(`/${lang}/about`);
  }

  // Canonical year-specific provincial/territorial and municipal pages only
  for (const lang of locales) {
    for (const province of getProvincialSlugs()) {
      const years = getAvailableYearsForJurisdiction(province);
      for (const year of years) {
        const yearFilePath = path.join(
          "data",
          "provincial",
          province,
          year,
          "summary.json",
        );
        addUrl(
          `/${lang}/provincial/${province}/${year}`,
          "yearly",
          yearFilePath,
        );
      }
    }

    for (const { province, municipalities } of getMunicipalitiesByProvince()) {
      for (const municipality of municipalities) {
        const jurisdiction = `${province}/${municipality.slug}`;
        const years = getAvailableYearsForJurisdiction(jurisdiction);
        for (const year of years) {
          const yearFilePath = path.join(
            "data",
            "municipal",
            province,
            municipality.slug,
            year,
            "summary.json",
          );
          addUrl(
            `/${lang}/municipal/${province}/${municipality.slug}/${year}`,
            "yearly",
            yearFilePath,
          );
        }
      }
    }
  }

  return urls;
}
