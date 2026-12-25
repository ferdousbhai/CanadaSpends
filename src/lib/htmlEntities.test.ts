import { describe, expect, it } from "vitest";
import { decodeHtmlEntities } from "./htmlEntities";

describe("decodeHtmlEntities", () => {
  it("decodes all-caps French accented entities from Typesense records", () => {
    expect(decodeHtmlEntities("UNIVERSIT&EACUTE; LAVAL")).toBe(
      "UNIVERSITÉ LAVAL",
    );
    expect(decodeHtmlEntities("MONTR&EACUTE;AL, QU&EACUTE;BEC")).toBe(
      "MONTRÉAL, QUÉBEC",
    );
    expect(decodeHtmlEntities("FRAN&CCEDIL;AIS")).toBe("FRANÇAIS");
  });

  it("preserves lowercase and title-case accented entities", () => {
    expect(decodeHtmlEntities("Universit&eacute; de Sherbrooke")).toBe(
      "Université de Sherbrooke",
    );
    expect(decodeHtmlEntities("&Eacute;cole Polytechnique")).toBe(
      "École Polytechnique",
    );
    expect(decodeHtmlEntities("H&ocirc;pital Sainte-Justine")).toBe(
      "Hôpital Sainte-Justine",
    );
    expect(decodeHtmlEntities("&OElig;uvre et c&oelig;ur")).toBe(
      "Œuvre et cœur",
    );
  });

  it("decodes standard XML, numeric decimal, and hex entities", () => {
    expect(decodeHtmlEntities("McKinsey &amp; Company")).toBe(
      "McKinsey & Company",
    );
    expect(decodeHtmlEntities("L&#39;Agence &quot;Test&quot;")).toBe(
      'L\'Agence "Test"',
    );
    expect(decodeHtmlEntities("&#xC9;cole &apos;A&apos;")).toBe("École 'A'");
    expect(decodeHtmlEntities("A&nbsp;B")).toBe("A B");
  });

  it("returns unknown entities and nullish values safely", () => {
    expect(decodeHtmlEntities("keep &notanentity; intact")).toBe(
      "keep &notanentity; intact",
    );
    expect(decodeHtmlEntities("bad &#999999999; code")).toBe(
      "bad &#999999999; code",
    );
    expect(decodeHtmlEntities("")).toBe("");
    expect(decodeHtmlEntities(null)).toBe("");
    expect(decodeHtmlEntities(undefined)).toBe("");
    expect(decodeHtmlEntities("Plain text without entities")).toBe(
      "Plain text without entities",
    );
  });
});
