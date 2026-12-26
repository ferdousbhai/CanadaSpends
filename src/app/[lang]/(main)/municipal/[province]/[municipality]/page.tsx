import {
  buildMunicipalMetadata,
  MunicipalYearPageContent,
} from "@/app/[lang]/(main)/municipal/[province]/[municipality]/[year]/page";
import { locales } from "@/lib/constants";
import {
  getMunicipalitiesByProvince,
  getAvailableYearsForJurisdiction,
} from "@/lib/jurisdictions";
import { notFound } from "next/navigation";
import type { Metadata } from "next";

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

  // Both canonical and hreflang alternates point to the canonical /{latestYear} URL
  return buildMunicipalMetadata(province, municipality, latestYear, lang);
}

export default async function MunicipalPage({
  params,
}: {
  params: Promise<{ province: string; municipality: string; lang: string }>;
}) {
  const { province, municipality, lang } = await params;

  const jurisdictionSlug = `${province}/${municipality}`;

  const years = getAvailableYearsForJurisdiction(jurisdictionSlug);
  const latestYear = years.length > 0 ? years[0] : null;

  if (!latestYear) {
    notFound();
  }

  return (
    <MunicipalYearPageContent
      province={province}
      municipality={municipality}
      year={latestYear}
      lang={lang}
    />
  );
}
