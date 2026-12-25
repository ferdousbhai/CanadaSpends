import { bindings, defineConfig, defineWorker } from "cf/config";
import { createWorkersCacheConfig } from "@vinext/cloudflare/cache/config";

const cache = await createWorkersCacheConfig();

export default defineConfig({
  accountId: "0af9e0921b880657d84a6c07307f8aef",
  worker: defineWorker({
    ...cache,
    name: "canadaspends",
    entrypoint: "vinext/server/fetch-handler",
    compatibilityDate: "2026-12-25",
    domains: ["canadaspends.ferdousbhai.com"],
    workersDev: false,
    previewUrls: false,
    observability: { enabled: true },
    assets: {
      htmlHandling: "none",
      notFoundHandling: "none",
      runWorkerFirst: ["/*", "!/_next/static/*", "!/*/_next/static/*"],
    },
    env: {
      ...cache.env,
      ASSETS: bindings.assets(),
    },
  }),
});
