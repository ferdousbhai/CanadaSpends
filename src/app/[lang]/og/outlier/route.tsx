import { ImageResponse } from "next/og";
import { detectMacroAnomalies } from "@/lib/anomalies/engine";
import type { AnomalyCategory, SpendingAnomaly } from "@/lib/anomalies/types";
import { translateDataLabel } from "@/lib/dataLabels";
import { formatShare } from "@/lib/format";
import { cleanSourceLabel } from "@/lib/home/budgetView";
import { buildOgHeaders, loadOgAssets } from "@/lib/og/assets";
import { normalizeLang } from "@/lib/share";

const WIDTH = 1200;
const HEIGHT = 630;

const COLORS = {
  plate: "#141311",
  surface: "#1d1b18",
  rule: "#2f2c27",
  ink: "#ffffff",
  linen: "#f6ece3",
  muted: "#b8afa3",
  accent: "#b64242",
  positive: "#5aa26e",
};

const CATEGORY_LABELS: Record<"en" | "fr", Record<AnomalyCategory, string>> = {
  en: {
    yoy_total_spending_jump: "Total spending, one-year change",
    yoy_department_surge: "Department, one-year change",
    per_capita_peer_outlier: "Spending per person",
    debt_service_burden: "Debt interest",
    deficit_pressure: "Deficit",
    property_tax_outlier: "Property tax per person",
    data_reconciliation_drift: "Data check",
    granular_large_award: "Large federal award",
    granular_vendor_concentration: "Federal vendor concentration",
  },
  fr: {
    yoy_total_spending_jump: "Dépenses totales, variation sur un an",
    yoy_department_surge: "Ministère, variation sur un an",
    per_capita_peer_outlier: "Dépenses par personne",
    debt_service_burden: "Intérêts sur la dette",
    deficit_pressure: "Déficit",
    property_tax_outlier: "Impôt foncier par personne",
    data_reconciliation_drift: "Contrôle des données",
    granular_large_award: "Important octroi fédéral",
    granular_vendor_concentration: "Concentration de fournisseurs fédéraux",
  },
};

function localizeSourceLabel(raw: string, lang: "en" | "fr"): string {
  if (lang !== "fr") return raw;
  return raw
    .replace(/^Public Accounts of Canada\b/i, "Comptes publics du Canada")
    .replace(/^Public Accounts\b/i, "Comptes publics")
    .replace(/^Statistics Canada Table\b/i, "Tableau de Statistique Canada")
    .replace(
      /\(Audited Consolidated Financial Statements\)/gi,
      "(états financiers consolidés vérifiés)",
    );
}

function truncate(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

function getHeroFigure(lead: SpendingAnomaly, lang: "en" | "fr"): string {
  const isShare =
    lead.category === "deficit_pressure" ||
    lead.category === "debt_service_burden";
  if (lead.deltaPct === undefined) return lead.metricFormatted;
  if (isShare) return formatShare(lead.metricValue, lang);
  return formatShare(lead.deltaPct, lang, { signed: true });
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ lang: string }> },
) {
  const lang = normalizeLang((await params).lang);
  const { searchParams } = new URL(request.url);
  const requestedId = searchParams.get("id")?.trim();
  const wantsDownload = searchParams.get("download") === "1";

  const leads = detectMacroAnomalies({ includeDataAudit: true, lang });
  const lead =
    (requestedId ? leads.find((item) => item.id === requestedId) : null) ??
    leads[0];

  if (!lead) {
    return new Response("Outlier not found", { status: 404 });
  }

  const figure = getHeroFigure(lead, lang);
  const categoryLabel = CATEGORY_LABELS[lang][lead.category] ?? lead.category;
  const displayJurisdiction = translateDataLabel(lead.jurisdictionName, lang);
  const primarySource = lead.citations[0]
    ? localizeSourceLabel(cleanSourceLabel(lead.citations[0].label), lang)
    : lead.level === "municipal"
      ? lang === "fr"
        ? "États financiers vérifiés"
        : "Audited financial statements"
      : lang === "fr"
        ? "Comptes publics officiels"
        : "Official Public Accounts";

  const isLowerOutlier =
    (lead.category === "per_capita_peer_outlier" ||
      lead.category === "property_tax_outlier") &&
    (lead.deltaPct ?? 0) < 0;
  const accentColor = isLowerOutlier ? COLORS.positive : COLORS.accent;

  const { fonts, logoLight } = loadOgAssets();
  const LOGO_W = 122;
  const LOGO_H = Math.round((LOGO_W * 133) / 433);
  const figureSize = figure.length > 9 ? 76 : figure.length > 6 ? 98 : 118;

  const downloadFilename = wantsDownload
    ? `canada-spends-outlier-${lead.id.replace(/[^a-z0-9-]+/gi, "-")}.png`
    : null;

  return new ImageResponse(
    (
      <div
        style={{
          width: WIDTH,
          height: HEIGHT,
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: COLORS.plate,
          color: COLORS.linen,
          borderTop: `8px solid ${accentColor}`,
          padding: "38px 56px 32px",
          fontFamily: "Serif",
        }}
      >
        {/* Top meta row */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            borderBottom: `1px solid ${COLORS.rule}`,
            paddingBottom: 18,
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "baseline",
              gap: 14,
            }}
          >
            <span
              style={{
                fontFamily: "Display",
                fontSize: 28,
                color: COLORS.ink,
              }}
            >
              {displayJurisdiction}
            </span>
            <span
              style={{
                fontFamily: "Mono",
                fontSize: 19,
                color: COLORS.muted,
              }}
            >
              {lead.financialYear}
            </span>
          </div>

          <div
            style={{
              display: "flex",
              fontFamily: "Mono",
              fontSize: 17,
              letterSpacing: 1.2,
              textTransform: "uppercase",
              color: accentColor,
            }}
          >
            {categoryLabel}
          </div>
        </div>

        {/* Center hero metric + narrative */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 20,
            paddingTop: 10,
            paddingBottom: 10,
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "baseline",
              gap: 28,
              flexWrap: "wrap",
            }}
          >
            <div
              style={{
                display: "flex",
                fontFamily: "Display",
                fontSize: figureSize,
                lineHeight: 0.94,
                letterSpacing: -3,
                color: COLORS.ink,
              }}
            >
              {figure}
            </div>
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                background: COLORS.surface,
                border: `1px solid ${COLORS.rule}`,
                padding: "12px 18px",
              }}
            >
              <div
                style={{
                  display: "flex",
                  fontFamily: "Mono",
                  fontSize: 22,
                  color: COLORS.linen,
                }}
              >
                {lead.metricFormatted}
              </div>
              {lead.baselineFormatted && (
                <div
                  style={{
                    display: "flex",
                    marginTop: 4,
                    fontFamily: "Mono",
                    fontSize: 16,
                    color: COLORS.muted,
                  }}
                >
                  {lang === "fr" ? "Réf. : " : "vs "}
                  {lead.baselineFormatted}
                </div>
              )}
            </div>
          </div>

          <div
            style={{
              display: "flex",
              fontFamily: "Display",
              fontSize: 34,
              lineHeight: 1.18,
              letterSpacing: -0.7,
              color: COLORS.linen,
              maxHeight: 84,
              overflow: "hidden",
            }}
          >
            {truncate(lead.headline, 108)}
          </div>

          <div
            style={{
              display: "flex",
              fontSize: 22,
              lineHeight: 1.38,
              color: COLORS.muted,
              maxHeight: 96,
              overflow: "hidden",
            }}
          >
            {truncate(lead.summary, 185)}
          </div>
        </div>

        {/* Footer */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            borderTop: `1px solid ${COLORS.rule}`,
            paddingTop: 16,
          }}
        >
          <div
            style={{
              display: "flex",
              fontSize: 17,
              color: COLORS.muted,
              maxWidth: 880,
            }}
          >
            {truncate(primarySource, 88)}
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={logoLight} width={LOGO_W} height={LOGO_H} alt="" />
        </div>
      </div>
    ),
    {
      width: WIDTH,
      height: HEIGHT,
      fonts,
      headers: buildOgHeaders(downloadFilename),
    },
  );
}
