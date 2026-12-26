import { Metadata } from "next";
import { headers } from "next/headers";
import { Trans, useLingui } from "@lingui/react/macro";
import { H1, Page, PageContent, Section } from "@/components/Layout";
import { LeadsDashboard } from "@/components/LeadsDashboard";
import { initLingui } from "@/initLingui";
import { detectMacroAnomalies } from "@/lib/anomalies";
import type { AnomalyCategory, AnomalySeverity } from "@/lib/anomalies/types";
import { loadAllJurisdictions } from "@/lib/budgets/loader";
import type { BudgetPeerGroup } from "@/lib/budgets/schema";
import { outlierCardImagePath, outlierSharePath } from "@/lib/share";
import { resolveOriginFromHeaders } from "@/lib/siteUrl";
import { generateHreflangAlternates } from "@/lib/utils";

type LeadsPageProps = {
  params: Promise<{ lang: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

function firstParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export async function generateMetadata({
  params,
  searchParams,
}: LeadsPageProps): Promise<Metadata> {
  const { lang } = await params;
  const sp = await searchParams;
  initLingui(lang);
  // eslint-disable-next-line react-hooks/rules-of-hooks
  const { t } = useLingui();

  const origin = resolveOriginFromHeaders(await headers());
  const requestedId = firstParam(sp.id)?.trim();
  const leads = detectMacroAnomalies({ includeDataAudit: true, lang });
  const selected = requestedId
    ? leads.find((l) => l.id === requestedId)
    : undefined;

  const title = selected
    ? `${selected.headline} | Canada Spends`
    : t`Outliers | Canada Spends`;
  const description = selected
    ? selected.summary
    : t`Deficits, debt interest, one-year swings and per-person gaps in Canadian budgets, each linked to its source document.`;
  const ogImageUrl = selected
    ? `${origin}${outlierCardImagePath(selected.id, lang)}`
    : `${origin}/${lang === "fr" ? "fr" : "en"}/og/outlier`;
  const shareUrl = selected
    ? `${origin}${outlierSharePath(selected.id, lang)}`
    : `${origin}/${lang === "fr" ? "fr" : "en"}/leads`;

  return {
    title,
    description,
    alternates: generateHreflangAlternates(lang, "/leads"),
    openGraph: {
      title,
      description,
      url: shareUrl,
      siteName: "Canada Spends",
      type: "website",
      images: [{ url: ogImageUrl, width: 1200, height: 630, alt: title }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [ogImageUrl],
    },
  };
}

export default async function LeadsPage({
  params,
  searchParams,
}: LeadsPageProps) {
  const { lang } = await params;
  const sp = await searchParams;
  initLingui(lang);

  const initialLeads = detectMacroAnomalies({ lang });
  const auditLeads = detectMacroAnomalies({
    includeDataAudit: true,
    category: "data_reconciliation_drift",
    lang,
  });
  const jurisdictionsAnalyzed = loadAllJurisdictions().length;
  const generatedAt = new Date().toISOString();

  const initialSelectedId = firstParam(sp.id)?.trim() || undefined;
  const rawLevel = firstParam(sp.level);
  const initialLevel: "all" | BudgetPeerGroup =
    rawLevel === "federal" ||
    rawLevel === "provincial" ||
    rawLevel === "territorial" ||
    rawLevel === "municipal"
      ? rawLevel
      : "all";
  const rawSeverity = firstParam(sp.severity);
  const initialSeverity: "all" | AnomalySeverity =
    rawSeverity === "high" || rawSeverity === "medium" || rawSeverity === "low"
      ? rawSeverity
      : "all";
  const rawCategory = firstParam(sp.category) as AnomalyCategory | undefined;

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
            initialSelectedId={initialSelectedId}
            initialLevel={initialLevel}
            initialSeverity={initialSeverity}
            initialCategory={rawCategory}
          />
        </Section>
      </PageContent>
    </Page>
  );
}
