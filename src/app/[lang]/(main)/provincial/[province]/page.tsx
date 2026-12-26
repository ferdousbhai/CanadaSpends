import {
  buildProvincialMetadata,
  ProvincialYearPageContent,
} from "@/app/[lang]/(main)/provincial/[province]/[year]/page";
import { locales } from "@/lib/constants";
import {
  getProvincialSlugs,
  getAvailableYearsForJurisdiction,
} from "@/lib/jurisdictions";
import { notFound } from "next/navigation";
import type { Metadata } from "next";

export const dynamicParams = false;

export async function generateStaticParams() {
  const provinces = getProvincialSlugs();

  return locales.flatMap((lang) =>
    provinces.map((province) => ({
      lang,
      province,
    })),
  );
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ province: string; lang: string }>;
}): Promise<Metadata> {
  const { province, lang } = await params;
  const years = getAvailableYearsForJurisdiction(province);
  const latestYear = years.length > 0 ? years[0] : null;

  if (!latestYear) {
    return {};
  }

  // Both canonical and hreflang alternates point to the canonical /{latestYear} URL
  return buildProvincialMetadata(province, latestYear, lang);
}

export default async function ProvincialPage({
  params,
}: {
  params: Promise<{ province: string; lang: string }>;
}) {
  const { province, lang } = await params;

  const years = getAvailableYearsForJurisdiction(province);
  const latestYear = years.length > 0 ? years[0] : null;

  if (!latestYear) {
    notFound();
  }

  return (
    <ProvincialYearPageContent
      province={province}
      year={latestYear}
      lang={lang}
    />
  );
}
