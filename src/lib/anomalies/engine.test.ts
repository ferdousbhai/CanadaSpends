import { describe, expect, it, vi, afterEach } from "vitest";
import {
  analyzeGranularRecords,
  detectGranularAnomalies,
  detectMacroAnomalies,
  detectMacroAnomaliesFromData,
  formatLeadsMarkdown,
  generateContentBriefs,
} from "./index";
import { NormalizedJurisdiction, ValidationReport } from "@/lib/budgets/schema";
import { FederalSpendingRecord } from "@/lib/typesense";

function makeJurisdiction(
  overrides: Partial<NormalizedJurisdiction> & {
    id: string;
    name: string;
    year: string;
  },
): NormalizedJurisdiction {
  const level = overrides.level ?? "provincial";
  const slug =
    overrides.slug ?? overrides.name.toLowerCase().replace(/\s+/g, "-");
  const province = overrides.province ?? slug;
  const revenueBillions = overrides.revenueBillions ?? 100;
  const spendingBillions = overrides.spendingBillions ?? 100;
  const population =
    overrides.population === undefined ? 5_000_000 : overrides.population;
  const perCapitaSpendingCad =
    overrides.perCapitaSpendingCad === undefined
      ? population
        ? Math.round((spendingBillions * 1_000_000_000) / population)
        : null
      : overrides.perCapitaSpendingCad;

  return {
    id: overrides.id,
    level,
    province,
    slug,
    name: overrides.name,
    year: overrides.year,
    financialYear:
      overrides.financialYear ??
      `${Number(overrides.year) - 1}-${overrides.year.slice(-2)}`,
    sourceUrl:
      overrides.sourceUrl ?? `https://example.gc.ca/${slug}/${overrides.year}`,
    sources: overrides.sources ?? [
      {
        label: `${overrides.name} Public Accounts (${overrides.year})`,
        url:
          overrides.sourceUrl ??
          `https://example.gc.ca/${slug}/${overrides.year}`,
      },
    ],
    revenueBillions,
    spendingBillions,
    summarySpendingBillions:
      overrides.summarySpendingBillions ?? spendingBillions,
    surplusDeficitBillions:
      overrides.surplusDeficitBillions ??
      Number((revenueBillions - spendingBillions).toFixed(6)),
    population,
    populationSource: overrides.populationSource ?? "summary",
    perCapitaSpendingCad,
    perCapitaRevenueCad: population
      ? Math.round((revenueBillions * 1_000_000_000) / population)
      : null,
    debtInterestBillions: overrides.debtInterestBillions ?? null,
    debtInterestShareOfRevenuePct:
      overrides.debtInterestShareOfRevenuePct ?? null,
    netDebtBillions: overrides.netDebtBillions ?? null,
    totalDebtBillions: overrides.totalDebtBillions ?? null,
    netDebtPerCapitaCad: overrides.netDebtPerCapitaCad ?? null,
    totalEmployees: overrides.totalEmployees ?? null,
    propertyTaxRevenueBillions: overrides.propertyTaxRevenueBillions ?? null,
    propertyTaxPerCapitaCad: overrides.propertyTaxPerCapitaCad ?? null,
    departments: overrides.departments ?? [],
    revenueStreams: overrides.revenueStreams ?? [],
    webPath: overrides.webPath ?? `/${level}/${slug}/${overrides.year}`,
  };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("detectMacroAnomalies (live repo datasets)", () => {
  it("produces deterministic, well-cited anomalies sorted by score descending", () => {
    const leads = detectMacroAnomalies();
    expect(leads.length).toBeGreaterThan(5);

    for (let i = 1; i < leads.length; i++) {
      expect(leads[i - 1].score).toBeGreaterThanOrEqual(leads[i].score);
    }

    for (const lead of leads) {
      expect(lead.id).toBeTruthy();
      expect(lead.headline).toBeTruthy();
      expect(lead.summary).toBeTruthy();
      expect(lead.contentAngle).toBeTruthy();
      expect(lead.caveat).toBeTruthy();
      expect(Number.isFinite(lead.metricValue)).toBe(true);
      expect(lead.citations.length).toBeGreaterThan(0);
      expect(lead.citations[0].url).toMatch(/^https?:\/\//);
      expect(lead.webPath.startsWith("/")).toBe(true);
      // Data audit is excluded by default
      expect(lead.category).not.toBe("data_reconciliation_drift");
    }
  });

  it("detects Ontario YoY total spending jump and major ministry surges", () => {
    const yoyTotal = detectMacroAnomalies({
      category: "yoy_total_spending_jump",
      level: "provincial",
    });
    const ontarioJump = yoyTotal.find(
      (a) => a.jurisdictionId === "provincial/ontario/2025",
    );
    expect(ontarioJump).toBeDefined();
    expect(ontarioJump!.deltaPct).toBeGreaterThanOrEqual(8);
    expect(ontarioJump!.citations.length).toBeGreaterThanOrEqual(2);
    expect(
      yoyTotal.some(
        (a) =>
          a.jurisdictionId === "provincial/yukon/2025" ||
          a.jurisdictionId === "provincial/nunavut/2025",
      ),
    ).toBe(true);

    const deptSurges = detectMacroAnomalies({
      category: "yoy_department_surge",
      level: "provincial",
    });
    expect(
      deptSurges.some(
        (a) =>
          a.jurisdictionId === "provincial/ontario/2025" &&
          a.headline.includes("Finance"),
      ),
    ).toBe(true);
    expect(
      deptSurges.some(
        (a) =>
          a.jurisdictionId === "provincial/alberta/2025" &&
          a.headline.includes("Mental Health"),
      ),
    ).toBe(true);
    expect(
      deptSurges.some(
        (a) =>
          a.jurisdictionId === "provincial/quebec/2025" &&
          a.headline.includes("Education"),
      ),
    ).toBe(true);
    expect(
      deptSurges.some(
        (a) =>
          a.jurisdictionId === "provincial/british-columbia/2025" &&
          a.headline.includes("Management of Public Funds and Debt"),
      ),
    ).toBe(true);
    expect(
      deptSurges.some(
        (a) => a.jurisdictionId === "provincial/newfoundland-and-labrador/2026",
      ),
    ).toBe(true);
    expect(
      deptSurges.some(
        (a) =>
          a.jurisdictionId === "provincial/new-brunswick/2025" &&
          a.headline.includes("Social Development"),
      ),
    ).toBe(true);
    expect(
      deptSurges.some(
        (a) =>
          a.jurisdictionId === "provincial/prince-edward-island/2025" &&
          a.headline.includes("Social Protection"),
      ),
    ).toBe(true);
    expect(
      deptSurges.some(
        (a) =>
          a.jurisdictionId === "provincial/nova-scotia/2025" &&
          a.headline.includes("Restructuring"),
      ),
    ).toBe(true);
    expect(
      deptSurges.some(
        (a) =>
          a.jurisdictionId === "provincial/saskatchewan/2025" &&
          a.headline.includes("Environment and Natural Resources"),
      ),
    ).toBe(true);
    expect(
      deptSurges.some(
        (a) =>
          a.jurisdictionId === "provincial/manitoba/2025" &&
          a.headline.includes("Environment and Climate Change"),
      ),
    ).toBe(true);

    const municipalSurges = detectMacroAnomalies({
      category: "yoy_department_surge",
      level: "municipal",
    });
    expect(
      municipalSurges.some(
        (a) => a.jurisdictionId === "municipal/alberta/calgary/2024",
      ),
    ).toBe(true);
    expect(
      municipalSurges.some(
        (a) => a.jurisdictionId === "municipal/manitoba/winnipeg/2024",
      ),
    ).toBe(true);

    const federalSurges = detectMacroAnomalies({
      category: "yoy_department_surge",
      level: "federal",
    });
    expect(
      federalSurges.some(
        (a) =>
          a.jurisdictionId === "federal/canada/2026" &&
          a.headline.includes("Treasury Board"),
      ),
    ).toBe(true);
    // Unrestated federal/2024 -> restated federal/2025 department comparisons are skipped
    expect(
      federalSurges.some((a) => a.jurisdictionId === "federal/canada/2025"),
    ).toBe(false);
  });

  it("ranks provincial debt-service burden separately from sovereign federal debt and excludes accounting buckets", () => {
    const debtLeads = detectMacroAnomalies({ category: "debt_service_burden" });
    expect(debtLeads.length).toBeGreaterThanOrEqual(4);
    expect(debtLeads[0].jurisdictionName).toBe("Newfoundland and Labrador");
    expect(debtLeads[1].jurisdictionName).toBe("Government of Canada");
    expect(debtLeads[0].metricValue).toBeGreaterThan(debtLeads[1].metricValue);

    const nlLead = debtLeads.find(
      (a) => a.jurisdictionName === "Newfoundland and Labrador",
    )!;
    const fedLead = debtLeads.find(
      (a) => a.jurisdictionName === "Government of Canada",
    )!;
    const mbLead = debtLeads.find((a) => a.jurisdictionName === "Manitoba")!;
    const peiLead = debtLeads.find(
      (a) => a.jurisdictionName === "Prince Edward Island",
    )!;

    // Provincial ranking stays strictly among provinces; federal is described standalone
    expect(nlLead.summary).toContain("Ranked #1 among tracked provinces");
    expect(mbLead.summary).toContain("Ranked #2 among tracked provinces");
    expect(fedLead.summary).not.toContain("Ranked #");
    expect(fedLead.summary).not.toContain("federal and provincial");

    // Non-program accounting buckets must never be used as program comparisons
    expect(nlLead.summary).not.toContain("Consolidated Fund Services");
    expect(peiLead.summary).not.toContain("Consumption of Fixed Capital");

    for (const lead of debtLeads) {
      expect(lead.metricValue).toBeGreaterThanOrEqual(5);
      expect(lead.level).not.toBe("municipal");
      expect(lead.summary).not.toContain("federal and provincial");
    }
  });

  it("detects deficit pressure on BC and Federal budgets", () => {
    const deficits = detectMacroAnomalies({ category: "deficit_pressure" });
    const names = deficits.map((d) => d.jurisdictionName);
    expect(names).toContain("British Columbia");
    expect(names).toContain("Government of Canada");
    for (const lead of deficits) {
      expect(lead.metricValue).toBeGreaterThanOrEqual(5);
    }
  });

  it("detects municipal per-capita and property tax outliers on comparable single-tier cities only", () => {
    const excludedCities = new Set([
      "Vancouver",
      "Edmonton",
      "Halifax",
      "Mississauga",
      "Brampton",
    ]);

    const perCapita = detectMacroAnomalies({
      category: "per_capita_peer_outlier",
      level: "municipal",
    });
    expect(perCapita.length).toBeGreaterThanOrEqual(2);
    expect(
      perCapita.some(
        (a) =>
          a.jurisdictionName === "Toronto" || a.jurisdictionName === "Winnipeg",
      ),
    ).toBe(true);
    expect(
      perCapita.every((a) => !excludedCities.has(a.jurisdictionName)),
    ).toBe(true);
    // 9 comparable single-tier cities median is Quebec City ($3,584)
    expect(perCapita[0].baselineValue).toBe(3584);
    expect(Math.abs(perCapita[0].deltaPct ?? 0)).toBeGreaterThanOrEqual(15);
    expect(perCapita[0].caveat.toLowerCase()).toContain("transit");

    const propTax = detectMacroAnomalies({ category: "property_tax_outlier" });
    expect(propTax.length).toBeGreaterThanOrEqual(1);
    expect(propTax.every((a) => !excludedCities.has(a.jurisdictionName))).toBe(
      true,
    );
    expect(Math.abs(propTax[0].deltaPct ?? 0)).toBeGreaterThanOrEqual(20);
  });

  it("reports zero repo reconciliation drifts once all budgets are reconciled", () => {
    const withoutAudit = detectMacroAnomalies({
      category: "data_reconciliation_drift",
    });
    expect(withoutAudit).toHaveLength(0);

    const withAudit = detectMacroAnomalies({
      includeDataAudit: true,
      category: "data_reconciliation_drift",
    });
    expect(withAudit).toHaveLength(0);
  });

  it("supports level, severity, and limit filters", () => {
    const highProv = detectMacroAnomalies({
      level: "provincial",
      severity: "high",
      limit: 3,
    });
    expect(highProv.length).toBeLessThanOrEqual(3);
    expect(highProv.every((a) => a.level === "provincial")).toBe(true);
    expect(highProv.every((a) => a.severity === "high")).toBe(true);
  });

  it("localizes headlines, summaries, and jurisdiction names when lang is fr", () => {
    const frLeads = detectMacroAnomalies({ lang: "fr" });
    expect(frLeads.length).toBeGreaterThan(0);
    const bcDeficit = frLeads.find(
      (a) =>
        a.category === "deficit_pressure" &&
        a.jurisdictionId.includes("british-columbia"),
    );
    expect(bcDeficit).toBeDefined();
    expect(bcDeficit?.jurisdictionName).toBe("Colombie-Britannique");
    expect(bcDeficit?.headline).toContain("déficit");
    expect(bcDeficit?.headline).toContain("G$");
    expect(bcDeficit?.headline).not.toContain("ran a");
  });
});

describe("detectMacroAnomaliesFromData (exact threshold boundaries)", () => {
  it("enforces YoY total spending thresholds (+8% / -5%) and department thresholds ($100M base, +/-15%)", () => {
    const prev = makeJurisdiction({
      id: "provincial/testprov/2024",
      name: "Test Province",
      year: "2024",
      spendingBillions: 100,
      revenueBillions: 102,
      departments: [
        {
          name: "Transit",
          slug: "transit",
          amountBillions: 1.0,
          shareOfTotalPct: 1.0,
        },
        {
          name: "Stable",
          slug: "stable",
          amountBillions: 5.0,
          shareOfTotalPct: 5.0,
        },
        {
          name: "Tiny Agency",
          slug: "tiny-agency",
          amountBillions: 0.05,
          shareOfTotalPct: 0.05,
        },
        {
          name: "Energy",
          slug: "energy",
          amountBillions: 2.0,
          shareOfTotalPct: 2.0,
        },
        {
          name: "Other Programs",
          slug: "other-programs",
          amountBillions: -10.0,
          shareOfTotalPct: -10.0,
        },
      ],
    });
    const curr = makeJurisdiction({
      id: "provincial/testprov/2025",
      name: "Test Province",
      year: "2025",
      spendingBillions: 108.5, // +8.5% -> triggers
      revenueBillions: 110,
      departments: [
        {
          name: "Transit",
          slug: "transit",
          amountBillions: 1.2,
          shareOfTotalPct: 1.1,
        }, // +20% -> triggers
        {
          name: "Stable",
          slug: "stable",
          amountBillions: 5.5,
          shareOfTotalPct: 5.1,
        }, // +10% -> ignored
        {
          name: "Tiny Agency",
          slug: "tiny-agency",
          amountBillions: 0.15,
          shareOfTotalPct: 0.14,
        }, // <$100M base -> ignored
        {
          name: "Energy",
          slug: "energy",
          amountBillions: 1.6,
          shareOfTotalPct: 1.5,
        }, // -20% -> triggers
        {
          name: "Other Programs",
          slug: "other-programs",
          amountBillions: -20.0,
          shareOfTotalPct: -18.4,
        }, // residual -> ignored
      ],
    });

    const dropPrev = makeJurisdiction({
      id: "provincial/dropprov/2024",
      name: "Drop Province",
      year: "2024",
      spendingBillions: 100,
      revenueBillions: 100,
    });
    const dropCurr = makeJurisdiction({
      id: "provincial/dropprov/2025",
      name: "Drop Province",
      year: "2025",
      spendingBillions: 94, // -6% -> triggers
      revenueBillions: 98,
    });

    const anomalies = detectMacroAnomaliesFromData(
      [prev, curr, dropPrev, dropCurr],
      [],
    );

    const totalJumps = anomalies.filter(
      (a) => a.category === "yoy_total_spending_jump",
    );
    expect(totalJumps).toHaveLength(2);
    expect(
      totalJumps.find((a) => a.jurisdictionName === "Test Province")?.deltaPct,
    ).toBe(8.5);
    expect(
      totalJumps.find((a) => a.jurisdictionName === "Drop Province")?.deltaPct,
    ).toBe(-6);

    const deptSurges = anomalies.filter(
      (a) => a.category === "yoy_department_surge",
    );
    expect(deptSurges).toHaveLength(2);
    expect(deptSurges.map((d) => d.id)).toEqual(
      expect.arrayContaining([
        "yoy_department_surge:provincial/testprov/2025:transit",
        "yoy_department_surge:provincial/testprov/2025:energy",
      ]),
    );
  });

  it("enforces peer per-capita (+/-15%), property tax (+/-20%), debt-service (>=5%), deficit (>=5%), and audit (>1%)", () => {
    const cityA = makeJurisdiction({
      id: "municipal/on/alpha/2024",
      level: "municipal",
      province: "on",
      slug: "alpha",
      name: "Alpha City",
      year: "2024",
      spendingBillions: 5,
      revenueBillions: 5.2,
      population: 1_000_000,
      perCapitaSpendingCad: 5000,
      propertyTaxPerCapitaCad: 2000,
      propertyTaxRevenueBillions: 2.0,
    });
    const cityB = makeJurisdiction({
      id: "municipal/on/beta/2024",
      level: "municipal",
      province: "on",
      slug: "beta",
      name: "Beta City",
      year: "2024",
      spendingBillions: 5.2,
      revenueBillions: 5.3,
      population: 1_000_000,
      perCapitaSpendingCad: 5200,
      propertyTaxPerCapitaCad: 2100,
      propertyTaxRevenueBillions: 2.1,
    });
    const cityC = makeJurisdiction({
      id: "municipal/on/gamma/2024",
      level: "municipal",
      province: "on",
      slug: "gamma",
      name: "Gamma City",
      year: "2024",
      spendingBillions: 7.5,
      revenueBillions: 6.5, // deficit 1.0B / 6.5B = 15.4% -> triggers deficit_pressure
      population: 1_000_000,
      perCapitaSpendingCad: 7500, // +44.2% over median 5200 -> triggers per_capita_peer_outlier
      propertyTaxPerCapitaCad: 3200, // +52.4% over median 2100 -> triggers property_tax_outlier
      propertyTaxRevenueBillions: 3.2,
    });
    const provDebt = makeJurisdiction({
      id: "provincial/debtia/2025",
      level: "provincial",
      name: "Debtia",
      year: "2025",
      revenueBillions: 100,
      spendingBillions: 101, // 1% deficit -> below 5% threshold
      debtInterestBillions: 6.2,
      debtInterestShareOfRevenuePct: 6.2, // >= 5% -> triggers debt_service_burden
    });

    const reports: ValidationReport[] = [
      {
        id: "municipal/on/gamma/2024",
        path: "data/municipal/on/gamma/2024",
        ok: false,
        errorCount: 1,
        warningCount: 0,
        checks: [
          {
            code: "summary_matches_sankey_spending",
            severity: "error",
            message: "summary vs sankey drift 4.5%",
            expected: 7.5,
            actual: 7.16,
            diffPct: 4.5,
          },
          {
            code: "revenue_tree_reconciles",
            severity: "warn",
            message: "minor rounding 0.4%",
            expected: 6.5,
            actual: 6.47,
            diffPct: 0.4,
          },
        ],
      },
    ];

    const anomalies = detectMacroAnomaliesFromData(
      [cityA, cityB, cityC, provDebt],
      reports,
      { includeDataAudit: true },
    );

    expect(
      anomalies
        .filter((a) => a.category === "per_capita_peer_outlier")
        .map((a) => a.jurisdictionName),
    ).toEqual(["Gamma City"]);
    expect(
      anomalies
        .filter((a) => a.category === "property_tax_outlier")
        .map((a) => a.jurisdictionName),
    ).toEqual(["Gamma City"]);
    expect(
      anomalies
        .filter((a) => a.category === "deficit_pressure")
        .map((a) => a.jurisdictionName),
    ).toEqual(["Gamma City"]);
    expect(
      anomalies
        .filter((a) => a.category === "debt_service_burden")
        .map((a) => a.jurisdictionName),
    ).toEqual(["Debtia"]);
    expect(
      anomalies.filter((a) => a.category === "data_reconciliation_drift"),
    ).toHaveLength(1);

    const withoutAuditAnomalies = detectMacroAnomaliesFromData(
      [cityA, cityB, cityC, provDebt],
      reports,
      { includeDataAudit: false },
    );
    expect(
      withoutAuditAnomalies.filter(
        (a) => a.category === "data_reconciliation_drift",
      ),
    ).toHaveLength(0);
  });
});

describe("granular federal contract & grant analyzer", () => {
  it("detects large single awards and vendor concentration with exact citations and record IDs", () => {
    const contracts: FederalSpendingRecord[] = [
      {
        id: "1001",
        key: "k1",
        recipient: "ACME AEROSPACE INC",
        payer: "National Defence",
        program: "Aircraft &amp; Support",
        description: "Multi-year maintenance",
        amount: 2_500_000_000,
        award_type: "contract",
        fiscal_year: "2024-2025",
        type: "canada-spends.db/contracts-over-10k",
        is_aggregated: false,
        source_url: "https://search.open.canada.ca/contracts/",
      },
      {
        id: "1002",
        key: "k2",
        recipient: "ACME AEROSPACE INC",
        payer: "National Defence",
        program: "Avionics upgrades",
        description: "Phase 2",
        amount: 900_000_000,
        award_type: "contract",
        fiscal_year: "2023-2024",
        type: "canada-spends.db/contracts-over-10k",
        is_aggregated: false,
        source_url: "https://search.open.canada.ca/contracts/",
      },
      {
        id: "1003",
        key: "k3",
        recipient: "BETA SYSTEMS LTD",
        payer: "Shared Services Canada",
        program: "Cloud Hosting",
        description:
          "This negative amendment was omitted from a previous public disclosure.",
        amount: 600_000_000,
        award_type: "contract",
        fiscal_year: "2024-2025",
        type: "canada-spends.db/contracts-over-10k",
        is_aggregated: false,
        source_url: "https://search.open.canada.ca/contracts/",
      },
    ];

    const grants: FederalSpendingRecord[] = [
      {
        id: "2001",
        key: "g1",
        recipient: "PROVINCE OF ONTARIO",
        payer: "Department of Finance Canada",
        program: "(S) Canada Health Transfer",
        description: "Transfer payment",
        amount: 19_000_000_000,
        award_type: "grant",
        fiscal_year: "2023-2024",
        type: "canada-spends.db/transfers",
        is_aggregated: false,
        source_url: "https://open.canada.ca/data/en/dataset/transfers",
      },
      {
        id: "2002",
        key: "g2",
        recipient: "CANADIAN HEALTH RESEARCH NETWORK",
        payer: "Canadian Institutes of Health Research",
        program: "Clinical Trials &amp; Rare Disease Network",
        description: "Research grant",
        amount: 25_000_000,
        award_type: "grant",
        fiscal_year: "2023-2024",
        type: "canada-spends.db/cihr_grants",
        is_aggregated: false,
        source_url: "https://open.canada.ca/data/en/dataset/cihr",
      },
    ];

    const leads = analyzeGranularRecords({ contracts, grants });

    const concentration = leads.find(
      (l) => l.category === "granular_vendor_concentration",
    );
    expect(concentration).toBeDefined();
    expect(concentration!.jurisdictionId).toBe("federal/canada");
    expect(concentration!.metricValue).toBe(3_400_000_000);
    expect(concentration!.headline).toContain("ACME AEROSPACE INC");
    expect(concentration!.headline).toContain("2 of the top 3");
    expect(concentration!.citations.some((c) => c.recordId === "1001")).toBe(
      true,
    );
    expect(
      concentration!.citations.some(
        (c) =>
          c.url === "https://canadaspends.com/en/search/contracts-over-10k/k1",
      ),
    ).toBe(true);

    const largeContract = leads.find(
      (l) => l.id === "granular_large_award:contract:1001",
    );
    expect(largeContract).toBeDefined();
    expect(largeContract!.jurisdictionId).toBe("federal/canada/2025");
    expect(largeContract!.webPath).toBe("/search/contracts-over-10k/k1");
    expect(largeContract!.summary).toContain("Aircraft & Support");
    expect(
      largeContract!.citations.some(
        (c) =>
          c.url === "https://canadaspends.com/en/search/contracts-over-10k/k1",
      ),
    ).toBe(true);
    expect(
      largeContract!.citations.some(
        (c) => c.url === "https://search.open.canada.ca/contracts/",
      ),
    ).toBe(true);

    const amendmentLead = leads.find(
      (l) => l.id === "granular_large_award:contract:1003",
    );
    expect(amendmentLead?.caveat.toLowerCase()).toContain("negative amendment");

    // Statutory provincial transfer excluded; discretionary research grant included
    expect(leads.some((l) => l.id.includes("2001"))).toBe(false);
    const grantLead = leads.find(
      (l) => l.id === "granular_large_award:grant:2002",
    );
    expect(grantLead).toBeDefined();
    expect(grantLead!.jurisdictionId).toBe("federal/canada/2024");
    expect(grantLead!.webPath).toBe("/search/cihr_grants/g2");
    expect(
      grantLead!.citations.some(
        (c) => c.url === "https://canadaspends.com/en/search/cihr_grants/g2",
      ),
    ).toBe(true);
  });

  it("fails gracefully and returns [] when Typesense is unreachable offline", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockRejectedValue(new Error("ECONNREFUSED offline")),
    );

    const leads = await detectGranularAnomalies({ limit: 5 });
    expect(leads).toEqual([]);
  });
});

describe("generateContentBriefs & formatLeadsMarkdown", () => {
  it("builds a complete brief and formats crisp non-partisan Markdown with citations and caveats", async () => {
    const brief = await generateContentBriefs({
      includeGranular: false,
      limit: 5,
    });

    expect(brief.totalLeads).toBe(5);
    expect(brief.macroLeadsCount).toBe(5);
    expect(brief.granularLeadsCount).toBe(0);
    expect(brief.jurisdictionsAnalyzed).toBeGreaterThanOrEqual(8);

    const md = formatLeadsMarkdown(brief);
    expect(md).toContain(
      "# Canada Spends: Spending Anomaly & Content Lead Brief",
    );
    expect(md).toContain("## Summary Table");
    expect(md).toContain("## Detailed Content Leads");
    expect(md).toContain("**Content angle:**");
    expect(md).toContain("**Caveat:**");
    expect(md).toContain("**Sources:**");
    expect(md).toContain("https://canadaspends.com/en/");
  });

  it("formats debt_service_burden as a share of revenue without a leading plus sign", async () => {
    const debtBrief = await generateContentBriefs({
      includeGranular: false,
      category: "debt_service_burden",
      limit: 3,
    });
    const md = formatLeadsMarkdown(debtBrief);
    expect(md).toContain("| 10.7% |");
    expect(md).not.toContain("+10.7%");
    expect(md).not.toContain("+10.2%");
  });
});
