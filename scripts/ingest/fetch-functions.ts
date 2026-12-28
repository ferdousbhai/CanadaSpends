/**
 * Refreshes data/spending-by-function.json from Statistics Canada table
 * 10-10-0005-01: consolidated spending of all Canadian governments by function.
 */
import fs from "node:fs";
import path from "node:path";

const PRODUCT_ID = 10100005;
const ENDPOINT =
  "https://www150.statcan.gc.ca/t1/wds/rest/getDataFromCubePidCoordAndLatestNPeriods";

/** Function member ids in the table's third dimension. */
const FUNCTIONS = {
  "general-public-services": 1,
  defence: 2,
  "public-order-and-safety": 3,
  "economic-affairs": 4,
  "environmental-protection": 5,
  "housing-and-community": 6,
  health: 7,
  "recreation-culture-religion": 8,
  education: 9,
  "social-protection": 10,
};
const DEBT_INTEREST = 33;

interface SeriesResponse {
  status: string;
  object: {
    coordinate: string;
    vectorDataPoint: {
      refPer: string;
      value: number | null;
      scalarFactorCode: number;
    }[];
  };
}

const coordinate = (member: number) => `1.1.${member}.0.0.0.0.0.0.0`;
const members = [...Object.values(FUNCTIONS), DEBT_INTEREST];

const response = await fetch(ENDPOINT, {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify(
    members.map((member) => ({
      productId: PRODUCT_ID,
      coordinate: coordinate(member),
      latestN: 1,
    })),
  ),
});
if (!response.ok) throw new Error(`Statistics Canada: ${response.status}`);
const series = (await response.json()) as SeriesResponse[];

const years = new Set<string>();
const millions = (member: number): number => {
  const match = series.find((s) => s.object?.coordinate === coordinate(member));
  const point = match?.object.vectorDataPoint[0];
  if (match?.status !== "SUCCESS" || point?.value == null) {
    throw new Error(`No value for function ${member}`);
  }
  if (point.scalarFactorCode !== 6) {
    throw new Error(`Function ${member} is not in millions`);
  }
  years.add(point.refPer.slice(0, 4));
  return point.value;
};

const interest = millions(DEBT_INTEREST);
const items = Object.entries(FUNCTIONS).map(([id, member]) => ({
  id,
  // Debt interest is published inside general public services.
  millions: millions(member) - (member === 1 ? interest : 0),
}));
items.push({ id: "debt-interest", millions: interest });
if (years.size !== 1) throw new Error(`Mixed years: ${[...years]}`);

fs.writeFileSync(
  path.join(process.cwd(), "data/spending-by-function.json"),
  `${JSON.stringify(
    {
      year: [...years][0],
      sourceUrl:
        "https://www150.statcan.gc.ca/t1/tbl1/en/tv.action?pid=1010000501",
      items: items.sort((a, b) => b.millions - a.millions),
    },
    null,
    2,
  )}\n`,
);
