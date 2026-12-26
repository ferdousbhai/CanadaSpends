import { JurisdictionPageContent } from "@/components/JurisdictionPageContent";
import { initLingui } from "@/initLingui";
import { getJurisdictionByKey } from "@/lib/budgets/loader";
import { translateDataLabel } from "@/lib/dataLabels";
import { formatBudgetAmount } from "@/lib/format";
import {
  getExpandedDepartments,
  getJurisdictionData,
  getProvincialSlugs,
  getAvailableYearsForJurisdiction,
} from "@/lib/jurisdictions";
import { locales } from "@/lib/constants";
import { provinceNames } from "@/lib/provinceNames";
import { budgetCardImagePath } from "@/lib/share";
import { resolveOriginFromHeaders } from "@/lib/siteUrl";
import { generateHreflangAlternates } from "@/lib/utils";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import type { Metadata } from "next";

export const dynamicParams = false;

export async function buildProvincialMetadata(
  province: string,
  year: string,
  lang: string,
): Promise<Metadata> {
  initLingui(lang);
  const isFr = lang === "fr";
  const normalized = getJurisdictionByKey("provincial", province, year);
  const displayName = translateDataLabel(
    normalized?.name ?? provinceNames[province] ?? province,
    lang,
  );
  const financialYear = normalized?.financialYear ?? year;
  const origin = resolveOriginFromHeaders(await headers());
  const title = isFr
    ? `Dépenses gouvernementales : ${displayName} (${financialYear}) | Canada Spends`
    : `${displayName} Government Spending (${financialYear}) | Canada Spends`;

  let description: string;
  if (normalized) {
    const spending = formatBudgetAmount(normalized.spendingBillions, lang);
    const revenue = formatBudgetAmount(normalized.revenueBillions, lang);
    description = isFr
      ? `Budget de ${displayName} (${financialYear}) : ${spending} de dépenses, ${revenue} de revenus, ventilation par ministère et sources des comptes publics.`
      : `${displayName} ${financialYear} budget breakdown: ${spending} in spending, ${revenue} in revenue, department totals, and primary Public Accounts sources.`;
  } else {
    description = isFr
      ? `Ventilation des dépenses, des revenus et de la dette publique pour ${displayName} (${financialYear}) selon les comptes publics.`
      : `Breakdown of government spending, revenue, and debt for ${displayName} (${financialYear}) from official Public Accounts.`;
  }

  const ogImage = `${origin}${budgetCardImagePath(`provincial/${province}/${year}`, lang)}`;

  return {
    title,
    description,
    alternates: generateHreflangAlternates(
      lang,
      `/provincial/${province}/${year}`,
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
  params: Promise<{ province: string; year: string; lang: string }>;
}): Promise<Metadata> {
  const { province, year, lang } = await params;
  return buildProvincialMetadata(province, year, lang);
}

export async function generateStaticParams() {
  const provinces = getProvincialSlugs();

  const all = locales.flatMap((lang) =>
    provinces.flatMap((province) => {
      const years = getAvailableYearsForJurisdiction(province);
      return years.map((year) => ({
        lang,
        province,
        year,
      }));
    }),
  );

  return all;
}

type ProvincialYearPageContentProps = {
  province: string;
  year: string;
  lang: string;
};

export async function ProvincialYearPageContent({
  province,
  year,
  lang,
}: ProvincialYearPageContentProps) {
  initLingui(lang);

  try {
    const { jurisdiction, sankey } = getJurisdictionData(province, year);
    const departments = getExpandedDepartments(province, year);
    const availableYears = getAvailableYearsForJurisdiction(province);

    return (
      <JurisdictionPageContent
        jurisdiction={jurisdiction}
        sankey={sankey}
        departments={departments}
        lang={lang}
        basePath={`/${lang}/provincial/${province}/${year}`}
        fullScreenPath={`/provincial/${province}/${year}/spending-full-screen`}
        availableYears={availableYears}
        currentYear={year}
      />
    );
  } catch {
    notFound();
  }
}

export default async function ProvincialYearPage({
  params,
}: {
  params: Promise<{ province: string; year: string; lang: string }>;
}) {
  const { province, year, lang } = await params;
  return (
    <ProvincialYearPageContent province={province} year={year} lang={lang} />
  );
}
