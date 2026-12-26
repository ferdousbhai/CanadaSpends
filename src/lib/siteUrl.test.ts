import { describe, expect, it } from "vitest";
import { BASE_URL } from "./constants";
import { resolveOriginFromHeaders, resolveOriginFromRequest } from "./siteUrl";

describe("siteUrl cache-poisoning protection", () => {
  it("allows known production hosts and forces https", () => {
    for (const host of [
      "canadaspends.com",
      "www.canadaspends.com",
      "canadaspends.ferdousbhai.com",
    ]) {
      expect(
        resolveOriginFromHeaders(
          new Headers({
            "x-forwarded-host": host,
            "x-forwarded-proto": "https",
          }),
        ),
      ).toBe(`https://${host}`);

      // Even if a client sends http or javascript proto, production stays https
      expect(
        resolveOriginFromHeaders(
          new Headers({
            "x-forwarded-host": host,
            "x-forwarded-proto": "http",
          }),
        ),
      ).toBe(`https://${host}`);

      expect(
        resolveOriginFromHeaders(
          new Headers({
            "x-forwarded-host": host,
            "x-forwarded-proto": "javascript",
          }),
        ),
      ).toBe(`https://${host}`);
    }
  });

  it("allows localhost and 127.0.0.1 with ports and clamps protocol to http/https", () => {
    expect(
      resolveOriginFromRequest(new Request("http://localhost:3001/llms.txt")),
    ).toBe("http://localhost:3001");

    expect(
      resolveOriginFromHeaders(
        new Headers({
          host: "127.0.0.1:4173",
          "x-forwarded-proto": "javascript",
        }),
      ),
    ).toBe("http://127.0.0.1:4173");

    expect(
      resolveOriginFromHeaders(
        new Headers({
          host: "localhost:3001",
          "x-forwarded-proto": "https",
        }),
      ),
    ).toBe("https://localhost:3001");
  });

  it("rejects spoofed X-Forwarded-Host and X-Forwarded-Proto headers", () => {
    const poisonedReq = new Request("https://canadaspends.com/llms.txt", {
      headers: {
        "x-forwarded-host": "evil.example",
        "x-forwarded-proto": "javascript",
      },
    });
    expect(resolveOriginFromRequest(poisonedReq)).toBe(BASE_URL);

    const poisonedHeaders = new Headers({
      "x-forwarded-host": "evil.example",
      "x-forwarded-proto": "javascript",
    });
    expect(resolveOriginFromHeaders(poisonedHeaders)).toBe(BASE_URL);

    // Rejects lookalike suffixes, userinfo tricks, path tricks, and prod ports
    for (const badHost of [
      "evil.example",
      "canadaspends.com.evil.example",
      "canadaspends.com@evil.example",
      "evil.example/canadaspends.com",
      "canadaspends.com:8443",
      "evil.example, canadaspends.com",
    ]) {
      expect(
        resolveOriginFromHeaders(
          new Headers({
            "x-forwarded-host": badHost,
            "x-forwarded-proto": "https",
          }),
        ),
      ).toBe(BASE_URL);
    }
  });
});
