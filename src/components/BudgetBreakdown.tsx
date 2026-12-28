import type { SankeyNode } from "@/components/Sankey/SankeyChartD3";
import { formatBudgetAmount, formatPerPerson, formatShare } from "@/lib/format";
import { foldCategories } from "@/lib/home/budgetView";
import { cn } from "@/lib/utils";
import { Trans } from "@lingui/react/macro";

function sumAmounts(node: SankeyNode): number {
  return node.children?.length
    ? node.children.reduce((total, child) => total + sumAmounts(child), 0)
    : (node.amount ?? 0);
}

interface BudgetBreakdownProps {
  title: React.ReactNode;
  root: SankeyNode;
  totalBillions: number;
  population: number | null;
  lang: string;
  /** Matches the revenue and spending sides of the Sankey chart. */
  tone: "spending" | "revenue";
}

/**
 * One side of a budget as ranked bars, for screens too narrow for the Sankey
 * chart. Expects node names that are already localized.
 */
export function BudgetBreakdown({
  title,
  root,
  totalBillions,
  population,
  lang,
  tone,
}: BudgetBreakdownProps) {
  const lines = foldCategories(
    (root.children ?? []).map((node) => ({
      name: node.displayName || node.name || "",
      amountBillions: sumAmounts(node),
    })),
    totalBillions,
  );
  const max = Math.max(...lines.map((line) => line.amountBillions));

  return (
    <div>
      <div className="flex items-baseline justify-between gap-4 border-b border-foreground pb-2">
        <h3 className="text-xl font-medium">{title}</h3>
        <span className="figures text-[17px]">
          {formatBudgetAmount(totalBillions, lang)}
        </span>
      </div>
      <ul>
        {lines.map((line) => (
          <li
            key={line.name}
            className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-1 border-b border-border py-3"
          >
            <span className="leading-snug">
              {line.foldedCount ? (
                <Trans>{line.foldedCount} others, net</Trans>
              ) : (
                line.name
              )}
            </span>
            <span className="figures text-right text-[15px]">
              {formatBudgetAmount(line.amountBillions, lang)}
            </span>
            <span className="col-span-2 h-2">
              <span
                className={cn(
                  "block h-full min-w-px",
                  tone === "spending" ? "bg-primary" : "bg-lake-700",
                )}
                style={{ width: `${(line.amountBillions / max) * 100}%` }}
              />
            </span>
            <span className="figures col-span-2 flex justify-between text-[13px] text-charcoal-700">
              <span>
                {formatShare((line.amountBillions / totalBillions) * 100, lang)}
              </span>
              {population !== null && (
                <span>
                  <Trans>
                    {formatPerPerson(
                      (line.amountBillions * 1e9) / population,
                      lang,
                    )}{" "}
                    each
                  </Trans>
                </span>
              )}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
