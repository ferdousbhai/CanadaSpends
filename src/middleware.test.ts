import { describe, expect, it } from "vitest";
import sitemap from "./app/sitemap";
import { routingConfig } from "./lib/routingConfig";
import { generateHreflangAlternates } from "./lib/utils";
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
      expect(rule.destination).toMatch(
        /^(?:\/(?:en|fr)\/|https:\/\/fnp-ppn\.aadnc-aandc\.gc\.ca\/)/,
      );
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

  it("sets global security headers and frame-ancestors 'self' while leaving OG and webmanifest Cache-Control untouched", async () => {
    const headers = await routingConfig.headers();
    const globalRule = headers.find((h) => h.source === "/:path*");
    expect(globalRule).toBeDefined();
    const globalMap = new Map(globalRule!.headers.map((h) => [h.key, h.value]));
    expect(globalMap.get("X-Content-Type-Options")).toBe("nosniff");
    expect(globalMap.get("Referrer-Policy")).toBe(
      "strict-origin-when-cross-origin",
    );
    expect(globalMap.get("Permissions-Policy")).toBe(
      "camera=(), microphone=(), geolocation=()",
    );
    const csp = globalMap.get("Content-Security-Policy");
    expect(csp).toContain("script-src 'self' 'unsafe-inline';");
    expect(csp).toContain("frame-ancestors 'self'");

    // Embed override must come AFTER the global rule so last-match-wins keeps embeds embeddable
    const globalIdx = headers.findIndex((h) => h.source === "/:path*");
    const embedIdx = headers.findIndex((h) => h.source.includes("/embed/"));
    expect(embedIdx).toBeGreaterThan(globalIdx);

    // Catch-all localized Cache-Control rule must exclude /og/*, /tax/simulator/og, and /site.webmanifest
    const cacheRule = headers.find((h) =>
      h.source.startsWith("/:lang(en|fr)/:path("),
    );
    expect(cacheRule).toBeDefined();
    expect(cacheRule!.source).toContain("og");
    expect(cacheRule!.source).toContain("tax/simulator/og");
    expect(cacheRule!.source).toContain("site\\.webmanifest");

    // Live-database pages get a short lifetime, after the general rule so it wins
    const liveIdx = headers.findIndex((h) =>
      h.source.endsWith("/search/:path*"),
    );
    expect(liveIdx).toBeGreaterThan(headers.indexOf(cacheRule!));
    expect(headers[liveIdx].headers[0].value).toContain("s-maxage=300");
  });

  it("redirects cut routes cleanly", async () => {
    const redirects = await routingConfig.redirects();
    const bySource = new Map(redirects.map((r) => [r.source, r.destination]));
    expect(bySource.get("/en/articles")).toBe("/en/federal/spending");
    expect(bySource.get("/fr/articles/:path*")).toBe("/fr/federal/spending");
    expect(bySource.get("/en/federal/budget")).toBe("/en/federal/spending");
    expect(bySource.get("/en/federal/budget-full-screen")).toBe(
      "/en/federal/spending",
    );
    expect(bySource.get("/en/contact")).toBe("/en/about");
    expect(bySource.get("/en/whistleblowers")).toBe("/en/about#whistleblowers");
    // Legacy province paths preserve valid 4-digit years and avoid 404 on old department slugs
    expect(bySource.get("/en/ontario/:year(\\d{4})")).toBe(
      "/en/provincial/ontario/:year",
    );
    expect(bySource.get("/en/ontario/:path*")).toBe("/en/provincial/ontario");
  });
});

describe("generateHreflangAlternates & sitemap", () => {
  it("normalizes explicit paths cleanly without broken import.meta.url inference", () => {
    expect(generateHreflangAlternates("en", "")).toEqual({
      canonical: "https://canadaspends.com/en",
      languages: {
        en: "https://canadaspends.com/en",
        fr: "https://canadaspends.com/fr",
      },
    });
    expect(generateHreflangAlternates("fr", "about/")).toEqual({
      canonical: "https://canadaspends.com/fr/about",
      languages: {
        en: "https://canadaspends.com/en/about",
        fr: "https://canadaspends.com/fr/about",
      },
    });
    expect(
      generateHreflangAlternates("en", "/search/[database]/[id]", {
        database: "transfers",
        id: "a/b?c",
      }),
    ).toEqual({
      canonical: "https://canadaspends.com/en/search/transfers/a%2Fb%3Fc",
      languages: {
        en: "https://canadaspends.com/en/search/transfers/a%2Fb%3Fc",
        fr: "https://canadaspends.com/fr/search/transfers/a%2Fb%3Fc",
      },
    });
  });

  it("emits all 14 federal department pages, drops cut routes, and emits only canonical year URLs", () => {
    const entries = sitemap();
    const urls = new Set(entries.map((e) => e.url));

    // Cut routes removed
    expect(urls.has("https://canadaspends.com/en/articles")).toBe(false);
    expect(urls.has("https://canadaspends.com/en/federal/budget")).toBe(false);
    expect(urls.has("https://canadaspends.com/en/contact")).toBe(false);
    expect(urls.has("https://canadaspends.com/en/whistleblowers")).toBe(false);

    // 14 federal departments present in both en and fr
    const enDepts = entries.filter((e) =>
      /^https:\/\/canadaspends\.com\/en\/federal\/spending\/[^/]+$/.test(e.url),
    );
    const frDepts = entries.filter((e) =>
      /^https:\/\/canadaspends\.com\/fr\/federal\/spending\/[^/]+$/.test(e.url),
    );
    expect(enDepts).toHaveLength(14);
    expect(frDepts).toHaveLength(14);

    // No non-canonical bare provincial or municipal URLs
    expect(urls.has("https://canadaspends.com/en/provincial/ontario")).toBe(
      false,
    );
    expect(
      urls.has("https://canadaspends.com/en/provincial/ontario/2025"),
    ).toBe(true);
    expect(
      urls.has("https://canadaspends.com/en/municipal/ontario/toronto"),
    ).toBe(false);
    expect(
      urls.has("https://canadaspends.com/en/municipal/ontario/toronto/2024"),
    ).toBe(true);
  });
});
