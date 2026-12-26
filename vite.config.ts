import { transformAsync } from "@babel/core";
import { cloudflare } from "@cloudflare/vite-plugin";
import { lingui } from "@lingui/vite-plugin";
import mdx from "@mdx-js/rollup";
import { workersCacheCdnAdapter } from "@vinext/cloudflare/cache/workers-cache-cdn-adapter";
import rehypeSlug from "rehype-slug";
import { defineConfig, type Plugin } from "vite";
import vinext from "vinext";
import { routingConfig } from "./src/lib/routingConfig";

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
        map: result.map
          ? {
              ...result.map,
              names: [...result.map.names],
              sources: [...result.map.sources],
              sourcesContent: result.map.sourcesContent
                ? [...result.map.sourcesContent]
                : undefined,
            }
          : null,
      };
    },
  };
}

export default defineConfig({
  plugins: [
    linguiMacroPlugin(),
    lingui(),
    {
      enforce: "pre",
      ...mdx({ rehypePlugins: [rehypeSlug] }),
    },
    vinext({
      nextConfig: routingConfig,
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
