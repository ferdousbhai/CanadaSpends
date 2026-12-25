import contentBundle from "@/lib/generated/content-bundle.json";

const MANIFEST_BODY = JSON.stringify(contentBundle.webmanifest);

export function GET() {
  return new Response(MANIFEST_BODY, {
    headers: {
      "content-type": "application/manifest+json",
      // Cache aggressively – the manifest changes rarely.
      "cache-control": "public, max-age=31536000, immutable",
    },
  });
}
