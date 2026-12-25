import { Metadata } from "next";
import { H1, Page, PageContent, Section } from "@/components/Layout";
import { CompareDashboard } from "@/components/CompareDashboard";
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
  return {
    title: "Compare budgets | Canada Spends",
    description:
      "Provincial and city spending, revenue, balance, debt interest and property tax per person, side by side.",
    alternates: generateHreflangAlternates(lang, "/compare"),
  };
}

export default async function ComparePage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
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
          <H1>Compare budgets</H1>
        </Section>
        <Section className="mt-8">
          <CompareDashboard jurisdictions={jurisdictions} lang={lang} />
        </Section>
      </PageContent>
    </Page>
  );
}
