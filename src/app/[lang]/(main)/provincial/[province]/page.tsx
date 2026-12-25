import { ProvincialYearPageContent } from "@/app/[lang]/(main)/provincial/[province]/[year]/page";
import { initLingui } from "@/initLingui";
import { BASE_URL, locales } from "@/lib/constants";
import { translateDataLabel } from "@/lib/dataLabels";
import {
  getProvincialSlugs,
  getAvailableYearsForJurisdiction,
} from "@/lib/jurisdictions";
import { provinceNames } from "@/lib/provinceNames";
import { budgetCardImagePath } from "@/lib/share";
import { resolveOriginFromHeaders } from "@/lib/siteUrl";
import { generateHreflangAlternates } from "@/lib/utils";
import { useLingui } from "@lingui/react/macro";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { Metadata } from "next";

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

  initLingui(lang);
  // eslint-disable-next-line react-hooks/rules-of-hooks
  const { t } = useLingui();
  const displayName = translateDataLabel(
    provinceNames[province] ?? province,
    lang,
  );

  // Set canonical URL to the latest year's URL to avoid duplicate content SEO issues
  const canonical = `${BASE_URL}/${lang}/provincial/${province}/${latestYear}`;
  const origin = resolveOriginFromHeaders(await headers());
  const title = t`${displayName} Government Spending | Canada Spends`;
  const ogImage = `${origin}${budgetCardImagePath(`provincial/${province}/${latestYear}`, lang)}`;

  return {
    title,
    alternates: {
      ...generateHreflangAlternates(lang, `/provincial/[province]`, {
        province,
      }),
      canonical,
    },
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

export default async function ProvincialPage({
  params,
}: {
  params: Promise<{ province: string; lang: string }>;
}) {
  const { province, lang } = await params;

  // Get the latest year for this province
  const years = getAvailableYearsForJurisdiction(province);
  const latestYear = years.length > 0 ? years[0] : null;

  if (!latestYear) {
    notFound();
  }

  // Use the component from the year route
  return (
    <ProvincialYearPageContent
      province={province}
      year={latestYear}
      lang={lang}
    />
  );
}
