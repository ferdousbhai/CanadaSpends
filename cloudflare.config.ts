import { bindings, defineConfig, defineWorker } from "cf/config";

export default defineConfig({
  accountId: "0af9e0921b880657d84a6c07307f8aef",
  worker: defineWorker({
    name: "canadaspends",
    entrypoint: "./src/worker.ts",
    compatibilityDate: "2026-12-25",
    domains: ["canadaspends.ferdousbhai.com"],
    workersDev: false,
    previewUrls: false,
    cache: { enabled: true },
    observability: {
      enabled: true,
      traces: { enabled: true, headSamplingRate: 0.1 },
    },
    assets: {
      htmlHandling: "none",
      notFoundHandling: "none",
      runWorkerFirst: [
        "/*",
        "!/_next/static/*",
        "!/*/_next/static/*",
        "!/favicon.ico",
        "!/favicon.svg",
        "!/favicon-96x96.png",
        "!/apple-touch-icon.png",
        "!/logo.png",
        "!/cs-seo-image.png",
        "!/web-app-manifest-*.png",
        "!/site.webmanifest",
        "!/*.woff2",
        "!/authors/*",
      ],
    },
    env: {
      ASSETS: bindings.assets(),
    },
  }),
});
