import { transformAsync } from "@babel/core";
import { cloudflare } from "@cloudflare/vite-plugin";
import { lingui } from "@lingui/vite-plugin";
import mdx from "@mdx-js/rollup";
import { workersCacheCdnAdapter } from "@vinext/cloudflare/cache/workers-cache-cdn-adapter";
import rehypeSlug from "rehype-slug";
import { defineConfig, type Plugin } from "vite";
import vinext from "vinext";
import contentBundle from "./src/lib/generated/content-bundle.json" with { type: "json" };

const LINGUI_MACRO_RE = /@lingui\/(?:react|core)\/macro/;

function linguiMacroPlugin(): Plugin {
  return {
    name: "lingui-macro-transform",
    enforce: "pre",
    async transform(code, id) {
      const cleanId = id.split("?")[0];
      if (!/\.(?:[cm]?[jt]sx?)$/.test(cleanId)) return null;
      if (cleanId.includes("/node_modules/")) return null;
      if (!LINGUI_MACRO_RE.test(code)) return null;

      const isTs = /\.m?tsx?$/.test(cleanId);
      const isJsx = /\.[jt]sx$/.test(cleanId);
      const parserPlugins: Array<"typescript" | "jsx"> = [];
      if (isTs) parserPlugins.push("typescript");
      if (isJsx) parserPlugins.push("jsx");

      const result = await transformAsync(code, {
        filename: cleanId,
        babelrc: false,
        configFile: false,
        sourceMaps: true,
        parserOpts: { plugins: parserPlugins },
        plugins: ["@lingui/babel-plugin-lingui-macro"],
      });

      if (!result?.code) return null;
      return {
        code: result.code,
        map: result.map ?? null,
      };
    },
  };
}

export const vinextConfig = {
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
        for (const slug of municipalities) {
          redirects.push(
            {
              source: `/${locale}/${slug}`,
              destination: `/${locale}/municipal/${province}/${slug}`,
              permanent: true,
            },
            {
              source: `/${locale}/${slug}/:path*`,
              destination: `/${locale}/municipal/${province}/${slug}/:path*`,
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

export default defineConfig({
  plugins: [
    linguiMacroPlugin(),
    lingui(),
    {
      enforce: "pre",
      ...mdx({ rehypePlugins: [rehypeSlug] }),
    },
    vinext({
      nextConfig: vinextConfig,
      cache: { cdn: workersCacheCdnAdapter() },
    }),
    cloudflare({
      viteEnvironment: {
        name: "rsc",
        childEnvironments: ["ssr"],
      },
    }),
  ],
});
