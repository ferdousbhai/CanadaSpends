import { Metadata } from "next";
import { Trans, useLingui } from "@lingui/react/macro";
import { H1, Page, PageContent, Section } from "@/components/Layout";
import { LeadsDashboard } from "@/components/LeadsDashboard";
import { initLingui } from "@/initLingui";
import { detectMacroAnomalies } from "@/lib/anomalies";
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
    title: t`Outliers | Canada Spends`,
    description: t`Deficits, debt interest, one-year swings and per-person gaps in Canadian budgets, each linked to its source document.`,
    alternates: generateHreflangAlternates(lang, "/leads"),
  };
}

export default async function LeadsPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  initLingui(lang);

  const initialLeads = detectMacroAnomalies({ lang });
  const auditLeads = detectMacroAnomalies({
    includeDataAudit: true,
    category: "data_reconciliation_drift",
    lang,
  });
  const jurisdictionsAnalyzed = loadAllJurisdictions().length;
  const generatedAt = new Date().toISOString();

  return (
    <Page>
      <PageContent>
        <Section>
          <H1>
            <Trans>Outliers</Trans>
          </H1>
        </Section>
        <Section className="mt-8">
          <LeadsDashboard
            initialLeads={initialLeads}
            auditLeads={auditLeads}
            jurisdictionsAnalyzed={jurisdictionsAnalyzed}
            generatedAt={generatedAt}
            lang={lang}
          />
        </Section>
      </PageContent>
    </Page>
  );
}
