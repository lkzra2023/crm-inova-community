import swc from "unplugin-swc";
import { defineConfig } from "vitest/config";

// SWC keeps decorator metadata, which NestJS dependency injection needs in tests.
export default defineConfig({
  test: { include: ["src/**/*.spec.ts"], testTimeout: 120_000, hookTimeout: 120_000 },
  plugins: [swc.vite()],
});
