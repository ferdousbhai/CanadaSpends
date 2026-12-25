import {
  getProvincialSlugs,
  getMunicipalitiesByProvince,
} from "./src/lib/jurisdictions";

const nextConfig = {
  compress: true,
  poweredByHeader: false,
  images: {
    formats: ["image/avif", "image/webp"],
  },
  transpilePackages: ["@buildcanada/charts"],
  pageExtensions: ["js", "jsx", "md", "mdx", "ts", "tsx"],
  experimental: {
    optimizePackageImports: [
      "lucide-react",
      "recharts",
      "d3-array",
      "d3-hierarchy",
      "d3-scale",
      "d3-selection",
      "d3-shape",
      "@radix-ui/react-accordion",
      "@radix-ui/react-dialog",
      "@radix-ui/react-dropdown-menu",
      "@radix-ui/react-hover-card",
      "@radix-ui/react-popover",
      "@radix-ui/react-select",
    ],
  },
  async redirects() {
    const redirects: Array<{
      source: string;
      destination: string;
      permanent: boolean;
    }> = [];

    const provinces = getProvincialSlugs();
    const municipalitiesByProvince = getMunicipalitiesByProvince();

    for (const locale of ["en", "fr"]) {
      redirects.push(
        {
          source: `/${locale}/tax-calculator`,
          destination: `/${locale}/tax-visualizer`,
          permanent: true,
        },
        {
          source: `/${locale}/first_nations`,
          destination: `/${locale}/first-nations`,
          permanent: true,
        },
        {
          source: `/${locale}/first_nations/:path*`,
          destination: `/${locale}/first-nations/:path*`,
          permanent: true,
        },
        {
          source: `/${locale}/spending`,
          destination: `/${locale}/federal/spending`,
          permanent: true,
        },
        {
          source: `/${locale}/spending/:path*`,
          destination: `/${locale}/federal/spending/:path*`,
          permanent: true,
        },
        {
          source: `/${locale}/budget`,
          destination: `/${locale}/federal/budget`,
          permanent: true,
        },
        {
          source: `/${locale}/spending-full-screen`,
          destination: `/${locale}/federal/spending-full-screen`,
          permanent: true,
        },
        {
          source: `/${locale}/budget-full-screen`,
          destination: `/${locale}/federal/budget-full-screen`,
          permanent: true,
        },
      );

      for (const province of provinces) {
        redirects.push(
          {
            source: `/${locale}/${province}`,
            destination: `/${locale}/provincial/${province}`,
            permanent: true,
          },
          {
            source: `/${locale}/${province}/:department*`,
            destination: `/${locale}/provincial/${province}/:department*`,
            permanent: true,
          },
        );
      }

      for (const { province, municipalities } of municipalitiesByProvince) {
        for (const municipality of municipalities) {
          redirects.push(
            {
              source: `/${locale}/${municipality.slug}`,
              destination: `/${locale}/municipal/${province}/${municipality.slug}`,
              permanent: true,
            },
            {
              source: `/${locale}/${municipality.slug}/:path*`,
              destination: `/${locale}/municipal/${province}/${municipality.slug}/:path*`,
              permanent: true,
            },
          );
        }
      }
    }

    return redirects;
  },
  async headers() {
    return [
      {
        source: "/:lang(en|fr)/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, s-maxage=3600, stale-while-revalidate=86400",
          },
        ],
      },
      {
        source: "/:path*.woff2",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, immutable",
          },
        ],
      },
      {
        source: "/:path*.(svg|png|webp|avif|jpg|jpeg|ico)",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, immutable",
          },
        ],
      },
    ];
  },
  async rewrites() {
    return [
      {
        source: "/ph/static/:path*",
        destination: "https://us-assets.i.posthog.com/static/:path*",
      },
      {
        source: "/ph/:path*",
        destination: "https://us.i.posthog.com/:path*",
      },
      {
        source: "/ph/decide",
        destination: "https://us.i.posthog.com/decide",
      },
    ];
  },
  skipTrailingSlashRedirect: true,
};

export default nextConfig;
