import { ImageResponse } from "next/og";
import { loadAllJurisdictions } from "@/lib/budgets/loader";
import type { NormalizedJurisdiction } from "@/lib/budgets/schema";
import { translateDataLabel } from "@/lib/dataLabels";
import { formatBudgetAmount, formatPerPerson, formatShare } from "@/lib/format";
import { buildOgHeaders, loadOgAssets } from "@/lib/og/assets";
import {
  filterByCompareScope,
  normalizeLang,
  parseCompareUrlState,
  type CompareMetricKey,
  type CompareScope,
} from "@/lib/share";

const WIDTH = 1200;
const HEIGHT = 630;

const COLORS = {
  bg: "#f6ece3",
  card: "#fbf6f1",
  border: "#dfccb9",
  rule: "#272727",
  ink: "#272727",
  muted: "#5d5d5d",
  subtle: "#7a736b",
  primary: "#932f2f",
  positive: "#2a5236",
};

const METRIC_TITLES: Record<"en" | "fr", Record<CompareMetricKey, string>> = {
  en: {
    perCapitaSpendingCad: "Spending per person",
    spendingBillions: "Total spending",
    surplusDeficitBillions: "Budget balance",
    debtInterestShareOfRevenuePct: "Debt interest, % of revenue",
    propertyTaxPerCapitaCad: "Property tax per person",
  },
  fr: {
    perCapitaSpendingCad: "Dépenses par personne",
    spendingBillions: "Dépenses totales",
    surplusDeficitBillions: "Solde budgétaire",
    debtInterestShareOfRevenuePct: "Intérêts sur la dette, % des revenus",
    propertyTaxPerCapitaCad: "Impôt foncier par personne",
  },
};

function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1
    ? sorted[mid]
    : (sorted[mid - 1] + sorted[mid]) / 2;
}

function formatMetric(
  key: CompareMetricKey,
  value: number | null,
  lang: "en" | "fr",
): string {
  if (value === null || !Number.isFinite(value)) return "—";
  if (key === "perCapitaSpendingCad" || key === "propertyTaxPerCapitaCad") {
    return formatPerPerson(value, lang);
  }
  if (key === "spendingBillions") return formatBudgetAmount(value, lang);
  if (key === "surplusDeficitBillions") {
    return formatBudgetAmount(value, lang, { signed: true });
  }
  return formatShare(value, lang);
}

function formatDeltaPct(
  a: number | null,
  b: number | null,
  lang: "en" | "fr",
): string {
  if (a === null || b === null || a === 0) return "—";
  return formatShare(((b - a) / Math.abs(a)) * 100, lang, { signed: true });
}

function pickDefaultPair(
  scope: CompareScope,
  list: NormalizedJurisdiction[],
): [NormalizedJurisdiction, NormalizedJurisdiction] {
  if (scope === "municipal") {
    const toronto = list.find((j) => j.slug === "toronto");
    const montreal = list.find((j) => j.slug === "montreal");
    if (toronto && montreal) return [toronto, montreal];
  }
  return [list[0], list[1] ?? list[0]];
}

function renderHeadToHead(
  a: NormalizedJurisdiction,
  b: NormalizedJurisdiction,
  scope: CompareScope,
  lang: "en" | "fr",
  logoDark: string,
) {
  const isFr = lang === "fr";
  const nameA = translateDataLabel(a.name, lang);
  const nameB = translateDataLabel(b.name, lang);
  const LOGO_W = 122;
  const LOGO_H = Math.round((LOGO_W * 133) / 433);
  const titleText = `${nameA} ${isFr ? "c." : "vs"} ${nameB}`;
  const titleFontSize =
    titleText.length > 42 ? 32 : titleText.length > 32 ? 38 : 44;
  const longestColName = Math.max(nameA.length, nameB.length);
  const colHeaderFontSize = longestColName > 20 ? 18 : 22;

  const rows: Array<{
    label: string;
    valA: string;
    valB: string;
    diff: string;
  }> = [
    {
      label: isFr ? "Dépenses par personne" : "Spending per person",
      valA:
        a.perCapitaSpendingCad !== null
          ? formatPerPerson(a.perCapitaSpendingCad, lang)
          : "—",
      valB:
        b.perCapitaSpendingCad !== null
          ? formatPerPerson(b.perCapitaSpendingCad, lang)
          : "—",
      diff: formatDeltaPct(
        a.perCapitaSpendingCad,
        b.perCapitaSpendingCad,
        lang,
      ),
    },
    {
      label: isFr ? "Dépenses totales" : "Total spending",
      valA: formatBudgetAmount(a.spendingBillions, lang),
      valB: formatBudgetAmount(b.spendingBillions, lang),
      diff: formatDeltaPct(a.spendingBillions, b.spendingBillions, lang),
    },
    {
      label: isFr ? "Revenus" : "Revenue",
      valA: formatBudgetAmount(a.revenueBillions, lang),
      valB: formatBudgetAmount(b.revenueBillions, lang),
      diff: formatDeltaPct(a.revenueBillions, b.revenueBillions, lang),
    },
    {
      label: isFr ? "Solde" : "Balance",
      valA: formatBudgetAmount(a.surplusDeficitBillions, lang, {
        signed: true,
      }),
      valB: formatBudgetAmount(b.surplusDeficitBillions, lang, {
        signed: true,
      }),
      diff: formatBudgetAmount(
        b.surplusDeficitBillions - a.surplusDeficitBillions,
        lang,
        { signed: true },
      ),
    },
    scope !== "municipal"
      ? {
          label: isFr
            ? "Intérêts sur la dette (% rev.)"
            : "Debt interest (% rev.)",
          valA:
            a.debtInterestShareOfRevenuePct !== null
              ? formatShare(a.debtInterestShareOfRevenuePct, lang)
              : "—",
          valB:
            b.debtInterestShareOfRevenuePct !== null
              ? formatShare(b.debtInterestShareOfRevenuePct, lang)
              : "—",
          diff:
            a.debtInterestShareOfRevenuePct !== null &&
            b.debtInterestShareOfRevenuePct !== null
              ? (() => {
                  const delta =
                    b.debtInterestShareOfRevenuePct -
                    a.debtInterestShareOfRevenuePct;
                  const formatted = Math.abs(delta).toFixed(1);
                  const localized = isFr
                    ? formatted.replace(".", ",")
                    : formatted;
                  const sign = delta > 0 ? "+" : delta < 0 ? "-" : "";
                  return `${sign}${localized} ${isFr ? "pt" : "pts"}`;
                })()
              : "—",
        }
      : {
          label: isFr
            ? "Impôt foncier par personne"
            : "Property tax per person",
          valA:
            a.propertyTaxPerCapitaCad !== null
              ? formatPerPerson(a.propertyTaxPerCapitaCad, lang)
              : "—",
          valB:
            b.propertyTaxPerCapitaCad !== null
              ? formatPerPerson(b.propertyTaxPerCapitaCad, lang)
              : "—",
          diff: formatDeltaPct(
            a.propertyTaxPerCapitaCad,
            b.propertyTaxPerCapitaCad,
            lang,
          ),
        },
  ];

  return (
    <div
      style={{
        width: WIDTH,
        height: HEIGHT,
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        gap: 18,
        background: COLORS.bg,
        color: COLORS.ink,
        padding: "32px 54px 26px",
        fontFamily: "Serif",
      }}
    >
      {/* Header */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-end",
          gap: 24,
          borderBottom: `2px solid ${COLORS.rule}`,
          paddingBottom: 14,
        }}
      >
        <div
          style={{
            display: "flex",
            flex: 1,
            minWidth: 0,
            fontFamily: "Display",
            fontSize: titleFontSize,
            lineHeight: 1.08,
            letterSpacing: -1,
          }}
        >
          {titleText}
        </div>
        <div
          style={{
            display: "flex",
            flexShrink: 0,
            whiteSpace: "nowrap",
            fontFamily: "Mono",
            fontSize: 17,
            color: COLORS.muted,
          }}
        >
          {a.financialYear === b.financialYear
            ? a.financialYear
            : `${a.financialYear} / ${b.financialYear}`}
        </div>
      </div>

      {/* Table */}
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          background: COLORS.card,
          border: `1.5px solid ${COLORS.border}`,
          padding: "12px 28px",
        }}
      >
        {/* Column headers */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            borderBottom: `1.5px solid ${COLORS.border}`,
            paddingBottom: 10,
            marginBottom: 2,
          }}
        >
          <div
            style={{
              display: "flex",
              width: 330,
              fontSize: 18,
              color: COLORS.muted,
            }}
          >
            {isFr ? "Indicateur" : "Metric"}
          </div>
          <div
            style={{
              display: "flex",
              width: 260,
              justifyContent: "flex-end",
              textAlign: "right",
              fontFamily: "Display",
              fontSize: colHeaderFontSize,
              lineHeight: 1.15,
            }}
          >
            {nameA}
          </div>
          <div
            style={{
              display: "flex",
              width: 260,
              justifyContent: "flex-end",
              textAlign: "right",
              fontFamily: "Display",
              fontSize: colHeaderFontSize,
              lineHeight: 1.15,
            }}
          >
            {nameB}
          </div>
          <div
            style={{
              display: "flex",
              flex: 1,
              justifyContent: "flex-end",
              textAlign: "right",
              fontSize: 18,
              color: COLORS.muted,
            }}
          >
            {isFr ? "Écart" : "Diff"}
          </div>
        </div>

        {rows.map((row, idx) => (
          <div
            key={row.label}
            style={{
              display: "flex",
              alignItems: "center",
              padding: "14px 0",
              borderBottom:
                idx === rows.length - 1 ? "none" : `1px solid ${COLORS.border}`,
            }}
          >
            <div style={{ display: "flex", width: 330, fontSize: 21 }}>
              {row.label}
            </div>
            <div
              style={{
                display: "flex",
                width: 260,
                justifyContent: "flex-end",
                fontFamily: "Mono",
                fontSize: 23,
                whiteSpace: "nowrap",
              }}
            >
              {row.valA}
            </div>
            <div
              style={{
                display: "flex",
                width: 260,
                justifyContent: "flex-end",
                fontFamily: "Mono",
                fontSize: 23,
                whiteSpace: "nowrap",
              }}
            >
              {row.valB}
            </div>
            <div
              style={{
                display: "flex",
                flex: 1,
                justifyContent: "flex-end",
                fontFamily: "Mono",
                fontSize: 21,
                whiteSpace: "nowrap",
                color: COLORS.primary,
              }}
            >
              {row.diff}
            </div>
          </div>
        ))}
      </div>

      {/* Footer */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <div style={{ display: "flex", fontSize: 17, color: COLORS.muted }}>
          {scope === "municipal"
            ? isFr
              ? "États financiers vérifiés, comparés par personne"
              : "Audited financial statements, normalized per person"
            : isFr
              ? "Comptes publics officiels, comparés par personne"
              : "Audited Public Accounts, normalized per person"}
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={logoDark} width={LOGO_W} height={LOGO_H} alt="" />
      </div>
    </div>
  );
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ lang: string }> },
) {
  const lang = normalizeLang((await params).lang);
  const { searchParams } = new URL(request.url);
  const state = parseCompareUrlState(searchParams);
  const wantsDownload = searchParams.get("download") === "1";

  const latest = loadAllJurisdictions({ latestOnly: true });
  const list = filterByCompareScope(latest, state.scope);

  const { fonts, logoDark } = loadOgAssets();
  const isFr = lang === "fr";

  const matchA = state.a ? list.find((j) => j.id === state.a) : undefined;
  const matchB = state.b ? list.find((j) => j.id === state.b) : undefined;
  const useHeadToHead =
    (state.view === "head2head" ||
      (Boolean(matchA) && Boolean(matchB) && state.view !== "rank")) &&
    list.length >= 2;

  if (useHeadToHead) {
    const [defaultA, defaultB] = pickDefaultPair(state.scope, list);
    const first = matchA ?? defaultA;
    const second =
      matchB ??
      (defaultB.id !== first.id
        ? defaultB
        : list.find((j) => j.id !== first.id)) ??
      list[1];
    const filename = wantsDownload
      ? `canada-spends-${first.slug}-vs-${second.slug}.png`
      : null;
    return new ImageResponse(
      renderHeadToHead(first, second, state.scope, lang, logoDark),
      {
        width: WIDTH,
        height: HEIGHT,
        fonts,
        headers: buildOgHeaders(filename),
      },
    );
  }

  const locale = isFr ? "fr-CA" : "en-CA";
  const items = list
    .map((j) => {
      const v = j[state.metric];
      return {
        j,
        value: typeof v === "number" && Number.isFinite(v) ? v : null,
      };
    })
    .sort((a, b) => {
      if (a.value === null && b.value === null) {
        return translateDataLabel(a.j.name, lang).localeCompare(
          translateDataLabel(b.j.name, lang),
          locale,
        );
      }
      if (a.value === null) return 1;
      if (b.value === null) return -1;
      return b.value - a.value;
    });

  const numericValues = items
    .map((i) => i.value)
    .filter((v): v is number => v !== null);
  const maxAbs = Math.max(...numericValues.map((v) => Math.abs(v)), 1e-9);
  const peerMedian = median(numericValues);
  const isDiverging = state.metric === "surplusDeficitBillions";
  const medianPosPct =
    !isDiverging && peerMedian !== null && peerMedian > 0
      ? Math.min(100, (peerMedian / maxAbs) * 100)
      : null;

  const scopeTitle =
    state.scope === "provincial"
      ? "Provinces"
      : state.scope === "territorial"
        ? isFr
          ? "Territoires"
          : "Territories"
        : isFr
          ? "Villes"
          : "Cities";
  const heading = `${METRIC_TITLES[lang][state.metric]} (${scopeTitle})`;
  const LOGO_W = 110;
  const LOGO_H = Math.round((LOGO_W * 133) / 433);
  const LABEL_W = 355;
  const BAR_AREA_W = 565;
  const HALF_BAR_W = Math.floor(BAR_AREA_W / 2);
  const VALUE_W = 140;
  const isDense = items.length > 10;
  const isMedium = items.length > 5 && items.length <= 10;
  const rowGap = isDense ? 8 : isMedium ? 12 : 24;
  const barHeight = isDense ? 12 : isMedium ? 16 : 18;
  const rowHeight = isDense ? 22 : isMedium ? 28 : 34;
  const nameFontSize = isDense ? 17 : isMedium ? 19 : 22;
  const yearFontSize = isDense ? 13 : isMedium ? 14 : 15;
  const valueFontSize = isDense ? 17 : isMedium ? 19 : 21;
  const medianOverhang = -Math.ceil(rowGap / 2);

  const filename = wantsDownload
    ? `canada-spends-compare-${state.scope}-${state.metric}.png`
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
          background: COLORS.bg,
          color: COLORS.ink,
          padding: "26px 48px 20px",
          fontFamily: "Serif",
        }}
      >
        {/* Header */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-end",
            borderBottom: `2px solid ${COLORS.rule}`,
            paddingBottom: 12,
          }}
        >
          <div
            style={{
              display: "flex",
              fontFamily: "Display",
              fontSize: 34,
              lineHeight: 1.05,
              letterSpacing: -0.9,
            }}
          >
            {heading}
          </div>
          <div
            style={{
              display: "flex",
              gap: 24,
              fontFamily: "Mono",
              fontSize: 17,
              color: COLORS.muted,
            }}
          >
            {peerMedian !== null && (
              <span>
                {isFr ? "Médiane" : "Median"}{" "}
                {formatMetric(state.metric, peerMedian, lang)}
              </span>
            )}
          </div>
        </div>

        {/* Bars */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            justifyContent: "center",
            gap: rowGap,
            flex: 1,
            paddingTop: 12,
            paddingBottom: 12,
          }}
        >
          {items.map(({ j, value }) => {
            const widthPx =
              value !== null && value !== 0
                ? Math.max(
                    isDiverging ? 4 : 10,
                    Math.round(
                      (Math.abs(value) / maxAbs) *
                        (isDiverging ? HALF_BAR_W : BAR_AREA_W),
                    ),
                  )
                : 0;
            const barColor =
              isDiverging && value !== null && value > 0
                ? COLORS.positive
                : COLORS.primary;
            const barTop = Math.round((rowHeight - barHeight) / 2);
            return (
              <div
                key={j.id}
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  height: rowHeight,
                }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "baseline",
                    gap: 10,
                    width: LABEL_W,
                  }}
                >
                  <span
                    style={{
                      fontFamily: "Display",
                      fontSize: nameFontSize,
                      whiteSpace: "nowrap",
                    }}
                  >
                    {translateDataLabel(j.name, lang)}
                  </span>
                  <span
                    style={{
                      fontFamily: "Mono",
                      fontSize: yearFontSize,
                      color: COLORS.subtle,
                      whiteSpace: "nowrap",
                    }}
                  >
                    {j.financialYear}
                  </span>
                </div>

                <div
                  style={{
                    display: "flex",
                    position: "relative",
                    width: BAR_AREA_W,
                    height: rowHeight,
                    alignItems: "center",
                  }}
                >
                  {isDiverging && (
                    <div
                      style={{
                        position: "absolute",
                        left: HALF_BAR_W,
                        top: medianOverhang,
                        bottom: medianOverhang,
                        width: 1,
                        background: COLORS.subtle,
                      }}
                    />
                  )}
                  {value !== null ? (
                    widthPx > 0 &&
                    (isDiverging ? (
                      <div
                        style={{
                          position: "absolute",
                          left: value < 0 ? HALF_BAR_W - widthPx : HALF_BAR_W,
                          top: barTop,
                          width: widthPx,
                          height: barHeight,
                          background: barColor,
                        }}
                      />
                    ) : (
                      <div
                        style={{
                          display: "flex",
                          width: widthPx,
                          height: barHeight,
                          background: barColor,
                        }}
                      />
                    ))
                  ) : (
                    <div
                      style={{
                        display: "flex",
                        fontSize: 15,
                        color: COLORS.subtle,
                      }}
                    >
                      {isFr ? "Non déclaré" : "Not reported"}
                    </div>
                  )}
                  {medianPosPct !== null && (
                    <div
                      style={{
                        position: "absolute",
                        left: Math.round((medianPosPct / 100) * BAR_AREA_W),
                        top: medianOverhang,
                        bottom: medianOverhang,
                        width: 2,
                        borderLeft: `2px dashed ${COLORS.ink}`,
                      }}
                    />
                  )}
                </div>

                <div
                  style={{
                    display: "flex",
                    width: VALUE_W,
                    justifyContent: "flex-end",
                    fontFamily: "Mono",
                    fontSize: valueFontSize,
                    whiteSpace: "nowrap",
                    color:
                      isDiverging && value !== null
                        ? value < 0
                          ? COLORS.primary
                          : COLORS.positive
                        : COLORS.ink,
                  }}
                >
                  {formatMetric(state.metric, value, lang)}
                </div>
              </div>
            );
          })}
        </div>

        {/* Footer */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            borderTop: `1px solid ${COLORS.border}`,
            paddingTop: 10,
          }}
        >
          <div style={{ display: "flex", fontSize: 17, color: COLORS.muted }}>
            {state.scope === "municipal"
              ? isFr
                ? `${items.length} budgets normalisés, issus des états financiers vérifiés`
                : `${items.length} normalized budgets from audited financial statements`
              : isFr
                ? `${items.length} budgets normalisés, issus des comptes publics officiels`
                : `${items.length} normalized budgets from official Public Accounts`}
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={logoDark} width={LOGO_W} height={LOGO_H} alt="" />
        </div>
      </div>
    ),
    {
      width: WIDTH,
      height: HEIGHT,
      fonts,
      headers: buildOgHeaders(filename),
    },
  );
}
