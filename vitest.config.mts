import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  oxc: {
    jsx: {
      runtime: "automatic",
    },
  },
  test: {
    environment: "node",
    include: ["src/**/*.test.ts", "src/**/*.test.tsx"],
  },
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "src"),
      "next/server": "vinext/shims/server",
      "next/navigation": "vinext/shims/navigation",
      "next/link": "vinext/shims/link",
      "next/image": "vinext/shims/image",
      "next/og": "vinext/shims/og",
      "next/dynamic": "vinext/shims/dynamic",
      "next/error": "vinext/shims/error",
    },
  },
});
