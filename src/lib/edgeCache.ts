/**
 * Translate a shared `s-maxage` policy into Cloudflare's edge-only header.
 *
 * Workers Cache ignores `stale-while-revalidate` when `s-maxage` is present, and
 * stores responses that have no Cache-Control at all. So the edge gets
 * `max-age`, browsers revalidate, and anything unlabelled or failing is not
 * stored.
 */
export function applyEdgeCachePolicy(response: Response): Response {
  const policy = response.headers.get("Cache-Control");
  const sharedAge = policy?.match(/\bs-maxage=(\d+)/)?.[1];
  const cacheable = response.status < 400;
  if (policy && cacheable && !sharedAge) return response;

  const result = new Response(response.body, response);
  if (!policy || !cacheable) {
    result.headers.set("Cache-Control", "no-store");
    return result;
  }

  const stale = policy.match(/\bstale-while-revalidate=\d+/)?.[0];
  const browserAge = policy.match(/(?:^|[\s,])max-age=(\d+)/)?.[1];
  result.headers.set(
    "Cloudflare-CDN-Cache-Control",
    ["public", `max-age=${sharedAge}`, stale].filter(Boolean).join(", "),
  );
  result.headers.set(
    "Cache-Control",
    browserAge
      ? `public, max-age=${browserAge}`
      : "public, max-age=0, must-revalidate",
  );
  return result;
}
