/**
 * Locale-aware currency and number formatting for First Nations financial pages.
 * Always places the negative sign before the dollar symbol (-$5.00M, -$120K, -5,00 M$).
 */
export function formatFirstNationsCurrency(
  value: number,
  lang: string = "en",
): string {
  const isFr = lang === "fr";
  const locale = isFr ? "fr-CA" : "en-CA";
  const sign = value < 0 ? "-" : "";
  const abs = Math.abs(value);

  if (abs >= 1_000_000) {
    const num = new Intl.NumberFormat(locale, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(Number((abs / 1_000_000).toFixed(2)));
    return isFr ? `${sign}${num}\u00a0M$` : `${sign}$${num}M`;
  }

  if (abs >= 1_000) {
    const num = new Intl.NumberFormat(locale, {
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(Math.round(abs / 1_000));
    return isFr ? `${sign}${num}\u00a0k$` : `${sign}$${num}K`;
  }

  const num = new Intl.NumberFormat(locale, {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(Math.round(abs));
  return isFr ? `${sign}${num}\u00a0$` : `${sign}$${num}`;
}

export function formatFirstNationsWholeDollars(
  value: number,
  lang: string = "en",
): string {
  const isFr = lang === "fr";
  const locale = isFr ? "fr-CA" : "en-CA";
  const sign = value < 0 ? "-" : "";
  const num = new Intl.NumberFormat(locale, {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(Math.round(Math.abs(value)));
  return isFr ? `${sign}${num}\u00a0$` : `${sign}$${num}`;
}

export function formatFirstNationsCount(
  value: number,
  lang: string = "en",
): string {
  return new Intl.NumberFormat(lang === "fr" ? "fr-CA" : "en-CA").format(value);
}
