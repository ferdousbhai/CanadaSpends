import { describe, expect, it } from "vitest";
import {
  adjustSalaryRangeForInflation,
  groups,
  inflationData,
  salaryData,
  years,
} from "./salaryData";

function extractBounds(range: string): number[] {
  return [...range.matchAll(/\$(\d+)K/g)].map((m) => parseInt(m[1], 10));
}

describe("adjustSalaryRangeForInflation", () => {
  it("produces strictly non-inverted, monotonically increasing salary ranges across every year and group", () => {
    for (const year of years) {
      for (const group of groups) {
        const buckets = salaryData[year][group];
        expect(buckets.length).toBeGreaterThan(0);

        let prevUpper = -Infinity;
        for (const bucket of buckets) {
          const adjusted = adjustSalaryRangeForInflation(bucket.range, year);
          const bounds = extractBounds(adjusted);
          expect(bounds.length).toBeGreaterThanOrEqual(1);

          if (bounds.length === 2) {
            const [lo, hi] = bounds;
            expect(lo).toBeLessThan(hi);
            expect(lo).toBeGreaterThanOrEqual(prevUpper);
            prevUpper = hi;
          } else {
            const [bound] = bounds;
            if (adjusted.startsWith("Under ")) {
              prevUpper = bound;
            } else {
              // Top open-ended bucket (e.g. "$150K+")
              expect(bound).toBeGreaterThanOrEqual(prevUpper);
              prevUpper = bound;
            }
          }
        }
      }
    }
  });

  it("never collides when the adjusted lower bound equals the original upper bound", () => {
    // 2024 factor is 1.0479: round(100 * 1.0479) === 105, which equals the
    // original upper bound of "$100K-$105K". Single-pass replacement must
    // yield "$105K-$110K" rather than "$110K-$105K".
    expect(adjustSalaryRangeForInflation("$100K-$105K", "2024")).toBe(
      "$105K-$110K",
    );
    expect(adjustSalaryRangeForInflation("$115K-$120K", "2023")).toBe(
      "$123K-$129K",
    );
    expect(adjustSalaryRangeForInflation("$120K-$125K", "2023")).toBe(
      "$129K-$134K",
    );
  });

  it("leaves base-year 2026 and unknown years unchanged and keeps CPI factors descending to 1.0", () => {
    expect(adjustSalaryRangeForInflation("$115K-$120K", "2026")).toBe(
      "$115K-$120K",
    );
    expect(adjustSalaryRangeForInflation("$115K-$120K", "2099")).toBe(
      "$115K-$120K",
    );
    expect(inflationData["2021"]).toBeGreaterThan(inflationData["2022"]);
    expect(inflationData["2022"]).toBeGreaterThan(inflationData["2023"]);
    expect(inflationData["2023"]).toBeGreaterThan(inflationData["2024"]);
    expect(inflationData["2024"]).toBeGreaterThan(inflationData["2025"]);
    expect(inflationData["2025"]).toBeGreaterThan(inflationData["2026"]);
    expect(inflationData["2026"]).toBe(1.0);
  });
});
