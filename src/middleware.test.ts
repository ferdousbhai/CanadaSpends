import { describe, expect, it } from "vitest";
import { routingConfig } from "./lib/routingConfig";
import { pickLocaleFromHeader } from "./middleware";

describe("pickLocaleFromHeader", () => {
  it("defaults to en when header is missing or empty", () => {
    expect(pickLocaleFromHeader(undefined)).toBe("en");
    expect(pickLocaleFromHeader(null)).toBe("en");
    expect(pickLocaleFromHeader("")).toBe("en");
  });

  it("matches regional variants like fr-CA and en-CA", () => {
    expect(pickLocaleFromHeader("fr-CA,fr;q=0.9,en;q=0.8")).toBe("fr");
    expect(pickLocaleFromHeader("en-CA,en;q=0.9,fr;q=0.8")).toBe("en");
  });

  it("respects q-value weights and ignores q=0 entries", () => {
    expect(pickLocaleFromHeader("de-DE;q=0.9, en-US;q=0.4, fr-FR;q=0.8")).toBe(
      "fr",
    );
    expect(pickLocaleFromHeader("fr;q=0, en;q=0.5")).toBe("en");
  });

  it("falls back to first supported locale when no tag matches", () => {
    expect(pickLocaleFromHeader("es-MX,ja;q=0.8")).toBe("en");
  });
});

describe("routingConfig.redirects", () => {
  it("scopes all locale redirects strictly to /en and /fr so unlocalized paths never double-prefix", async () => {
    const redirects = await routingConfig.redirects();
    expect(redirects.length).toBeGreaterThan(0);
    for (const rule of redirects) {
      expect(rule.source).toMatch(/^\/(?:en|fr)\//);
      expect(rule.destination).toMatch(/^\/(?:en|fr)\//);
    }
  });

  it("allows iframe embedding on embed routes via frame-ancestors *", async () => {
    const headers = await routingConfig.headers();
    const embedRule = headers.find((h) => h.source.includes("/embed/"));
    expect(embedRule).toBeDefined();
    expect(
      embedRule?.headers.some(
        (h) =>
          h.key === "Content-Security-Policy" &&
          h.value.includes("frame-ancestors *"),
      ),
    ).toBe(true);
  });
});
