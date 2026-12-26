import { Trans, useLingui } from "@lingui/react/macro";
import { initLingui } from "@/initLingui";
import { H1, Intro, Page, PageContent, Section } from "@/components/Layout";
import {
  FirstNationsFAQ,
  FirstNationsSearch,
} from "@/components/first-nations";
import { getAllFirstNations, type FirstNationInfo } from "@/lib/supabase";
import { BASE_URL, locales } from "@/lib/constants";
import { generateHreflangAlternates } from "@/lib/utils";
import { Metadata } from "next";

export const revalidate = 3600; // Revalidate every hour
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
  const title = t`First Nations Financial Data | Canada Spends`;
  const description = t`Explore financial data from First Nations across Canada. View statements of operations, financial positions, and remuneration from annual reports published under the First Nations Financial Transparency Act (FNFTA).`;
  const ogImage = `${BASE_URL}/${lang === "fr" ? "fr" : "en"}/og/budget`;

  return {
    title,
    description,
    alternates: generateHreflangAlternates(lang, "/first-nations"),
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

export default async function FirstNationsIndexPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  initLingui(lang);

  let firstNations: FirstNationInfo[] = [];
  let dataUnavailable = false;
  try {
    firstNations = await getAllFirstNations();
  } catch (error) {
    dataUnavailable = true;
    console.warn(
      "[first-nations] Failed to fetch First Nations index (Supabase unreachable):",
      error instanceof Error ? error.message : String(error),
    );
  }

  return (
    <Page>
      <PageContent>
        <Section>
          <H1>
            <Trans>First Nations Financial Data</Trans>
          </H1>
          <Intro>
            <Trans>
              Explore financial data from First Nations across Canada. Data is
              extracted from annual reports published under the First Nations
              Financial Transparency Act (FNFTA), including statements of
              operations, financial position, and remuneration.
            </Trans>
          </Intro>
        </Section>
        <Section>
          <FirstNationsSearch
            firstNations={firstNations}
            lang={lang}
            dataUnavailable={dataUnavailable}
          />
        </Section>
        <Section>
          <FirstNationsFAQ />
        </Section>
      </PageContent>
    </Page>
  );
}
