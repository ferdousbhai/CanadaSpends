import { Metadata } from "next";
import { headers } from "next/headers";
import { Trans, useLingui } from "@lingui/react/macro";
import { H1, Page, PageContent, Section } from "@/components/Layout";
import { CompareDashboard } from "@/components/CompareDashboard";
import { initLingui } from "@/initLingui";
import { loadAllJurisdictions } from "@/lib/budgets/loader";
import { translateDataLabel } from "@/lib/dataLabels";
import {
  compareCardImagePath,
  comparePagePath,
  filterByCompareScope,
  parseCompareUrlState,
} from "@/lib/share";
import { resolveOriginFromHeaders } from "@/lib/siteUrl";
import { generateHreflangAlternates } from "@/lib/utils";

type ComparePageProps = {
  params: Promise<{ lang: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata({
  params,
  searchParams,
}: ComparePageProps): Promise<Metadata> {
  const { lang } = await params;
  const sp = await searchParams;
  initLingui(lang);
  // eslint-disable-next-line react-hooks/rules-of-hooks
  const { t } = useLingui();

  const state = parseCompareUrlState(sp);
  const origin = resolveOriginFromHeaders(await headers());
  const latest = loadAllJurisdictions({ latestOnly: true });
  const scoped = filterByCompareScope(latest, state.scope);
  const matchA = state.a ? scoped.find((j) => j.id === state.a) : undefined;
  const matchB = state.b ? scoped.find((j) => j.id === state.b) : undefined;
  const defaultA =
    state.scope === "municipal"
      ? (scoped.find((j) => j.slug === "toronto") ?? scoped[0])
      : scoped[0];
  const defaultB =
    state.scope === "municipal"
      ? (scoped.find((j) => j.slug === "montreal") ?? scoped[1])
      : scoped[1];
  const pairA = matchA ?? (state.view === "head2head" ? defaultA : undefined);
  const pairB =
    matchB ??
    (state.view === "head2head"
      ? defaultB && defaultB.id !== pairA?.id
        ? defaultB
        : scoped.find((j) => j.id !== pairA?.id)
      : undefined);

  const isPair = Boolean(pairA && pairB && state.view !== "rank");
  const title = isPair
    ? `${translateDataLabel(pairA!.name, lang)} ${lang === "fr" ? "c." : "vs"} ${translateDataLabel(pairB!.name, lang)} | Canada Spends`
    : t`Compare budgets | Canada Spends`;
  const description = isPair
    ? lang === "fr"
      ? `Budget par personne, dépenses totales et solde : ${translateDataLabel(pairA!.name, lang)} (${pairA!.financialYear}) et ${translateDataLabel(pairB!.name, lang)} (${pairB!.financialYear}).`
      : `Per-person spending, total budget, and fiscal balance: ${pairA!.name} (${pairA!.financialYear}) vs ${pairB!.name} (${pairB!.financialYear}).`
    : t`Provincial, territorial, and city spending, revenue, balance, debt interest and property tax per person, side by side.`;

  const ogImageUrl = `${origin}${compareCardImagePath(state, lang)}`;
  const shareUrl = `${origin}${comparePagePath(state, lang)}`;

  return {
    title,
    description,
    alternates: generateHreflangAlternates(lang, "/compare"),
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

export default async function ComparePage({
  params,
  searchParams,
}: ComparePageProps) {
  const { lang } = await params;
  const sp = await searchParams;
  initLingui(lang);

  const initialState = parseCompareUrlState(sp);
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
          <CompareDashboard
            jurisdictions={jurisdictions}
            lang={lang}
            initialState={initialState}
          />
        </Section>
      </PageContent>
    </Page>
  );
}
