import { Trans, useLingui } from "@lingui/react/macro";
import { initLingui } from "@/initLingui";
import { H1, Intro, Page, PageContent, Section } from "@/components/Layout";
import { RemunerationOverview } from "@/components/first-nations";
import {
  getBandRemunerationSummary,
  type BandRemunerationSummary,
} from "@/lib/supabase";
import { BASE_URL, locales } from "@/lib/constants";
import { generateHreflangAlternates } from "@/lib/utils";
import { Metadata } from "next";

export const revalidate = 3600;
export const dynamicParams = true;

export async function generateStaticParams() {
  return locales.map((lang) => ({ lang }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang } = await params;
  initLingui(lang);

  // eslint-disable-next-line react-hooks/rules-of-hooks
  const { t } = useLingui();
  const title = t`First Nations Remuneration Overview | Canada Spends`;
  const description =
    lang === "fr"
      ? "Comparez la rémunération des dirigeants des Premières Nations : rémunération totale, dépenses et entrées individuelles tirées des rapports annuels."
      : "Compare remuneration data across First Nations. View total compensation, expenses, and individual official entries from annual reports.";
  const ogImage = `${BASE_URL}/${lang === "fr" ? "fr" : "en"}/og/budget`;

  return {
    title,
    description,
    alternates: generateHreflangAlternates(lang, "/first-nations/remuneration"),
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

export default async function RemunerationPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  initLingui(lang);

  let summaries: BandRemunerationSummary[] = [];
  let dataUnavailable = false;
  try {
    summaries = await getBandRemunerationSummary();
  } catch (error) {
    dataUnavailable = true;
    console.warn(
      "[first-nations/remuneration] Failed to fetch remuneration summary (Supabase unreachable):",
      error instanceof Error ? error.message : String(error),
    );
  }

  return (
    <Page>
      <PageContent>
        <Section>
          <H1>
            <Trans>First Nations Remuneration Overview</Trans>
          </H1>
          <Intro>
            <Trans>
              Compare remuneration data across First Nations. Data is extracted
              from remuneration schedules published under the First Nations
              Financial Transparency Act (FNFTA). Click any row to see
              individual official entries.
            </Trans>
          </Intro>
        </Section>
        <Section>
          <RemunerationOverview
            summaries={summaries}
            lang={lang}
            dataUnavailable={dataUnavailable}
          />
        </Section>
      </PageContent>
    </Page>
  );
}
