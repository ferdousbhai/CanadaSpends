// Lightweight zero-dependency HTML entity decoder for upstream federal datasets
// (e.g. Typesense / Open Canada records containing "&EACUTE;", "&amp;", "&#39;").

const NAMED_ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  ndash: "-",
  mdash: "-",
  lsquo: "'",
  rsquo: "'",
  ldquo: '"',
  rdquo: '"',
  laquo: "\u00ab",
  raquo: "\u00bb",
  hellip: "\u2026",
  middot: "\u00b7",
  bull: "\u2022",
  copy: "\u00a9",
  reg: "\u00ae",
  trade: "\u2122",
  deg: "\u00b0",
  // French & Latin-1 lowercase
  agrave: "\u00e0",
  aacute: "\u00e1",
  acirc: "\u00e2",
  atilde: "\u00e3",
  auml: "\u00e4",
  aring: "\u00e5",
  aelig: "\u00e6",
  ccedil: "\u00e7",
  egrave: "\u00e8",
  eacute: "\u00e9",
  ecirc: "\u00ea",
  euml: "\u00eb",
  igrave: "\u00ec",
  iacute: "\u00ed",
  icirc: "\u00ee",
  iuml: "\u00ef",
  ntilde: "\u00f1",
  ograve: "\u00f2",
  oacute: "\u00f3",
  ocirc: "\u00f4",
  otilde: "\u00f5",
  ouml: "\u00f6",
  oelig: "\u0153",
  ugrave: "\u00f9",
  uacute: "\u00fa",
  ucirc: "\u00fb",
  uuml: "\u00fc",
  yacute: "\u00fd",
  yuml: "\u00ff",
  // French & Latin-1 uppercase
  Agrave: "\u00c0",
  Aacute: "\u00c1",
  Acirc: "\u00c2",
  Atilde: "\u00c3",
  Auml: "\u00c4",
  Aring: "\u00c5",
  AElig: "\u00c6",
  Ccedil: "\u00c7",
  Egrave: "\u00c8",
  Eacute: "\u00c9",
  Ecirc: "\u00ca",
  Euml: "\u00cb",
  Igrave: "\u00cc",
  Iacute: "\u00cd",
  Icirc: "\u00ce",
  Iuml: "\u00cf",
  Ntilde: "\u00d1",
  Ograve: "\u00d2",
  Oacute: "\u00d3",
  Ocirc: "\u00d4",
  Otilde: "\u00d5",
  Ouml: "\u00d6",
  OElig: "\u0152",
  Ugrave: "\u00d9",
  Uacute: "\u00da",
  Ucirc: "\u00db",
  Uuml: "\u00dc",
  Yacute: "\u00dd",
  Yuml: "\u0178",
};

const ENTITY_PATTERN = /&(?:#x([0-9a-fA-F]+)|#(\d+)|([a-zA-Z]+));/g;

function decodeCodePoint(codePoint: number): string | null {
  if (
    !Number.isInteger(codePoint) ||
    codePoint <= 0 ||
    codePoint > 0x10ffff ||
    (codePoint >= 0xd800 && codePoint <= 0xdfff)
  ) {
    return null;
  }
  return String.fromCodePoint(codePoint);
}

/**
 * Decodes HTML named and numeric character references in display strings.
 * Handles all-caps entities produced when upstream datasets uppercase encoded
 * text (e.g. "UNIVERSIT&EACUTE; LAVAL" -> "UNIVERSITÉ LAVAL").
 */
export function decodeHtmlEntities(input: string | null | undefined): string {
  if (!input || !input.includes("&")) {
    return input ?? "";
  }

  return input.replace(
    ENTITY_PATTERN,
    (match, hex?: string, dec?: string, name?: string) => {
      if (hex) {
        return decodeCodePoint(Number.parseInt(hex, 16)) ?? match;
      }
      if (dec) {
        return decodeCodePoint(Number.parseInt(dec, 10)) ?? match;
      }
      if (name) {
        const direct = NAMED_ENTITIES[name];
        if (direct !== undefined) {
          return direct;
        }
        const lower = name.toLowerCase();
        const fallback = NAMED_ENTITIES[lower];
        if (fallback !== undefined) {
          // Upstream datasets sometimes uppercase entire recipient names after
          // HTML-encoding, turning "&eacute;" into "&EACUTE;".
          return name === name.toUpperCase()
            ? fallback.toUpperCase()
            : fallback;
        }
      }
      return match;
    },
  );
}
