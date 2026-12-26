import { redirect, notFound } from "next/navigation";
import { Trans, useLingui } from "@lingui/react/macro";
import { initLingui } from "@/initLingui";
import {
  getFirstNationById,
  getAllFirstNations,
  type FirstNationInfo,
} from "@/lib/supabase";
import { locales, BASE_URL } from "@/lib/constants";
import { translateDataLabel } from "@/lib/dataLabels";
import {
  H1,
  Intro,
  Page,
  PageContent,
  Section,
  InternalLink,
} from "@/components/Layout";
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
      firstNations.map((firstNation) => ({
        lang,
        bcid: firstNation.bcid,
      })),
    );
  } catch (error) {
    console.warn(
      "[first-nations/[bcid]] Skipping static params pre-generation (Supabase unreachable):",
      error instanceof Error ? error.message : String(error),
    );
    return [];
  }
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string; bcid: string }>;
}): Promise<Metadata> {
  const { lang, bcid } = await params;

  let firstNation: FirstNationInfo | null = null;
  try {
    firstNation = await getFirstNationById(bcid);
  } catch (error) {
    console.warn(
      `[first-nations/${bcid}] Failed to fetch metadata (Supabase unreachable):`,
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

  const latestYear = firstNation.availableYears[0];
  const alternates = latestYear
    ? generateHreflangAlternates(lang, "/first-nations/[bcid]/[year]", {
        bcid,
        year: latestYear,
      })
    : generateHreflangAlternates(lang, "/first-nations/[bcid]", { bcid });

  const provinceDisplay = firstNation.province
    ? translateDataLabel(
        PROVINCE_NAMES[firstNation.province.toUpperCase()] ||
          firstNation.province,
        lang,
      )
    : null;
  const provinceSuffix = provinceDisplay ? `, ${provinceDisplay}` : "";
  const title = `${firstNation.name}${provinceSuffix} | ${t`First Nations`} | Canada Spends`;
  const description = latestYear
    ? t`View financial data for ${firstNation.name}${provinceSuffix} from the First Nations Financial Transparency Act annual reports.`
    : t`${firstNation.name}${provinceSuffix} - No financial data is currently available under the First Nations Financial Transparency Act.`;
  const ogImage = `${BASE_URL}/${lang === "fr" ? "fr" : "en"}/og/budget`;

  return {
    title,
    description,
    alternates,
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

export default async function FirstNationOverviewPage({
  params,
}: {
  params: Promise<{ lang: string; bcid: string }>;
}) {
  const { lang, bcid } = await params;
  const isFr = lang === "fr";

  let firstNation: FirstNationInfo | null = null;
  let dataUnavailable = false;
  try {
    firstNation = await getFirstNationById(bcid);
  } catch (error) {
    dataUnavailable = true;
    console.warn(
      `[first-nations/${bcid}] Failed to fetch First Nation (Supabase unreachable):`,
      error instanceof Error ? error.message : String(error),
    );
  }

  if (dataUnavailable) {
    initLingui(lang);
    return (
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
  }

  if (!firstNation) {
    notFound();
  }

  const latestYear = firstNation.availableYears[0];

  if (latestYear) {
    redirect(`/${lang}/first-nations/${bcid}/${latestYear}`);
  }

  initLingui(lang);

  const provinceDisplay = firstNation.province
    ? translateDataLabel(
        PROVINCE_NAMES[firstNation.province.toUpperCase()] ||
          firstNation.province,
        lang,
      )
    : null;

  return (
    <Page>
      <PageContent>
        <Section>
          <H1>{firstNation.name}</H1>
          <Intro>
            {isFr
              ? provinceDisplay
                ? `${firstNation.name} est une Première Nation (${provinceDisplay}).`
                : `${firstNation.name} est une Première Nation.`
              : provinceDisplay
                ? `${firstNation.name} is a First Nation in ${provinceDisplay}.`
                : `${firstNation.name} is a First Nation.`}
          </Intro>
        </Section>
        <Section>
          <div className="bg-gray-50 border border-gray-200 rounded-lg p-8 text-center">
            <p className="text-gray-600 mb-4">
              <Trans>
                No financial data is currently available for {firstNation.name}.
              </Trans>
            </p>
            <p className="text-sm text-gray-500 mb-6">
              <Trans>
                Financial data from annual reports published under the First
                Nations Financial Transparency Act will appear here once
                available.
              </Trans>
            </p>
            <InternalLink
              href="/first-nations"
              lang={lang}
              className="inline-block px-4 py-2 bg-primary text-white rounded-md hover:bg-auburn-900 transition-colors"
            >
              <Trans>Browse all First Nations</Trans>
            </InternalLink>
          </div>
        </Section>
      </PageContent>
    </Page>
  );
}
