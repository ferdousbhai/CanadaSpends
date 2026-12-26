import { ImageResponse } from "next/og";
import { resolveJurisdictionById } from "@/app/api/v1/_shared";
import { loadAllJurisdictions } from "@/lib/budgets/loader";
import { translateDataLabel } from "@/lib/dataLabels";
import { formatBudgetAmount, formatPerPerson, formatShare } from "@/lib/format";
import { toBudgetViews, type Flow } from "@/lib/home/budgetView";
import { layoutRiver, type Band } from "@/lib/home/river";
import { buildOgHeaders, loadOgAssets } from "@/lib/og/assets";
import { normalizeLang } from "@/lib/share";

const WIDTH = 1200;
const HEIGHT = 630;

const COLORS = {
  plate: "#141311",
  rule: "#2d2a26",
  ink: "#ffffff",
  linen: "#f6ece3",
  muted: "#b5aca0",
  subtle: "#8d8479",
  revenueFill: "rgba(116, 169, 199, 0.34)",
  revenueStroke: "#84b7d4",
  deficitFill: "rgba(182, 66, 66, 0.48)",
  deficitStroke: "#d15a5a",
  spendingFill: "rgba(234, 210, 190, 0.25)",
  spendingStroke: "#d9c4b0",
  surplusFill: "rgba(86, 152, 104, 0.44)",
  surplusStroke: "#6bb57f",
};

const MAX_CARD_FLOWS = 6;

const FR_SHORT_FLOW_LABELS: Record<string, string> = {
  "Individual Income Taxes": "Impôt des particuliers",
  "Personal Income Tax": "Impôt des particuliers",
  "Corporate Income Taxes": "Impôt des sociétés",
  "Corporate Income Tax": "Impôt des sociétés",
  "Non-resident Income Taxes": "Impôt des non-résidents",
  "Goods and Services Tax (GST)": "TPS (produits et serv.)",
  "Other Taxes, Excise & Customs Duties": "Accise, douanes et autres",
  "Employment and Workforce Development": "Emploi et main-d'œuvre",
  "Crown-Indigenous Relations and Northern Affairs": "Couronne-Autochtones",
  "Impôts sur le revenu des particuliers": "Impôt des particuliers",
  "Impôt sur le revenu des particuliers": "Impôt des particuliers",
  "Impôts sur le revenu des sociétés": "Impôt des sociétés",
  "Impôt sur le revenu des sociétés": "Impôt des sociétés",
  "Impôts sur le revenu des non-résidents": "Impôt des non-résidents",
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
    )
    .replace(/\bVolume I\b/g, "Volume I");
}

function truncate(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

function collapseFlowsForCard(flows: Flow[], total: number): Flow[] {
  const special = flows.filter(
    (f) => f.kind === "deficit" || f.kind === "surplus",
  );
  const regular = flows.filter(
    (f) => f.kind !== "deficit" && f.kind !== "surplus",
  );
  const maxRegular = Math.max(1, MAX_CARD_FLOWS - special.length);
  if (regular.length <= maxRegular) return flows;

  const kept = regular.slice(0, maxRegular - 1);
  const tail = regular.slice(maxRegular - 1);
  const tailAmount = tail.reduce((s, f) => s + f.amountBillions, 0);
  const foldedCount = tail.reduce((s, f) => s + (f.foldedCount ?? 1), 0);
  const kind = kept[0]?.kind ?? "spending";

  return [
    ...kept,
    {
      id: `${kind}-tail`,
      kind,
      name: "",
      foldedCount,
      amountBillions: Number(tailAmount.toFixed(6)),
      sharePct: total > 0 ? (tailAmount / total) * 100 : 0,
      perPersonCad: null,
      href: kept[0]?.href ?? "/",
    },
    ...special,
  ];
}

function flowLabel(flow: Flow, lang: "en" | "fr"): string {
  if (flow.kind === "deficit") return lang === "fr" ? "Déficit" : "Deficit";
  if (flow.kind === "surplus") return lang === "fr" ? "Surplus" : "Surplus";
  if (flow.foldedCount) {
    return lang === "fr"
      ? `${flow.foldedCount} autres, net`
      : `${flow.foldedCount} others, net`;
  }
  if (lang === "fr" && FR_SHORT_FLOW_LABELS[flow.name]) {
    return FR_SHORT_FLOW_LABELS[flow.name];
  }
  const translated = translateDataLabel(flow.name, lang);
  if (lang === "fr" && FR_SHORT_FLOW_LABELS[translated]) {
    return FR_SHORT_FLOW_LABELS[translated];
  }
  return translated;
}

function flowColors(kind: Flow["kind"]): { fill: string; stroke: string } {
  switch (kind) {
    case "revenue":
      return { fill: COLORS.revenueFill, stroke: COLORS.revenueStroke };
    case "deficit":
      return { fill: COLORS.deficitFill, stroke: COLORS.deficitStroke };
    case "surplus":
      return { fill: COLORS.surplusFill, stroke: COLORS.surplusStroke };
    default:
      return { fill: COLORS.spendingFill, stroke: COLORS.spendingStroke };
  }
}

function buildBankPath(
  band: Band,
  side: "in" | "out",
  halfWidth: number,
): string {
  const n = (v: number) => Number(v.toFixed(1));
  const half = Math.max(band.thickness, 2) / 2;
  const x0 = halfWidth;
  const x1 = side === "in" ? 0 : halfWidth * 2;
  const c1 = side === "in" ? halfWidth * 0.48 : halfWidth * 1.52;
  const c2 = side === "in" ? halfWidth * 0.58 : halfWidth * 1.42;

  const topIn = band.innerY - half;
  const botIn = band.innerY + half;
  const topOut = band.outerY - half;
  const botOut = band.outerY + half;

  return [
    `M${n(x0)} ${n(topIn)}`,
    `C${n(c1)} ${n(topIn)} ${n(c2)} ${n(topOut)} ${n(x1)} ${n(topOut)}`,
    `L${n(x1)} ${n(botOut)}`,
    `C${n(c2)} ${n(botOut)} ${n(c1)} ${n(botIn)} ${n(x0)} ${n(botIn)}`,
    "Z",
  ].join(" ");
}

function buildCenterStroke(
  band: Band,
  side: "in" | "out",
  halfWidth: number,
): string {
  const n = (v: number) => Number(v.toFixed(1));
  const x0 = halfWidth;
  const x1 = side === "in" ? 0 : halfWidth * 2;
  const c1 = side === "in" ? halfWidth * 0.48 : halfWidth * 1.52;
  const c2 = side === "in" ? halfWidth * 0.58 : halfWidth * 1.42;
  return `M${n(x0)} ${n(band.innerY)} C${n(c1)} ${n(band.innerY)} ${n(c2)} ${n(band.outerY)} ${n(x1)} ${n(band.outerY)}`;
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ lang: string }> },
) {
  const lang = normalizeLang((await params).lang);
  const { searchParams } = new URL(request.url);
  const requestedId = searchParams.get("id")?.trim();
  const wantsDownload = searchParams.get("download") === "1";

  const jurisdiction =
    (requestedId ? resolveJurisdictionById(requestedId) : null) ??
    loadAllJurisdictions({ level: "federal", latestOnly: true })[0] ??
    loadAllJurisdictions({ latestOnly: true })[0];

  if (!jurisdiction) {
    return new Response("Budget not found", { status: 404 });
  }

  const [view] = toBudgetViews([jurisdiction]);
  const totalSide = Math.max(view.revenueBillions, view.spendingBillions);
  const inflows = collapseFlowsForCard(view.inflows, totalSide);
  const outflows = collapseFlowsForCard(view.outflows, totalSide);

  const RIVER_W = 460;
  const HALF_W = RIVER_W / 2;
  const STACK = 192;
  const MIN_SLOT = 34;
  const TARGET_H = 304;

  const rawInflow = layoutRiver(
    inflows.map((f) => f.amountBillions),
    { total: totalSide, stack: STACK, minSlot: MIN_SLOT, height: TARGET_H },
  );
  const rawOutflow = layoutRiver(
    outflows.map((f) => f.amountBillions),
    { total: totalSide, stack: STACK, minSlot: MIN_SLOT, height: TARGET_H },
  );
  const RIVER_H = Math.ceil(Math.max(rawInflow.height, rawOutflow.height));
  const inflowLayout = layoutRiver(
    inflows.map((f) => f.amountBillions),
    { total: totalSide, stack: STACK, minSlot: MIN_SLOT, height: RIVER_H },
  );
  const outflowLayout = layoutRiver(
    outflows.map((f) => f.amountBillions),
    { total: totalSide, stack: STACK, minSlot: MIN_SLOT, height: RIVER_H },
  );

  const displayName = translateDataLabel(view.name, lang);
  const spendingStr = formatBudgetAmount(view.spendingBillions, lang);
  const revenueStr = formatBudgetAmount(view.revenueBillions, lang);
  const balanceStr = formatBudgetAmount(view.balanceBillions, lang, {
    signed: true,
  });
  const perPersonStr =
    view.perPersonCad !== null
      ? formatPerPerson(view.perPersonCad, lang)
      : null;

  const labels =
    lang === "fr"
      ? {
          revenue: "Revenus",
          balance: "Solde",
          perPerson: "Par personne",
          spendingLabel: `${displayName}, ${view.financialYear}`,
          sourceFallback:
            jurisdiction.level === "municipal"
              ? "États financiers vérifiés"
              : "Comptes publics officiels",
        }
      : {
          revenue: "Revenue",
          balance: "Balance",
          perPerson: "Per person",
          spendingLabel: `${displayName}, FY ${view.financialYear}`,
          sourceFallback:
            jurisdiction.level === "municipal"
              ? "Audited financial statements"
              : "Official Public Accounts",
        };

  const rawSource = view.source?.label
    ? localizeSourceLabel(view.source.label, lang)
    : labels.sourceFallback;
  const sourceText = truncate(
    rawSource,
    view.debtInterestPct !== null ? 60 : 78,
  );
  const { fonts, logoLight } = loadOgAssets();
  const LOGO_W = 118;
  const LOGO_H = Math.round((LOGO_W * 133) / 433);

  const downloadFilename = wantsDownload
    ? `canada-spends-${jurisdiction.slug}-${jurisdiction.year}.png`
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
          padding: "36px 48px 28px",
          fontFamily: "Serif",
        }}
      >
        {/* Header row */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-end",
            borderBottom: `1px solid ${COLORS.rule}`,
            paddingBottom: 20,
          }}
        >
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div
              style={{
                display: "flex",
                fontFamily: "Display",
                fontSize: 74,
                lineHeight: 0.96,
                letterSpacing: -2.2,
                color: COLORS.ink,
              }}
            >
              {spendingStr}
            </div>
            <div
              style={{
                display: "flex",
                marginTop: 10,
                fontSize: 25,
                color: COLORS.linen,
              }}
            >
              {truncate(labels.spendingLabel, 48)}
            </div>
          </div>

          <div style={{ display: "flex", gap: 36, paddingBottom: 4 }}>
            <div style={{ display: "flex", flexDirection: "column" }}>
              <div
                style={{
                  display: "flex",
                  fontSize: 16,
                  color: COLORS.muted,
                }}
              >
                {labels.revenue}
              </div>
              <div
                style={{
                  display: "flex",
                  marginTop: 4,
                  fontFamily: "Mono",
                  fontSize: 26,
                  color: COLORS.ink,
                }}
              >
                {revenueStr}
              </div>
            </div>

            <div style={{ display: "flex", flexDirection: "column" }}>
              <div
                style={{
                  display: "flex",
                  fontSize: 16,
                  color: COLORS.muted,
                }}
              >
                {labels.balance}
              </div>
              <div
                style={{
                  display: "flex",
                  marginTop: 4,
                  fontFamily: "Mono",
                  fontSize: 26,
                  color:
                    view.balanceBillions < 0
                      ? COLORS.deficitStroke
                      : COLORS.surplusStroke,
                }}
              >
                {balanceStr}
              </div>
            </div>

            {perPersonStr && (
              <div style={{ display: "flex", flexDirection: "column" }}>
                <div
                  style={{
                    display: "flex",
                    fontSize: 16,
                    color: COLORS.muted,
                  }}
                >
                  {labels.perPerson}
                </div>
                <div
                  style={{
                    display: "flex",
                    marginTop: 4,
                    fontFamily: "Mono",
                    fontSize: 26,
                    color: COLORS.ink,
                  }}
                >
                  {perPersonStr}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* River plate */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            height: RIVER_H,
            width: "100%",
          }}
        >
          {/* Left labels (inflows) */}
          <div
            style={{
              display: "flex",
              position: "relative",
              width: 312,
              height: RIVER_H,
            }}
          >
            {inflows.map((flow, i) => {
              const band = inflowLayout.bands[i];
              return (
                <div
                  key={flow.id}
                  style={{
                    position: "absolute",
                    top: band.slotTop,
                    height: band.slotHeight,
                    left: 0,
                    right: 0,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "flex-end",
                    gap: 10,
                    paddingRight: 10,
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      fontSize: 16,
                      color:
                        flow.kind === "deficit"
                          ? COLORS.deficitStroke
                          : COLORS.linen,
                      textAlign: "right",
                    }}
                  >
                    {truncate(flowLabel(flow, lang), 24)}
                  </div>
                  <div
                    style={{
                      display: "flex",
                      fontFamily: "Mono",
                      fontSize: 16,
                      color: COLORS.ink,
                      flexShrink: 0,
                    }}
                  >
                    {formatBudgetAmount(flow.amountBillions, lang)}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Center SVG river */}
          <svg
            width={RIVER_W}
            height={RIVER_H}
            viewBox={`0 0 ${RIVER_W} ${RIVER_H}`}
          >
            {inflows.map((flow, i) => {
              const band = inflowLayout.bands[i];
              const { fill, stroke } = flowColors(flow.kind);
              return (
                <g key={flow.id}>
                  <path d={buildBankPath(band, "in", HALF_W)} fill={fill} />
                  <path
                    d={buildCenterStroke(band, "in", HALF_W)}
                    fill="none"
                    stroke={stroke}
                    strokeWidth={1.6}
                  />
                </g>
              );
            })}
            {outflows.map((flow, i) => {
              const band = outflowLayout.bands[i];
              const { fill, stroke } = flowColors(flow.kind);
              return (
                <g key={flow.id}>
                  <path d={buildBankPath(band, "out", HALF_W)} fill={fill} />
                  <path
                    d={buildCenterStroke(band, "out", HALF_W)}
                    fill="none"
                    stroke={stroke}
                    strokeWidth={1.6}
                  />
                </g>
              );
            })}
            <line
              x1={HALF_W}
              x2={HALF_W}
              y1={inflowLayout.stackTop}
              y2={inflowLayout.stackTop + STACK}
              stroke="#fbf6f1"
              strokeWidth={2}
              strokeOpacity={0.75}
            />
          </svg>

          {/* Right labels (outflows) */}
          <div
            style={{
              display: "flex",
              position: "relative",
              width: 332,
              height: RIVER_H,
            }}
          >
            {outflows.map((flow, i) => {
              const band = outflowLayout.bands[i];
              return (
                <div
                  key={flow.id}
                  style={{
                    position: "absolute",
                    top: band.slotTop,
                    height: band.slotHeight,
                    left: 0,
                    right: 0,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "flex-start",
                    gap: 10,
                    paddingLeft: 10,
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      fontFamily: "Mono",
                      fontSize: 16,
                      color: COLORS.ink,
                      flexShrink: 0,
                    }}
                  >
                    {formatBudgetAmount(flow.amountBillions, lang)}
                  </div>
                  <div
                    style={{
                      display: "flex",
                      fontSize: 16,
                      color:
                        flow.kind === "surplus"
                          ? COLORS.surplusStroke
                          : COLORS.linen,
                    }}
                  >
                    {truncate(flowLabel(flow, lang), 25)}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Footer */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            borderTop: `1px solid ${COLORS.rule}`,
            paddingTop: 14,
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 16,
              fontSize: 16,
              color: COLORS.muted,
            }}
          >
            <span>{sourceText}</span>
            {view.debtInterestPct !== null && (
              <span style={{ fontFamily: "Mono", color: COLORS.subtle }}>
                {lang === "fr"
                  ? `Intérêts (% des rev.) : ${formatShare(view.debtInterestPct, lang)}`
                  : `Debt interest (% of rev.): ${formatShare(view.debtInterestPct, lang)}`}
              </span>
            )}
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
