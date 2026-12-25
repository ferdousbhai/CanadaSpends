import type { Metadata } from "next";
import { resolveJurisdictionById } from "@/app/api/v1/_shared";
import { EmbedBudgetCard } from "@/components/embed/EmbedBudgetCard";
import { initLingui } from "@/initLingui";
import { loadAllJurisdictions } from "@/lib/budgets/loader";
import { toBudgetViews } from "@/lib/home/budgetView";

export const metadata: Metadata = {
  robots: { index: false, follow: true },
};

export default async function EmbedBudgetPage({
  params,
  searchParams,
}: {
  params: Promise<{ lang: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { lang } = await params;
  const sp = await searchParams;
  initLingui(lang);

  const rawId = Array.isArray(sp.id) ? sp.id[0] : sp.id;
  const jurisdiction =
    (rawId ? resolveJurisdictionById(rawId) : null) ??
    loadAllJurisdictions({ level: "federal", latestOnly: true })[0] ??
    loadAllJurisdictions({ latestOnly: true })[0];

  if (!jurisdiction) return null;

  const [view] = toBudgetViews([jurisdiction]);
  return <EmbedBudgetCard budget={view} lang={lang} />;
}
