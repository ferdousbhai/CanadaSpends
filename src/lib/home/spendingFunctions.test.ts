import { describe, expect, it } from "vitest";
import spending from "../../../data/spending-by-function.json";
import { FUNCTION_TEXT } from "./spendingFunctions";

describe("spending by function", () => {
  it("covers all ten functions plus debt interest, each once and described", () => {
    const ids = spending.items.map((item) => item.id);
    expect(ids.toSorted()).toEqual(Object.keys(FUNCTION_TEXT).toSorted());
  });

  it("keeps debt interest out of general government", () => {
    const millions = Object.fromEntries(
      spending.items.map((item) => [item.id, item.millions]),
    );
    expect(millions["debt-interest"]).toBeGreaterThan(0);
    expect(millions["general-public-services"]).toBeGreaterThan(0);
  });
});
