import { Trans } from "@lingui/react/macro";
import spending from "../../../data/spending-by-function.json";
import { formatBudgetAmount } from "@/lib/format";
import { FUNCTION_TEXT } from "@/lib/home/spendingFunctions";

/** Every government in Canada combined, by purpose, scaled to $100. */
export function HundredDollars({ lang }: { lang: string }) {
  const key = lang === "fr" ? "fr" : "en";
  const total = spending.items.reduce((sum, item) => sum + item.millions, 0);
  const max = Math.max(...spending.items.map((item) => item.millions));
  const { year } = spending;
  const totalText = formatBudgetAmount(total / 1000, lang);
  const cents = new Intl.NumberFormat(key === "fr" ? "fr-CA" : "en-CA", {
    style: "currency",
    currency: "CAD",
  });

  return (
    <section aria-labelledby="hundred-dollars" className="shell pt-16">
      <h2
        id="hundred-dollars"
        className="display text-[2.5rem] leading-none tracking-[-0.03em] sm:text-5xl"
      >
        <Trans>What $100 of public spending pays for</Trans>
      </h2>
      <p className="mt-4 max-w-[68ch] text-lg text-charcoal-900">
        <Trans>
          Federal, provincial, territorial and local governments together spent{" "}
          {totalText} in {year}, not counting Canada and Quebec Pension Plan
          benefits.
        </Trans>{" "}
        <a
          href={
            key === "fr"
              ? spending.sourceUrl.replace("/en/", "/fr/")
              : spending.sourceUrl
          }
          target="_blank"
          rel="noopener noreferrer"
          className="underline underline-offset-4 hover:text-primary"
        >
          <Trans>Source</Trans>
        </a>
      </p>
      <ol className="mt-8 border-t border-foreground">
        {spending.items.map((item) => (
          <li
            key={item.id}
            className="grid grid-cols-[5.5rem_minmax(0,1fr)] items-center gap-x-4 gap-y-2 border-b border-border py-3 md:grid-cols-[7rem_minmax(0,1fr)_minmax(0,1fr)_6.5rem]"
          >
            <span className="display text-2xl whitespace-nowrap sm:text-[1.75rem]">
              {cents.format((item.millions / total) * 100)}
            </span>
            <span>
              <span className="display block text-[17px]">
                {FUNCTION_TEXT[item.id].name[key]}
              </span>
              <span className="block text-[15px] leading-snug text-charcoal-700">
                {FUNCTION_TEXT[item.id].covers[key]}
              </span>
            </span>
            <span className="h-2.5 max-md:col-span-2">
              <span
                className="block h-full bg-primary"
                style={{ width: `${(item.millions / max) * 100}%` }}
              />
            </span>
            <span className="figures text-right text-[15px] text-charcoal-700 max-md:hidden">
              {formatBudgetAmount(item.millions / 1000, lang)}
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}
