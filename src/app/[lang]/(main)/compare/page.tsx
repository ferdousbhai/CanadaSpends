import { Metadata } from "next";
import { Trans, useLingui } from "@lingui/react/macro";
import { H1, Page, PageContent, Section } from "@/components/Layout";
import { CompareDashboard } from "@/components/CompareDashboard";
import { initLingui } from "@/initLingui";
import { loadAllJurisdictions } from "@/lib/budgets/loader";
import { locales } from "@/lib/constants";
import { generateHreflangAlternates } from "@/lib/utils";

export const dynamic = "force-static";

export function generateStaticParams() {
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
  return {
    title: t`Compare budgets | Canada Spends`,
    description: t`Provincial and city spending, revenue, balance, debt interest and property tax per person, side by side.`,
    alternates: generateHreflangAlternates(lang, "/compare"),
  };
}

export default async function ComparePage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  initLingui(lang);

  const jurisdictions = loadAllJurisdictions({ latestOnly: true }).map((j) => ({
    ...j,
    methodology: undefined,
    revenueStreams: [],
    departments: j.departments.slice(0, 5).map((d) => ({
      name: d.name,
      slug: d.slug,
      amountBillions: d.amountBillions,
      shareOfTotalPct: d.shareOfTotalPct,
    })),
  }));

  return (
    <Page>
      <PageContent>
        <Section>
          <H1>
            <Trans>Compare budgets</Trans>
          </H1>
        </Section>
        <Section className="mt-8">
          <CompareDashboard jurisdictions={jurisdictions} lang={lang} />
        </Section>
      </PageContent>
    </Page>
  );
}
