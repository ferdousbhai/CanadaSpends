import { JurisdictionPageContent } from "@/components/JurisdictionPageContent";
import { initLingui } from "@/initLingui";
import { translateDataLabel } from "@/lib/dataLabels";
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
import { useLingui } from "@lingui/react/macro";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import type { Metadata } from "next";

export const dynamicParams = false;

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
  initLingui(lang);
  // eslint-disable-next-line react-hooks/rules-of-hooks
  const { t } = useLingui();
  let rawName = municipality;
  try {
    rawName = getJurisdictionData(`${province}/${municipality}`, year)
      .jurisdiction.name;
  } catch {
    // Fallback to slug
  }
  const displayName = translateDataLabel(rawName, lang);
  const origin = resolveOriginFromHeaders(await headers());
  const title = t`${displayName} Government Spending | Canada Spends`;
  const ogImage = `${origin}${budgetCardImagePath(`municipal/${province}/${municipality}/${year}`, lang)}`;

  return {
    title,
    alternates: generateHreflangAlternates(
      lang,
      `/municipal/${province}/${municipality}/${year}`,
    ),
    openGraph: {
      title,
      siteName: "Canada Spends",
      type: "website",
      images: [{ url: ogImage, width: 1200, height: 630, alt: title }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      images: [ogImage],
    },
  };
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
