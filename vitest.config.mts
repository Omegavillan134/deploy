import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

export default defineConfig({
  oxc: { jsx: { runtime: "automatic" } },
  test: { environment: "node", include: ["tests/unit/**/*.test.ts"], maxWorkers: 1 },
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
});
