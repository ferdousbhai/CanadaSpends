#!/usr/bin/env tsx
/**
 * Generate static build-time data and Workers-safe bundled content.
 * Scans data/, articles/, public/site.webmanifest, and OG font/logo assets to emit:
 *  - data/static-data.json (directory structure + sitemap file mtimes)
 *  - src/lib/generated/content-bundle.json (all runtime budget JSONs + articles + manifest)
 *  - src/lib/generated/og-assets.ts (base64-encoded OG fonts and SVG logo)
 *  - src/lib/generated/article-mdx.ts (static import map for MDX article entries)
 */

import fs from "fs";
import path from "path";
import { locales } from "../src/locales";

function stripFrontmatter(raw: string): string {
  return raw.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/, "");
}

const projectRoot = process.cwd();
const dataDir = path.join(projectRoot, "data");
const articlesDir = path.join(projectRoot, "articles");
const staticDataOutputPath = path.join(projectRoot, "data", "static-data.json");
const generatedDir = path.join(projectRoot, "src", "lib", "generated");

function toRelativePath(absolutePath: string): string {
  return path.relative(projectRoot, absolutePath).replace(/\\/g, "/");
}

interface StaticData {
  fileStats: Record<string, string | null>;
  structure: {
    federal: {
      years: string[];
    };
    provincial: Record<
      string,
      {
        years: string[];
        departmentsByYear: Record<string, string[]>;
      }
    >;
    municipal: Record<
      string,
      Record<
        string,
        {
          name: string;
          years: string[];
          departmentsByYear: Record<string, string[]>;
        }
      >
    >;
    articles: Record<string, string[]>;
  };
}

interface BundledJurisdiction {
  level: "federal" | "provincial" | "municipal";
  province: string;
  slug: string;
  year: string;
  dirPath: string;
  summary: Record<string, unknown>;
  sankey: Record<string, unknown>;
  departments: Record<string, Record<string, unknown>>;
}

interface BundledArticleEntry {
  slug: string;
  lang: string;
  metadata: Record<string, unknown>;
  content: string;
}

interface ContentBundle {
  staticData: StaticData;
  jurisdictions: Record<string, BundledJurisdiction>;
  articles: {
    authors: Record<string, Record<string, unknown>>;
    byLang: Record<string, Record<string, BundledArticleEntry>>;
  };
  webmanifest: Record<string, unknown>;
}

function listSubdirectories(dirPath: string): string[] {
  if (!fs.existsSync(dirPath)) {
    return [];
  }
  return fs
    .readdirSync(dirPath)
    .filter((entry) => {
      if (entry.startsWith(".")) return false;
      const fullPath = path.join(dirPath, entry);
      return fs.statSync(fullPath).isDirectory();
    })
    .sort();
}

function getAvailableYears(jurisdictionPath: string): string[] {
  if (!fs.existsSync(jurisdictionPath)) {
    return [];
  }

  const entries = fs.readdirSync(jurisdictionPath);
  const yearFolders = entries
    .filter((entry) => {
      const fullPath = path.join(jurisdictionPath, entry);
      return (
        fs.statSync(fullPath).isDirectory() &&
        /^\d{4}$/.test(entry) &&
        fs.existsSync(path.join(fullPath, "summary.json"))
      );
    })
    .map((year) => parseInt(year, 10))
    .sort((a, b) => b - a);

  return yearFolders.map((year) => year.toString());
}

function getFileLastModified(filePath: string): string | null {
  try {
    if (fs.existsSync(filePath)) {
      const stats = fs.statSync(filePath);
      return stats.mtime.toISOString();
    }
  } catch {
    // Ignore unreadable files
  }
  return null;
}

function readJsonFile<T>(filePath: string): T | null {
  try {
    if (!fs.existsSync(filePath)) return null;
    return JSON.parse(fs.readFileSync(filePath, "utf8")) as T;
  } catch {
    return null;
  }
}

function scanArticleSlugs(lang: string): string[] {
  const langDir = path.join(articlesDir, lang);
  if (!fs.existsSync(langDir)) {
    return [];
  }
  return listSubdirectories(langDir).filter((slug) =>
    fs.existsSync(path.join(langDir, slug, "index.mdx")),
  );
}

function generateAll(): ContentBundle {
  const fileStats: Record<string, string | null> = {};
  const structure: StaticData["structure"] = {
    federal: { years: [] },
    provincial: {},
    municipal: {},
    articles: {},
  };
  const jurisdictions: Record<string, BundledJurisdiction> = {};

  // Federal jurisdiction snapshots
  const federalDir = path.join(dataDir, "federal");
  const federalYears = getAvailableYears(federalDir);
  structure.federal.years = federalYears;
  for (const year of federalYears) {
    const yearDataPath = path.join(federalDir, year);
    const yearSummaryPath = path.join(yearDataPath, "summary.json");
    const yearSankeyPath = path.join(yearDataPath, "sankey.json");
    fileStats[toRelativePath(yearSummaryPath)] =
      getFileLastModified(yearSummaryPath);

    const summary = readJsonFile<Record<string, unknown>>(yearSummaryPath);
    const sankey = readJsonFile<Record<string, unknown>>(yearSankeyPath);
    if (summary && sankey) {
      jurisdictions[`federal/canada/${year}`] = {
        level: "federal",
        province: "canada",
        slug: "canada",
        year,
        dirPath: toRelativePath(yearDataPath),
        summary,
        sankey,
        departments: {},
      };
    }
  }

  // Provincial jurisdictions
  const provincialDir = path.join(dataDir, "provincial");
  const provinces = listSubdirectories(provincialDir);
  for (const province of provinces) {
    const provincialPath = path.join(provincialDir, province);
    const years = getAvailableYears(provincialPath);
    if (years.length === 0) continue;

    const departmentsByYear: Record<string, string[]> = {};

    const latestYear = years[0];
    if (latestYear) {
      const latestYearPath = path.join(
        provincialPath,
        latestYear,
        "summary.json",
      );
      fileStats[toRelativePath(latestYearPath)] =
        getFileLastModified(latestYearPath);
    }

    for (const year of years) {
      const yearDataPath = path.join(provincialPath, year);
      const yearSummaryPath = path.join(yearDataPath, "summary.json");
      const yearSankeyPath = path.join(yearDataPath, "sankey.json");
      fileStats[toRelativePath(yearSummaryPath)] =
        getFileLastModified(yearSummaryPath);

      const summary = readJsonFile<Record<string, unknown>>(yearSummaryPath);
      const sankey = readJsonFile<Record<string, unknown>>(yearSankeyPath);

      const departmentsDir = path.join(yearDataPath, "departments");
      const departments: string[] = [];
      const bundledDepartments: Record<string, Record<string, unknown>> = {};

      if (fs.existsSync(departmentsDir)) {
        const departmentFiles = fs
          .readdirSync(departmentsDir)
          .filter((f) => f.endsWith(".json"))
          .map((f) => f.replace(".json", ""))
          .sort();
        departments.push(...departmentFiles);

        for (const department of departmentFiles) {
          const departmentPath = path.join(
            departmentsDir,
            `${department}.json`,
          );
          fileStats[toRelativePath(departmentPath)] =
            getFileLastModified(departmentPath);
          const deptJson =
            readJsonFile<Record<string, unknown>>(departmentPath);
          if (deptJson) {
            bundledDepartments[department] = deptJson;
          }
        }
      }
      departmentsByYear[year] = departments;

      if (summary && sankey) {
        jurisdictions[`provincial/${province}/${year}`] = {
          level: "provincial",
          province,
          slug: province,
          year,
          dirPath: toRelativePath(yearDataPath),
          summary,
          sankey,
          departments: bundledDepartments,
        };
      }
    }

    structure.provincial[province] = {
      years,
      departmentsByYear,
    };
  }

  // Municipal jurisdictions
  const municipalDir = path.join(dataDir, "municipal");
  const municipalProvinces = listSubdirectories(municipalDir);
  for (const province of municipalProvinces) {
    const provinceDir = path.join(municipalDir, province);
    const municipalitySlugs = listSubdirectories(provinceDir);

    for (const municipalitySlug of municipalitySlugs) {
      const municipalPath = path.join(provinceDir, municipalitySlug);
      const years = getAvailableYears(municipalPath);
      if (years.length === 0) continue;

      if (!structure.municipal[province]) {
        structure.municipal[province] = {};
      }

      const departmentsByYear: Record<string, string[]> = {};
      const latestYear = years[0];
      const latestYearSummaryPath = path.join(
        municipalPath,
        latestYear,
        "summary.json",
      );
      fileStats[toRelativePath(latestYearSummaryPath)] = getFileLastModified(
        latestYearSummaryPath,
      );
      const latestSummary = readJsonFile<{ name?: string }>(
        latestYearSummaryPath,
      );
      const displayName = latestSummary?.name || municipalitySlug;

      for (const year of years) {
        const yearDataPath = path.join(municipalPath, year);
        const yearSummaryPath = path.join(yearDataPath, "summary.json");
        const yearSankeyPath = path.join(yearDataPath, "sankey.json");
        fileStats[toRelativePath(yearSummaryPath)] =
          getFileLastModified(yearSummaryPath);

        const summary = readJsonFile<Record<string, unknown>>(yearSummaryPath);
        const sankey = readJsonFile<Record<string, unknown>>(yearSankeyPath);

        const departmentsDir = path.join(yearDataPath, "departments");
        const departments: string[] = [];
        const bundledDepartments: Record<string, Record<string, unknown>> = {};

        if (fs.existsSync(departmentsDir)) {
          const departmentFiles = fs
            .readdirSync(departmentsDir)
            .filter((f) => f.endsWith(".json"))
            .map((f) => f.replace(".json", ""))
            .sort();
          departments.push(...departmentFiles);

          for (const department of departmentFiles) {
            const departmentPath = path.join(
              departmentsDir,
              `${department}.json`,
            );
            fileStats[toRelativePath(departmentPath)] =
              getFileLastModified(departmentPath);
            const deptJson =
              readJsonFile<Record<string, unknown>>(departmentPath);
            if (deptJson) {
              bundledDepartments[department] = deptJson;
            }
          }
        }
        departmentsByYear[year] = departments;

        if (summary && sankey) {
          jurisdictions[`municipal/${province}/${municipalitySlug}/${year}`] = {
            level: "municipal",
            province,
            slug: municipalitySlug,
            year,
            dirPath: toRelativePath(yearDataPath),
            summary,
            sankey,
            departments: bundledDepartments,
          };
        }
      }

      structure.municipal[province][municipalitySlug] = {
        name: displayName,
        years,
        departmentsByYear,
      };
    }
  }

  // Articles
  const authors =
    readJsonFile<Record<string, Record<string, unknown>>>(
      path.join(articlesDir, "authors.json"),
    ) ?? {};
  const byLang: Record<string, Record<string, BundledArticleEntry>> = {};

  for (const lang of locales) {
    const articleSlugs = scanArticleSlugs(lang);
    structure.articles[lang] = articleSlugs;
    byLang[lang] = {};

    for (const slug of articleSlugs) {
      const articleDir = path.join(articlesDir, lang, slug);
      const mdxPath = path.join(articleDir, "index.mdx");
      const metadataPath = path.join(articleDir, "metadata.json");
      fileStats[toRelativePath(metadataPath)] =
        getFileLastModified(metadataPath);

      const metadata = readJsonFile<Record<string, unknown>>(metadataPath);
      if (metadata && fs.existsSync(mdxPath)) {
        const rawMdx = fs.readFileSync(mdxPath, "utf8");
        const content = stripFrontmatter(rawMdx);
        byLang[lang][slug] = {
          slug,
          lang,
          metadata,
          content,
        };
      }
    }
  }

  // Web manifest
  const webmanifest =
    readJsonFile<Record<string, unknown>>(
      path.join(projectRoot, "public", "site.webmanifest"),
    ) ?? {};

  return {
    staticData: {
      fileStats,
      structure,
    },
    jurisdictions,
    articles: {
      authors,
      byLang,
    },
    webmanifest,
  };
}

function generateOgAssetsModule(): string {
  const displayB64 = fs
    .readFileSync(path.join(projectRoot, "src/assets/fonts/soehne-kraftig.ttf"))
    .toString("base64");
  const serifB64 = fs
    .readFileSync(
      path.join(projectRoot, "src/assets/fonts/financier-text-regular.ttf"),
    )
    .toString("base64");
  const monoB64 = fs
    .readFileSync(
      path.join(
        projectRoot,
        "src/assets/fonts/founders-grotesk-mono-regular.ttf",
      ),
    )
    .toString("base64");
  const logoB64 = fs
    .readFileSync(
      path.join(projectRoot, "src/components/MainLayout/logo-full.svg"),
    )
    .toString("base64");

  return [
    "// AUTO-GENERATED BY scripts/generate-statics.ts — DO NOT EDIT",
    `export const DISPLAY_FONT_BASE64 = ${JSON.stringify(displayB64)};`,
    `export const SERIF_FONT_BASE64 = ${JSON.stringify(serifB64)};`,
    `export const MONO_FONT_BASE64 = ${JSON.stringify(monoB64)};`,
    `export const LOGO_SVG_DATA_URL = ${JSON.stringify(`data:image/svg+xml;base64,${logoB64}`)};`,
    "",
  ].join("\n");
}

function generateArticleMdxModule(
  articlesByLang: Record<string, Record<string, BundledArticleEntry>>,
): string {
  const entries: string[] = [];
  for (const lang of Object.keys(articlesByLang).sort()) {
    for (const slug of Object.keys(articlesByLang[lang]).sort()) {
      const key = `${lang}/${slug}`;
      entries.push(
        `  ${JSON.stringify(key)}: () => import(${JSON.stringify(`../../../articles/${lang}/${slug}/index.mdx`)}),`,
      );
    }
  }

  return [
    "// AUTO-GENERATED BY scripts/generate-statics.ts — DO NOT EDIT",
    'import type { ComponentType } from "react";',
    "",
    "type MdxModule = { default: ComponentType<{ components?: Record<string, unknown> }> };",
    "",
    "export const ARTICLE_MDX_LOADERS: Record<string, () => Promise<MdxModule>> = {",
    ...entries,
    "};",
    "",
  ].join("\n");
}

console.log("Generating static build-time data and Workers content bundle...");
const bundle = generateAll();

const staticDataOutput = {
  _disclaimer:
    "⚠️ AUTO-GENERATED FILE - DO NOT EDIT MANUALLY ⚠️\n" +
    "This file is automatically generated by scripts/generate-statics.ts during the build process.\n" +
    "Any manual changes will be overwritten. To modify this data, update the source files and rebuild.",
  ...bundle.staticData,
};

fs.mkdirSync(dataDir, { recursive: true });
fs.mkdirSync(generatedDir, { recursive: true });

fs.writeFileSync(
  staticDataOutputPath,
  JSON.stringify(staticDataOutput, null, 2),
);
fs.writeFileSync(
  path.join(generatedDir, "content-bundle.json"),
  JSON.stringify(bundle),
);
fs.writeFileSync(
  path.join(generatedDir, "og-assets.ts"),
  generateOgAssetsModule(),
);
fs.writeFileSync(
  path.join(generatedDir, "article-mdx.ts"),
  generateArticleMdxModule(bundle.articles.byLang),
);

const bundleBytes = fs.statSync(
  path.join(generatedDir, "content-bundle.json"),
).size;
console.log(
  `✓ Generated static data (${Object.keys(bundle.staticData.fileStats).length} file stats, ${Object.keys(bundle.staticData.structure.provincial).length} provinces, ${Object.values(bundle.staticData.structure.municipal).flatMap((p) => Object.keys(p)).length} municipalities) + content-bundle.json (${(bundleBytes / 1024).toFixed(1)} KB)`,
);
