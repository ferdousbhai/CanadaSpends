import type { Metadata } from "next";
import { Trans } from "@lingui/react/macro";
import { ArrowUpRight } from "lucide-react";
import { initLingui } from "@/initLingui";
import { detectMacroAnomalies } from "@/lib/anomalies/engine";
import { translateDataLabel } from "@/lib/dataLabels";
import { formatShare } from "@/lib/format";
import { cleanSourceLabel, localizeSourceLabel } from "@/lib/home/budgetView";
import { outlierSharePath } from "@/lib/share";

export const metadata: Metadata = {
  robots: { index: false, follow: true },
};

export default async function EmbedOutlierPage({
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
  const leads = detectMacroAnomalies({ includeDataAudit: true, lang });
  const lead = (rawId ? leads.find((l) => l.id === rawId) : null) ?? leads[0];

  if (!lead) return null;

  const isShare =
    lead.category === "deficit_pressure" ||
    lead.category === "debt_service_burden";
  const figure =
    lead.deltaPct === undefined
      ? lead.metricFormatted
      : isShare
        ? formatShare(lead.metricValue, lang)
        : formatShare(lead.deltaPct, lang, { signed: true });

  const source = lead.citations[0] ?? null;
  const fullUrl = outlierSharePath(lead.id, lang);

  return (
    <div className="min-h-screen border-t-4 border-primary bg-plate px-5 py-6 text-linen-100 sm:px-7">
      <div className="mx-auto flex max-w-3xl flex-col gap-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-linen-100/15 pb-3">
          <div className="flex items-baseline gap-3">
            <span className="display text-xl text-white">
              {translateDataLabel(lead.jurisdictionName, lang)}
            </span>
            <span className="font-mono text-xs text-linen-100/65">
              {lead.financialYear}
            </span>
          </div>
          <span className="font-mono text-xs text-linen-100/70">
            {lead.metricFormatted}
            {lead.baselineFormatted ? ` · ${lead.baselineFormatted}` : ""}
          </span>
        </div>

        <div className="display text-[clamp(3rem,10vw,4.75rem)] leading-none tracking-[-0.03em] text-white">
          {figure}
        </div>

        <h1 className="display text-xl leading-snug text-linen-100 sm:text-2xl">
          {lead.headline}
        </h1>

        <p className="text-base leading-relaxed text-linen-100/80">
          {lead.summary}
        </p>

        <div className="mt-2 flex flex-wrap items-center justify-between gap-4 border-t border-linen-100/15 pt-3 text-xs text-linen-100/70">
          {source ? (
            <a
              href={source.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 underline decoration-linen-100/30 underline-offset-4 hover:text-white"
            >
              {localizeSourceLabel(cleanSourceLabel(source.label), lang)}
              <ArrowUpRight className="size-3" aria-hidden="true" />
            </a>
          ) : (
            <span />
          )}
          <a
            href={fullUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-mono text-linen-100 hover:text-white hover:underline"
          >
            <Trans>Canada Spends</Trans>
            <ArrowUpRight className="size-3.5" aria-hidden="true" />
          </a>
        </div>
      </div>
    </div>
  );
}
