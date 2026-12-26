import { JurisdictionPageContent } from "@/components/JurisdictionPageContent";
import { initLingui } from "@/initLingui";
import { getJurisdictionByKey } from "@/lib/budgets/loader";
import { translateDataLabel } from "@/lib/dataLabels";
import { formatBudgetAmount } from "@/lib/format";
import {
  getExpandedDepartments,
  getJurisdictionData,
  getMunicipalitiesByProvince,
  getAvailableYearsForJurisdiction,
} from "@/lib/jurisdictions";
import { locales } from "@/lib/constants";
import { budgetCardImagePath } from "@/lib/share";
import { resolveOriginFromHeaders } from "@/lib/siteUrl";
import { generateHreflangAlternates } from "@/lib/utils";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import type { Metadata } from "next";

export const dynamicParams = false;

export async function buildMunicipalMetadata(
  province: string,
  municipality: string,
  year: string,
  lang: string,
): Promise<Metadata> {
  initLingui(lang);
  const isFr = lang === "fr";
  const jurisdictionSlug = `${province}/${municipality}`;
  const normalized = getJurisdictionByKey("municipal", jurisdictionSlug, year);
  let rawName = normalized?.name ?? municipality;
  if (!normalized) {
    try {
      rawName = getJurisdictionData(jurisdictionSlug, year).jurisdiction.name;
    } catch {
      // Fallback to slug
    }
  }
  const displayName = translateDataLabel(rawName, lang);
  const financialYear = normalized?.financialYear ?? year;
  const origin = resolveOriginFromHeaders(await headers());
  const title = isFr
    ? `Dépenses municipales : ${displayName} (${financialYear}) | Canada Spends`
    : `${displayName} Municipal Spending (${financialYear}) | Canada Spends`;

  let description: string;
  if (normalized) {
    const spending = formatBudgetAmount(normalized.spendingBillions, lang);
    const revenue = formatBudgetAmount(normalized.revenueBillions, lang);
    description = isFr
      ? `Budget municipal de ${displayName} (${financialYear}) : ${spending} de dépenses, ${revenue} de revenus, ventilation par service et états financiers audités.`
      : `${displayName} ${financialYear} city budget breakdown: ${spending} in spending, ${revenue} in revenue, service totals, and audited financial statements.`;
  } else {
    description = isFr
      ? `Ventilation des dépenses municipales, des revenus et des taxes foncières pour ${displayName} (${financialYear}).`
      : `Breakdown of municipal spending, revenue, and property tax figures for ${displayName} (${financialYear}).`;
  }

  const ogImage = `${origin}${budgetCardImagePath(`municipal/${province}/${municipality}/${year}`, lang)}`;

  return {
    title,
    description,
    alternates: generateHreflangAlternates(
      lang,
      `/municipal/${province}/${municipality}/${year}`,
    ),
    openGraph: {
      title,
      description,
      siteName: "Canada Spends",
      type: "website",
      images: [{ url: ogImage, width: 1200, height: 630, alt: title }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [ogImage],
    },
  };
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{
    province: string;
    municipality: string;
    year: string;
    lang: string;
  }>;
}): Promise<Metadata> {
  const { province, municipality, year, lang } = await params;
  return buildMunicipalMetadata(province, municipality, year, lang);
}

export async function generateStaticParams() {
  const municipalitiesByProvince = getMunicipalitiesByProvince();

  const all = locales.flatMap((lang) =>
    municipalitiesByProvince.flatMap(({ province, municipalities }) =>
      municipalities.flatMap((municipality) => {
        const jurisdictionSlug = `${province}/${municipality.slug}`;
        const years = getAvailableYearsForJurisdiction(jurisdictionSlug);
        return years.map((year) => ({
          lang,
          province,
          municipality: municipality.slug,
          year,
        }));
      }),
    ),
  );

  return all;
}

type MunicipalYearPageContentProps = {
  province: string;
  municipality: string;
  year: string;
  lang: string;
};

export async function MunicipalYearPageContent({
  province,
  municipality,
  year,
  lang,
}: MunicipalYearPageContentProps) {
  initLingui(lang);

  const jurisdictionSlug = `${province}/${municipality}`;

  try {
    const { jurisdiction, sankey } = getJurisdictionData(
      jurisdictionSlug,
      year,
    );
    const departments = getExpandedDepartments(jurisdictionSlug, year);
    const availableYears = getAvailableYearsForJurisdiction(jurisdictionSlug);

    return (
      <JurisdictionPageContent
        jurisdiction={jurisdiction}
        sankey={sankey}
        departments={departments}
        lang={lang}
        basePath={`/${lang}/municipal/${province}/${municipality}/${year}`}
        fullScreenPath={`/municipal/${province}/${municipality}/${year}/spending-full-screen`}
        availableYears={availableYears}
        currentYear={year}
      />
    );
  } catch {
    notFound();
  }
}

export default async function MunicipalYearPage({
  params,
}: {
  params: Promise<{
    province: string;
    municipality: string;
    year: string;
    lang: string;
  }>;
}) {
  const { province, municipality, year, lang } = await params;
  return (
    <MunicipalYearPageContent
      province={province}
      municipality={municipality}
      year={year}
      lang={lang}
    />
  );
}
