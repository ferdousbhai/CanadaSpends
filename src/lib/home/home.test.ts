import { describe, expect, it } from "vitest";
import { detectMacroAnomalies } from "@/lib/anomalies/engine";
import { loadAllJurisdictions } from "@/lib/budgets/loader";
import {
  FR_DATA_LABELS,
  translateDataLabel,
  translateDataLabelShort,
} from "@/lib/dataLabelsFr";
import {
  formatCount,
  formatBudgetAmount,
  formatPerPerson,
  formatShare,
} from "@/lib/format";
import { foldCategories, toBudgetViews } from "./budgetView";
import {
  LOWER_TIER_CITIES,
  PASS_THROUGH_TAX_CITIES,
  selectHomeFindings,
} from "./findings";
import { layoutRiver, linesPath, ribbonPath } from "./river";

const jurisdictions = loadAllJurisdictions({ latestOnly: true });
const views = toBudgetViews(jurisdictions);
const sum = (values: number[]) => values.reduce((s, v) => s + v, 0);

describe("budget views", () => {
  it("covers every latest budget, grouped federal, provincial, territorial, municipal", () => {
    expect(views).toHaveLength(jurisdictions.length);
    expect(views[0].peerGroup).toBe("federal");
    expect(views.filter((v) => v.peerGroup === "provincial")).toHaveLength(10);
    expect(views.filter((v) => v.peerGroup === "territorial")).toHaveLength(3);
    expect(
      views.filter((v) => v.peerGroup === "municipal").length,
    ).toBeGreaterThanOrEqual(14);
    expect(views[1].peerGroup).toBe("provincial");
    expect(views.at(-1)?.peerGroup).toBe("municipal");
    expect(views.map((v) => v.peerGroup)).toEqual(
      views
        .map((v) => v.peerGroup)
        .sort((a, b) => {
          const order = {
            federal: 0,
            provincial: 1,
            territorial: 2,
            municipal: 3,
          };
          return order[a] - order[b];
        }),
    );
  });

  it.each(views.map((v) => [v.id, v] as const))(
    "%s balances on both sides",
    (_, view) => {
      const total = Math.max(view.revenueBillions, view.spendingBillions);
      for (const side of [view.inflows, view.outflows]) {
        expect(sum(side.map((f) => f.amountBillions))).toBeCloseTo(total, 3);
        expect(side.every((f) => f.amountBillions > 0)).toBe(true);
        expect(side.length).toBeLessThanOrEqual(10);
      }
      expect(view.inflows.some((f) => f.kind === "deficit")).toBe(
        view.balanceBillions < 0,
      );
      expect(view.outflows.some((f) => f.kind === "surplus")).toBe(
        view.balanceBillions > 0,
      );
    },
  );

  it("removes source prefixes and em dashes from labels", () => {
    for (const view of views) {
      expect(view.source?.label ?? "").not.toContain("—");
      for (const flow of [...view.inflows, ...view.outflows]) {
        expect(flow.name).not.toMatch(/→|^Ministry of/);
      }
    }
  });

  it("folds negative consolidation lines into a net remainder", () => {
    const line = (name: string, amountBillions: number) => ({
      name,
      slug: name,
      amountBillions,
      shareOfTotalPct: 0,
    });
    const folded = foldCategories(
      [
        ...Array.from({ length: 10 }, (_, i) => line(`d${i}`, 20 - i)),
        line("offset", -5),
      ],
      150,
    );
    expect(folded).toHaveLength(9);
    expect(folded.at(-1)).toMatchObject({ foldedCount: 3 });
    expect(sum(folded.map((f) => f.amountBillions))).toBeCloseTo(150);
  });

  it("links top FY 2025-26 federal outflows directly to their department pages", () => {
    const federal = views.find((v) => v.level === "federal")!;
    const byName = new Map(federal.outflows.map((f) => [f.name, f.href]));

    expect(byName.get("Finance and National Revenue")).toBe(
      "/federal/spending/department-of-finance",
    );
    expect(byName.get("Employment and Workforce Development")).toBe(
      "/federal/spending/employment-and-social-development-canada",
    );
    expect(byName.get("National Defence")).toBe(
      "/federal/spending/national-defence",
    );
    expect(byName.get("Indigenous Services")).toBe(
      "/federal/spending/indigenous-services-and-northern-affairs",
    );
    expect(byName.get("Health")).toBe("/federal/spending/health-canada");
    expect(byName.get("Housing, Infrastructure and Communities")).toBe(
      "/federal/spending/housing-infrastructure-communities",
    );
    expect(byName.get("Public Safety")).toBe(
      "/federal/spending/public-safety-canada",
    );

    // Legacy FY 2023-24 department names continue to link to department pages
    const allFederal = toBudgetViews(
      loadAllJurisdictions({ level: "federal" }),
    );
    const federal2024 = allFederal.find((v) => v.year === "2024")!;
    const legacyByName = new Map(
      federal2024.outflows.map((f) => [f.name, f.href]),
    );
    expect(legacyByName.get("Finance")).toBe(
      "/federal/spending/department-of-finance",
    );
    expect(legacyByName.get("Employment and Social Development")).toBe(
      "/federal/spending/employment-and-social-development-canada",
    );
    expect(legacyByName.get("National Revenue")).toBe(
      "/federal/spending/canada-revenue-agency",
    );
    expect(
      legacyByName.get("Indigenous Services and Crown-Indigenous Relations"),
    ).toBe("/federal/spending/indigenous-services-and-northern-affairs");

    // FY 2024-25 Crown-Indigenous Relations and Northern Affairs also resolves
    const federal2025 = allFederal.find((v) => v.year === "2025")!;
    const fy25ByName = new Map(
      federal2025.outflows.map((f) => [f.name, f.href]),
    );
    expect(
      fy25ByName.get("Crown-Indigenous Relations and Northern Affairs"),
    ).toBe("/federal/spending/indigenous-services-and-northern-affairs");
  });
});

describe("river layout", () => {
  it("keeps band thickness proportional and rows from overlapping", () => {
    const { bands, height, stackTop } = layoutRiver([50, 30, 15, 5], {
      total: 100,
      stack: 200,
      minSlot: 30,
      height: 300,
    });
    expect(bands.map((b) => b.thickness)).toEqual([100, 60, 30, 10]);
    for (let i = 1; i < bands.length; i++) {
      expect(bands[i].slotTop).toBeGreaterThanOrEqual(
        bands[i - 1].slotTop + bands[i - 1].slotHeight,
      );
    }
    expect(height).toBe(300);
    const lines = bands.map(
      (b) => linesPath(b, stackTop, 4).match(/M/g)?.length,
    );
    expect(lines).toEqual([25, 15, 7, 3]);
    expect(ribbonPath(bands[0])).toMatch(/Z$/);
  });

  it("grows when labels need more room than the height allows", () => {
    const { bands, height } = layoutRiver(Array(10).fill(1), {
      total: 10,
      stack: 100,
      minSlot: 50,
      height: 200,
    });
    expect(height).toBe(536);
    expect(bands[9].slotTop + bands[9].slotHeight).toBe(536);
  });
});

describe("home findings", () => {
  const findings = selectHomeFindings(detectMacroAnomalies());

  it("picks one finding per kind and per government, all cited", () => {
    expect(findings.length).toBeGreaterThanOrEqual(5);
    expect(new Set(findings.map((f) => f.category)).size).toBe(findings.length);
    expect(new Set(findings.map((f) => f.jurisdictionName)).size).toBe(
      findings.length,
    );
    expect(findings.every((f) => f.citations.length > 0)).toBe(true);
  });

  it("skips reorganizations and unlike-for-like city comparisons", () => {
    for (const f of findings) {
      if (f.category === "yoy_department_surge") {
        expect(Math.abs(f.deltaPct ?? 0)).toBeLessThan(75);
      }
      if (
        f.category === "per_capita_peer_outlier" ||
        f.category === "property_tax_outlier"
      ) {
        expect(
          [...PASS_THROUGH_TAX_CITIES, ...LOWER_TIER_CITIES].some((c) =>
            f.jurisdictionId.includes(c),
          ),
        ).toBe(false);
      }
    }
  });
});

describe("display formats", () => {
  it("formats money, per-person and share values in both languages", () => {
    expect(formatBudgetAmount(1164.7767, "en")).toBe("$1,164.78B");
    expect(formatCount(2500704, "en")).toBe("2,500,704");
    // Any unmatched path lands on the homepage with its first segment as `lang`.
    expect(formatCount(2500704, "openapi.json")).toBe("2,500,704");
    expect(formatBudgetAmount(-0.248864, "en")).toBe("-$248.9M");
    expect(formatBudgetAmount(-5.175, "en")).toBe("-$5.17B");
    expect(formatBudgetAmount(8.32, "en", { signed: true })).toBe("+$8.32B");
    expect(formatBudgetAmount(513.94, "fr")).toBe("513,94\u00a0G$");
    expect(formatPerPerson(12448, "en")).toBe("$12,448");
    expect(formatPerPerson(12448, "fr")).toMatch(/^12\s448\u00a0\$$/);
    expect(formatShare(7.96, "en")).toBe("8.0%");
    expect(formatShare(-39.2, "fr", { signed: true })).toBe("-39,2\u00a0%");
  });

  it("translates every top-level budget flow in French and distinguishes compact tax labels", () => {
    for (const view of views) {
      for (const flow of [...view.inflows, ...view.outflows]) {
        if (!flow.name) continue;
        expect(FR_DATA_LABELS[flow.name]).toBeDefined();
      }
    }

    // Concise labels for narrow cards remain distinct even when truncated to 24 chars
    const shortLabels = [
      translateDataLabelShort("Individual Income Taxes", "fr"),
      translateDataLabelShort("Corporate Income Taxes", "fr"),
      translateDataLabelShort("Non-resident Income Taxes", "fr"),
    ];
    expect(new Set(shortLabels.map((l) => l.slice(0, 24))).size).toBe(3);
    expect(translateDataLabel("Ministry of Health", "fr")).toBe(
      "Ministère de la Santé",
    );
    expect(translateDataLabel("Revenue → Investment Income", "fr")).toBe(
      "Revenus → Revenus de placements",
    );
  });
});
