"use client";

import {
  useCurrentRefinements,
  useClearRefinements,
} from "react-instantsearch";

// Define attribute labels here as they are closely tied to this component
const attributeLabels: Record<string, string> = {
  fiscal_year: "Fiscal Year",
  payer: "Department",
  award_type: "Type",
  province: "Province",
  country: "Country",
  program: "Program",
  recipient: "Recipient",
};

// --- IndividualRefinementChips Component ---
export function IndividualRefinementChips() {
  const { items, refine } = useCurrentRefinements();
  const { canRefine: canClear, refine: clearAllRefinements } =
    useClearRefinements();

  const allRefinements = items.flatMap((item) =>
    item.refinements.map((refinement) => {
      // Extract attribute label using the constant defined above
      const attributeLabel = attributeLabels[item.attribute] || item.attribute;
      return {
        ...refinement,
        attribute: item.attribute, // Ensure original attribute is preserved if needed
        attributeLabel: attributeLabel,
      };
    }),
  );

  if (allRefinements.length === 0) {
    return null;
  }

  return (
    <div className="my-3 flex flex-wrap items-center gap-2">
      {allRefinements.map(
        (
          refinement: any, // Keep `any` for now or refine if possible
        ) => (
          <div
            key={`${refinement.attribute}-${refinement.value}`}
            className="flex items-center border border-border px-2.5 py-1 text-[13px]"
          >
            <span className="mr-1 text-charcoal-700">
              {refinement.attributeLabel}:
            </span>
            <span className="mr-1.5">{refinement.label}</span>
            <button
              onClick={() => refine(refinement)} // Pass the whole refinement object back to refine
              className="ml-1 cursor-pointer leading-none text-charcoal-700 hover:text-foreground"
              aria-label={`Remove ${refinement.label}`}
            >
              &times;
            </button>
          </div>
        ),
      )}
      {canClear && (
        <button
          onClick={clearAllRefinements}
          className="cursor-pointer text-[13px] text-primary underline"
        >
          Clear all
        </button>
      )}
    </div>
  );
}
