import {
  DISPLAY_FONT_BASE64,
  LOGO_SVG_DATA_URL,
  MONO_FONT_BASE64,
  SERIF_FONT_BASE64,
} from "@/lib/generated/og-assets";

export interface OgAssets {
  fonts: Array<{ name: string; data: ArrayBuffer; weight: 400 | 500 }>;
  logoDark: string;
  logoLight: string;
}

function decodeBase64(b64: string): ArrayBuffer {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

function invertLogoToLight(dataUrl: string): string {
  const prefix = "data:image/svg+xml;base64,";
  if (!dataUrl.startsWith(prefix)) return dataUrl;
  const svg = atob(dataUrl.slice(prefix.length));
  const lightSvg = svg.replace(/#272727/gi, "#f6ece3");
  return `${prefix}${btoa(lightSvg)}`;
}

let cachedAssets: OgAssets | null = null;

export function loadOgAssets(): OgAssets {
  if (!cachedAssets) {
    cachedAssets = {
      fonts: [
        {
          name: "Display",
          data: decodeBase64(DISPLAY_FONT_BASE64),
          weight: 500,
        },
        { name: "Serif", data: decodeBase64(SERIF_FONT_BASE64), weight: 400 },
        { name: "Mono", data: decodeBase64(MONO_FONT_BASE64), weight: 400 },
      ],
      logoDark: LOGO_SVG_DATA_URL,
      logoLight: invertLogoToLight(LOGO_SVG_DATA_URL),
    };
  }
  return cachedAssets;
}

export const OG_IMAGE_HEADERS = {
  "Cache-Control":
    "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800",
} as const;

export function buildOgHeaders(downloadFilename?: string | null): HeadersInit {
  if (!downloadFilename) return { ...OG_IMAGE_HEADERS };
  const safeName = downloadFilename.replace(/[^a-z0-9._-]/gi, "-");
  return {
    ...OG_IMAGE_HEADERS,
    "Content-Disposition": `attachment; filename="${safeName}"`,
  };
}
