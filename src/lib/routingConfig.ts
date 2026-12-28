import contentBundle from "./generated/content-bundle.json" with { type: "json" };

/** Inline scripts stay allowed: a nonce cannot be reused across cached pages. */
function contentSecurityPolicy(frameAncestors: string): string {
  return [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "connect-src 'self' https://search.canadasbuilding.com",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    `frame-ancestors ${frameAncestors}`,
  ].join("; ");
}

export const routingConfig = {
  async redirects() {
    const redirects: Array<{
      source: string;
      destination: string;
      permanent: boolean;
    }> = [];

    const provinces = Object.keys(
      contentBundle.staticData.structure.provincial,
    );
    const municipalitiesByProvince = Object.entries(
      contentBundle.staticData.structure.municipal,
    ).map(([province, entries]) => ({
      province,
      municipalities: Object.keys(entries),
    }));

    for (const locale of ["en", "fr"]) {
      redirects.push(
        {
          source: `/${locale}/tax-calculator`,
          destination: `/${locale}/tax-visualizer`,
          permanent: true,
        },
        // Removed section: send old links to the official filings.
        ...["first-nations", "first_nations"].map((section) => ({
          source: `/${locale}/${section}/:path*`,
          destination: `https://fnp-ppn.aadnc-aandc.gc.ca/fnp/Main/Search/SearchFF.aspx?lang=${locale === "fr" ? "fra" : "eng"}`,
          permanent: false,
        })),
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
          destination: `/${locale}/federal/spending`,
          permanent: true,
        },
        {
          source: `/${locale}/federal/budget`,
          destination: `/${locale}/federal/spending`,
          permanent: true,
        },
        {
          source: `/${locale}/spending-full-screen`,
          destination: `/${locale}/federal/spending-full-screen`,
          permanent: true,
        },
        {
          source: `/${locale}/budget-full-screen`,
          destination: `/${locale}/federal/spending`,
          permanent: true,
        },
        {
          source: `/${locale}/federal/budget-full-screen`,
          destination: `/${locale}/federal/spending`,
          permanent: true,
        },
        {
          source: `/${locale}/articles`,
          destination: `/${locale}/federal/spending`,
          permanent: true,
        },
        {
          source: `/${locale}/articles/:path*`,
          destination: `/${locale}/federal/spending`,
          permanent: true,
        },
        {
          source: `/${locale}/contact`,
          destination: `/${locale}/about`,
          permanent: true,
        },
        {
          source: `/${locale}/whistleblowers`,
          destination: `/${locale}/about#whistleblowers`,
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
            source: `/${locale}/${province}/:year(\\d{4})`,
            destination: `/${locale}/provincial/${province}/:year`,
            permanent: true,
          },
          {
            source: `/${locale}/${province}/:year(\\d{4})/:path*`,
            destination: `/${locale}/provincial/${province}/:year/:path*`,
            permanent: true,
          },
          {
            source: `/${locale}/${province}/:path*`,
            destination: `/${locale}/provincial/${province}`,
            permanent: true,
          },
        );
      }

      for (const { province, municipalities } of municipalitiesByProvince) {
        for (const slug of municipalities) {
          redirects.push(
            {
              source: `/${locale}/${slug}`,
              destination: `/${locale}/municipal/${province}/${slug}`,
              permanent: true,
            },
            {
              source: `/${locale}/${slug}/:year(\\d{4})`,
              destination: `/${locale}/municipal/${province}/${slug}/:year`,
              permanent: true,
            },
            {
              source: `/${locale}/${slug}/:year(\\d{4})/:path*`,
              destination: `/${locale}/municipal/${province}/${slug}/:year/:path*`,
              permanent: true,
            },
            {
              source: `/${locale}/${slug}/:path*`,
              destination: `/${locale}/municipal/${province}/${slug}`,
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
        source: "/:path*",
        headers: [
          {
            key: "X-Content-Type-Options",
            value: "nosniff",
          },
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
          {
            key: "Content-Security-Policy",
            value: contentSecurityPolicy("'self'"),
          },
        ],
      },
      {
        source: "/:lang(en|fr)",
        headers: [
          {
            key: "Cache-Control",
            value: "public, s-maxage=3600, stale-while-revalidate=86400",
          },
        ],
      },
      {
        source:
          "/:lang(en|fr)/:path((?!og(?:/|$)|tax/simulator/og(?:/|$)|site\\.webmanifest$).*)",
        headers: [
          {
            key: "Cache-Control",
            value: "public, s-maxage=3600, stale-while-revalidate=86400",
          },
        ],
      },
      {
        // Search reads a live database, so an outage page must not linger.
        source: "/:lang(en|fr)/search/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, s-maxage=300, stale-while-revalidate=86400",
          },
        ],
      },
      {
        source: "/:lang(en|fr)/embed/:path*",
        headers: [
          {
            key: "Content-Security-Policy",
            value: contentSecurityPolicy("*"),
          },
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
            value: "public, max-age=86400",
          },
        ],
      },
    ];
  },
  skipTrailingSlashRedirect: true,
};
