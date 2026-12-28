import { describe, expect, it } from "vitest";
import { applyEdgeCachePolicy } from "./edgeCache";

function apply(cacheControl: string | null, status = 200) {
  const headers = new Headers({ "X-Kept": "yes" });
  if (cacheControl) headers.set("Cache-Control", cacheControl);
  const { headers: out } = applyEdgeCachePolicy(
    new Response(null, { status, headers }),
  );
  expect(out.get("X-Kept")).toBe("yes");
  return [out.get("Cache-Control"), out.get("Cloudflare-CDN-Cache-Control")];
}

describe("applyEdgeCachePolicy", () => {
  it("caches shared pages at the edge while browsers revalidate", () => {
    expect(
      apply("public, s-maxage=3600, stale-while-revalidate=86400"),
    ).toEqual([
      "public, max-age=0, must-revalidate",
      "public, max-age=3600, stale-while-revalidate=86400",
    ]);
  });

  it("keeps an explicit browser lifetime", () => {
    expect(apply("public, max-age=3600, s-maxage=86400")).toEqual([
      "public, max-age=3600",
      "public, max-age=86400",
    ]);
  });

  it("never stores errors or unlabelled responses", () => {
    expect(apply("public, s-maxage=3600", 500)).toEqual(["no-store", null]);
    expect(apply("public, s-maxage=3600", 404)).toEqual(["no-store", null]);
    expect(apply(null)).toEqual(["no-store", null]);
    expect(apply(null, 307)).toEqual(["no-store", null]);
  });

  it("leaves other explicit policies alone", () => {
    expect(apply("no-store")).toEqual(["no-store", null]);
    expect(apply("public, max-age=31536000, immutable")).toEqual([
      "public, max-age=31536000, immutable",
      null,
    ]);
  });
});
