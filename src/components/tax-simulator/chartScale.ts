// Shared axis helpers for the tax-paid charts (page and social image).

/**
 * A "nice" axis maximum and evenly spaced ticks (1, 2, 2.5 or 5 × 10^n)
 * covering `max`, aiming for about `target` intervals.
 */
export function niceTicks(max: number, target = 5) {
  if (!(max > 0)) return { max: 1, ticks: [0, 1] };
  const rough = max / target;
  const magnitude = 10 ** Math.floor(Math.log10(rough));
  const step =
    [1, 2, 2.5, 5, 10].map((m) => m * magnitude).find((s) => s >= rough) ??
    10 * magnitude;
  const niceMax = Math.ceil(max / step) * step;
  const ticks: number[] = [];
  for (let v = 0; v <= niceMax + step / 2; v += step) ticks.push(v);
  return { max: niceMax, ticks };
}

/** Whole dollars formatted for the locale: "$100,000" (en-CA) or "100 000 $" (fr-CA). */
export function formatLocaleWholeDollars(
  amount: number,
  lang: "en" | "fr" = "en",
): string {
  return new Intl.NumberFormat(lang === "fr" ? "fr-CA" : "en-CA", {
    style: "currency",
    currency: "CAD",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(Math.round(amount));
}

/** Compact dollar label for axis ticks: $0, $25k, $1.5M (or 0 $, 25 k$, 1,5 M$ in FR). */
export function formatDollarTick(v: number, lang: "en" | "fr" = "en"): string {
  if (v < 0) return `−${formatDollarTick(-v, lang)}`;
  const isFr = lang === "fr";
  if (v >= 1_000_000) {
    const m = Number(Math.round((v / 1_000_000) * 100) / 100);
    return isFr ? `${String(m).replace(".", ",")}\u00a0M$` : `$${m}M`;
  }
  if (v >= 1000) {
    const k = v / 1000;
    const num = Number.isInteger(k) ? String(k) : k.toFixed(1);
    return isFr ? `${num.replace(".", ",")}\u00a0k$` : `$${num}k`;
  }
  const rounded = Math.round(v);
  return isFr ? `${rounded}\u00a0$` : `$${rounded}`;
}

/**
 * Nice ticks for a range that may include negative values (always
 * including zero), e.g. differences between plans.
 */
export function niceRange(min: number, max: number, target = 4) {
  const lo = Math.min(0, min);
  const hi = Math.max(0, max);
  const span = hi - lo || 1;
  const rough = span / target;
  const magnitude = 10 ** Math.floor(Math.log10(rough));
  const step =
    [1, 2, 2.5, 5, 10].map((m) => m * magnitude).find((s) => s >= rough) ??
    10 * magnitude;
  const niceMin = Math.floor(lo / step) * step;
  const niceMax = Math.ceil(hi / step) * step || step;
  const ticks: number[] = [];
  for (let v = niceMin; v <= niceMax + step / 2; v += step) {
    ticks.push(Math.abs(v) < step / 1e6 ? 0 : v);
  }
  return { min: niceMin, max: niceMax, ticks };
}
