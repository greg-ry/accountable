import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { loadEnv } from "vite";
import { defineConfig } from "vitest/config";

const backendUrl = process.env.BACKEND_URL ?? "http://localhost:8000";
const repoRoot = fileURLToPath(new URL("..", import.meta.url));

const testSettings = {
  SUPABASE_URL: "http://supabase.invalid",
  SUPABASE_PUBLISHABLE_KEY: "test-key",
};

export default defineConfig(({ mode }) => {
  const settings: Record<string, string> =
    mode === "test" ? testSettings : loadEnv(mode, repoRoot, "SUPABASE_");

  return {
    plugins: [react()],
    // Named one by one, so no other setting can end up in the browser.
    define: {
      __SUPABASE_URL__: JSON.stringify(settings.SUPABASE_URL ?? ""),
      __SUPABASE_PUBLISHABLE_KEY__: JSON.stringify(
        settings.SUPABASE_PUBLISHABLE_KEY ?? "",
      ),
    },
    server: { proxy: { "/api": backendUrl } },
    test: {
      environment: "jsdom",
      setupFiles: ["src/testing/setup.ts"],
      css: { include: [/tokens\.css/] },
      coverage: {
        provider: "v8",
        include: ["src/**"],
        exclude: ["src/main.tsx", "src/testing/**", "src/**/*.test.{ts,tsx}"],
        thresholds: { lines: 80, functions: 80, branches: 80, statements: 80 },
      },
    },
  };
});
