"use client";

import Link from "next/link";

interface FirstNationsYearSelectorProps {
  bcid: string;
  currentYear: string;
  availableYears: string[];
  lang: string;
}

export function FirstNationsYearSelector({
  bcid,
  currentYear,
  availableYears,
  lang,
}: FirstNationsYearSelectorProps) {
  if (availableYears.length <= 1) {
    return null;
  }

  return (
    <nav
      aria-label={lang === "fr" ? "Exercice financier" : "Fiscal year"}
      className="flex flex-wrap items-center gap-1.5"
    >
      {availableYears.map((year) => {
        const isCurrentYear = year === currentYear;
        return (
          <Link
            key={year}
            href={`/${lang}/first-nations/${bcid}/${year}`}
            className={
              isCurrentYear
                ? "border border-foreground bg-foreground px-3 py-1 font-mono text-sm text-linen-50"
                : "border border-border px-3 py-1 font-mono text-sm text-charcoal-800 hover:border-foreground hover:bg-linen-50"
            }
            aria-current={isCurrentYear ? "page" : undefined}
          >
            {formatFiscalYearLabel(year)}
          </Link>
        );
      })}
    </nav>
  );
}

function formatFiscalYearLabel(year: string): string {
  if (year.includes("-")) {
    const date = new Date(year);
    const endYear = date.getFullYear();
    const month = date.getMonth();

    if (month <= 2) {
      const startYear = endYear - 1;
      return `${startYear}-${String(endYear).slice(-2)}`;
    } else {
      const nextYear = endYear + 1;
      return `${endYear}-${String(nextYear).slice(-2)}`;
    }
  }

  const yearNum = parseInt(year, 10);
  if (!isNaN(yearNum) && year.length === 4) {
    return `${yearNum - 1}-${year.slice(-2)}`;
  }

  return year;
}
