import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

/** Testes unitários: sem banco, sem rede. Integração: vitest.integration.config.mts. */
export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  test: {
    include: ["tests/unit/**/*.test.{ts,tsx}"],
    environment: "node",
    coverage: {
      provider: "v8",
      include: ["src/**/*.{ts,tsx}"],
      exclude: ["src/db/schema/**", "src/app/**/layout.tsx", "src/ui/components/**"],
    },
  },
});
