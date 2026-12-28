import { bindings, defineConfig, defineWorker } from "cf/config";

export default defineConfig({
  accountId: "0af9e0921b880657d84a6c07307f8aef",
  worker: defineWorker({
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
      ASSETS: bindings.assets(),
    },
  }),
});
