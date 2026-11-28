import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  // Les tests de functions/ utilisent node:test (npm --prefix functions test) : on ne les mélange pas.
  test: { include: ["src/**/*.test.ts"] },
});
