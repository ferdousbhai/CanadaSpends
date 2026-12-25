import { MunicipalYearPageContent } from "@/app/[lang]/(main)/municipal/[province]/[municipality]/[year]/page";
import { initLingui } from "@/initLingui";
import { BASE_URL, locales } from "@/lib/constants";
import { translateDataLabel } from "@/lib/dataLabels";
import {
  getMunicipalitiesByProvince,
  getAvailableYearsForJurisdiction,
  getJurisdictionData,
} from "@/lib/jurisdictions";
import { generateHreflangAlternates } from "@/lib/utils";
import { useLingui } from "@lingui/react/macro";
import { notFound } from "next/navigation";
import { Metadata } from "next";

export const dynamicParams = false;

export async function generateStaticParams() {
  const municipalitiesByProvince = getMunicipalitiesByProvince();

  return locales.flatMap((lang) =>
    municipalitiesByProvince.flatMap(({ province, municipalities }) =>
      municipalities.map((municipality) => ({
        lang,
        province,
        municipality: municipality.slug,
      })),
    ),
  );
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ province: string; municipality: string; lang: string }>;
}): Promise<Metadata> {
  const { province, municipality, lang } = await params;
  const jurisdictionSlug = `${province}/${municipality}`;
  const years = getAvailableYearsForJurisdiction(jurisdictionSlug);
  const latestYear = years.length > 0 ? years[0] : null;

  if (!latestYear) {
    return {};
  }

  initLingui(lang);
  // eslint-disable-next-line react-hooks/rules-of-hooks
  const { t } = useLingui();
  let rawName = municipality;
  try {
    rawName = getJurisdictionData(jurisdictionSlug, latestYear).jurisdiction
      .name;
  } catch {
    // Fallback to slug
  }
  const displayName = translateDataLabel(rawName, lang);

  // Set canonical URL to the latest year's URL to avoid duplicate content SEO issues
  const canonical = `${BASE_URL}/${lang}/municipal/${province}/${municipality}/${latestYear}`;
  return {
    title: t`${displayName} Government Spending | Canada Spends`,
    alternates: {
      ...generateHreflangAlternates(
        lang,
        `/municipal/[province]/[municipality]`,
        { province, municipality },
      ),
      canonical,
    },
  };
}

export default async function MunicipalPage({
  params,
}: {
  params: Promise<{ province: string; municipality: string; lang: string }>;
}) {
  const { province, municipality, lang } = await params;

  const jurisdictionSlug = `${province}/${municipality}`;

  // Get the latest year for this municipality
  const years = getAvailableYearsForJurisdiction(jurisdictionSlug);
  const latestYear = years.length > 0 ? years[0] : null;

  if (!latestYear) {
    notFound();
  }

  // Use the component from the year route
  return (
    <MunicipalYearPageContent
      province={province}
      municipality={municipality}
      year={latestYear}
      lang={lang}
    />
  );
}
