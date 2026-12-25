"use client";

import {
  useCurrentRefinements,
  useClearRefinements,
} from "react-instantsearch";
import { Trans, useLingui } from "@lingui/react/macro";
import { decodeHtmlEntities } from "@/lib/htmlEntities";

// --- IndividualRefinementChips Component ---
export function IndividualRefinementChips() {
  const { t } = useLingui();
  const { items, refine } = useCurrentRefinements();
  const { canRefine: canClear, refine: clearAllRefinements } =
    useClearRefinements();

  const attributeLabels: Record<string, string> = {
    fiscal_year: t`Fiscal Year`,
    payer: t`Department`,
    award_type: t`Type`,
    province: t`Province`,
    country: t`Country`,
    program: t`Program`,
    recipient: t`Recipient`,
  };

  const allRefinements = items.flatMap((item) =>
    item.refinements.map((refinement) => {
      const attributeLabel = attributeLabels[item.attribute] || item.attribute;
      return {
        ...refinement,
        attribute: item.attribute,
        attributeLabel,
        displayLabel: decodeHtmlEntities(refinement.label),
      };
    }),
  );

  if (allRefinements.length === 0) {
    return null;
  }

  return (
    <div className="my-3 flex flex-wrap items-center gap-2">
      {allRefinements.map((refinement) => (
        <div
          key={`${refinement.attribute}-${refinement.value}`}
          className="flex items-center border border-border px-2.5 py-1 text-[13px]"
        >
          <span className="mr-1 text-charcoal-700">
            {refinement.attributeLabel}:
          </span>
          <span className="mr-1.5">{refinement.displayLabel}</span>
          <button
            onClick={() => refine(refinement)}
            className="ml-1 cursor-pointer leading-none text-charcoal-700 hover:text-foreground"
            aria-label={t`Remove ${refinement.displayLabel}`}
          >
            &times;
          </button>
        </div>
      ))}
      {canClear && (
        <button
          onClick={clearAllRefinements}
          className="cursor-pointer text-[13px] text-primary underline"
        >
          <Trans>Clear all</Trans>
        </button>
      )}
    </div>
  );
}
