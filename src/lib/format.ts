// Shared number formatting (Canadian dollars, en-CA).

/** Dollars and cents: "$1,234.56" */
export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat("en-CA", {
    style: "currency",
    currency: "CAD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

/** Whole dollars: "$1,235" */
export function formatWholeDollars(amount: number): string {
  return new Intl.NumberFormat("en-CA", {
    style: "currency",
    currency: "CAD",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(Math.round(amount));
}

/** A percentage value (25.3, not 0.253) with one decimal: "25.3%" */
export function formatPercentage(percent: number): string {
  return `${percent.toFixed(1)}%`;
}

function decimal(value: number, digits: number, lang: string): string {
  return new Intl.NumberFormat(lang === "fr" ? "fr-CA" : "en-CA", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
    // Round the way toFixed does, so figures match the rest of the site.
  }).format(Number(value.toFixed(digits)));
}

function signFor(value: number, signed: boolean): string {
  if (value < 0) return "-";
  return signed && value > 0 ? "+" : "";
}

/** A whole number with separators: "2,500,704", or "2 500 704" in French. */
export function formatCount(value: number, lang: string): string {
  return decimal(value, 0, lang);
}

/** CAD billions for display: "$513.94B", "-$248.9M", or "513,94 G$" in French. */
export function formatBudgetAmount(
  billions: number,
  lang: string,
  { signed = false }: { signed?: boolean } = {},
): string {
  const abs = Math.abs(billions);
  const sign = signFor(billions, signed);
  const inBillions = abs >= 0.99995;
  const number = inBillions
    ? decimal(abs, 2, lang)
    : decimal(abs * 1000, 1, lang);
  if (lang === "fr") {
    return `${sign}${number}\u00a0${inBillions ? "G$" : "M$"}`;
  }
  return `${sign}$${number}${inBillions ? "B" : "M"}`;
}

/** Whole dollars per person: "$12,448", or "12 448 $" in French. */
export function formatPerPerson(cad: number, lang: string): string {
  const number = decimal(Math.abs(Math.round(cad)), 0, lang);
  const sign = signFor(cad, false);
  return lang === "fr" ? `${sign}${number}\u00a0$` : `${sign}$${number}`;
}

/** A percentage value with one decimal: "8.0%", or "8,0 %" in French. */
export function formatShare(
  pct: number,
  lang: string,
  { signed = false }: { signed?: boolean } = {},
): string {
  const number = decimal(Math.abs(pct), 1, lang);
  return `${signFor(pct, signed)}${number}${lang === "fr" ? "\u00a0%" : "%"}`;
}
