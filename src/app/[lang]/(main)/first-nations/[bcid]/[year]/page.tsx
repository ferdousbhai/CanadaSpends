import { notFound } from "next/navigation";
import { Trans, useLingui } from "@lingui/react/macro";
import { initLingui } from "@/initLingui";
import {
  H1,
  InternalLink,
  Page,
  PageContent,
  Section,
} from "@/components/Layout";
import { FirstNationsPageContent } from "@/components/first-nations";
import {
  getAllFirstNations,
  getClaimsByFirstNation,
  getFirstNationById,
  getFirstNationYearData,
  type FirstNationInfo,
} from "@/lib/supabase";
import { BASE_URL, locales } from "@/lib/constants";
import { translateDataLabel } from "@/lib/dataLabels";
import { generateHreflangAlternates } from "@/lib/utils";
import { Metadata } from "next";

export const revalidate = 3600;
export const dynamicParams = true;

const PROVINCE_NAMES: Record<string, string> = {
  AB: "Alberta",
  BC: "British Columbia",
  MB: "Manitoba",
  NB: "New Brunswick",
  NL: "Newfoundland and Labrador",
  NS: "Nova Scotia",
  NT: "Northwest Territories",
  NU: "Nunavut",
  ON: "Ontario",
  PE: "Prince Edward Island",
  QC: "Quebec",
  SK: "Saskatchewan",
  YT: "Yukon",
};

export async function generateStaticParams() {
  try {
    const firstNations = await getAllFirstNations();

    return locales.flatMap((lang) =>
      firstNations.flatMap((firstNation) =>
        firstNation.availableYears.map((year) => ({
          lang,
          bcid: firstNation.bcid,
          year,
        })),
      ),
    );
  } catch (error) {
    console.warn(
      "[first-nations/[bcid]/[year]] Skipping static params pre-generation (Supabase unreachable):",
      error instanceof Error ? error.message : String(error),
    );
    return [];
  }
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string; bcid: string; year: string }>;
}): Promise<Metadata> {
  const { lang, bcid, year } = await params;

  let firstNation: FirstNationInfo | null = null;
  try {
    firstNation = await getFirstNationById(bcid);
  } catch (error) {
    console.warn(
      `[first-nations/${bcid}/${year}] Failed to fetch metadata (Supabase unreachable):`,
      error instanceof Error ? error.message : String(error),
    );
    return {};
  }

  if (!firstNation) {
    return {};
  }

  initLingui(lang);

  // eslint-disable-next-line react-hooks/rules-of-hooks
  const { t } = useLingui();
  const isFr = lang === "fr";
  const provinceDisplay = firstNation.province
    ? translateDataLabel(
        PROVINCE_NAMES[firstNation.province.toUpperCase()] ||
          firstNation.province,
        lang,
      )
    : null;
  const provinceSuffix = provinceDisplay ? `, ${provinceDisplay}` : "";

  const title = isFr
    ? `${firstNation.name} — Données financières ${year}${provinceSuffix} | Canada Spends`
    : `${firstNation.name} ${year} Financial Data${provinceSuffix} | Canada Spends`;

  const description = t`View ${year} financial statements for ${firstNation.name}${provinceSuffix}. Includes statement of operations, financial position, and remuneration data from the First Nations Financial Transparency Act annual report.`;
  const ogImage = `${BASE_URL}/${isFr ? "fr" : "en"}/og/budget`;

  return {
    title,
    description,
    alternates: generateHreflangAlternates(
      lang,
      "/first-nations/[bcid]/[year]",
      {
        bcid,
        year,
      },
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

export default async function FirstNationYearPage({
  params,
}: {
  params: Promise<{ lang: string; bcid: string; year: string }>;
}) {
  const { lang, bcid, year } = await params;
  const isFr = lang === "fr";
  initLingui(lang);

  const renderUnavailable = () => (
    <Page>
      <PageContent>
        <Section>
          <H1>
            <Trans>First Nations Financial Data</Trans>
          </H1>
          <div
            role="status"
            className="mt-6 border border-border bg-card rounded-lg p-6 text-center"
          >
            <p className="text-foreground font-medium">
              {isFr
                ? "Les données financières des Premières Nations sont temporairement indisponibles."
                : "First Nations financial data is temporarily unavailable."}
            </p>
            <p className="text-sm text-foreground/60 mt-1 mb-4">
              {isFr
                ? "La base de données source n'a pas pu être jointe. Veuillez réessayer sous peu."
                : "The upstream database could not be reached. Please try again shortly."}
            </p>
            <InternalLink href="/first-nations" lang={lang}>
              <Trans>Browse all First Nations</Trans>
            </InternalLink>
          </div>
        </Section>
      </PageContent>
    </Page>
  );

  let firstNation: FirstNationInfo | null = null;
  try {
    firstNation = await getFirstNationById(bcid);
  } catch (error) {
    console.warn(
      `[first-nations/${bcid}/${year}] Failed to fetch First Nation (Supabase unreachable):`,
      error instanceof Error ? error.message : String(error),
    );
    return renderUnavailable();
  }

  if (!firstNation) {
    notFound();
  }

  if (!firstNation.availableYears.includes(year)) {
    notFound();
  }

  let firstNationYearData;
  let claims;
  try {
    [firstNationYearData, claims] = await Promise.all([
      getFirstNationYearData(bcid, year),
      getClaimsByFirstNation(bcid),
    ]);
  } catch (error) {
    console.warn(
      `[first-nations/${bcid}/${year}] Failed to fetch year data (Supabase unreachable):`,
      error instanceof Error ? error.message : String(error),
    );
    return renderUnavailable();
  }

  const {
    statementOfOperations,
    statementOfFinancialPosition,
    remuneration,
    notes,
  } = firstNationYearData;

  if (
    !statementOfOperations &&
    !statementOfFinancialPosition &&
    !remuneration &&
    !notes
  ) {
    notFound();
  }

  return (
    <FirstNationsPageContent
      firstNation={firstNation}
      year={year}
      statementOfOperations={statementOfOperations}
      statementOfFinancialPosition={statementOfFinancialPosition}
      remuneration={remuneration}
      notes={notes}
      claims={claims}
      lang={lang}
    />
  );
}
