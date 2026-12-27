import { rmSync } from "node:fs";
import { defineConfig } from "@playwright/test";

const appPort = 8100;
const supabasePort = 8200;
const supabaseUrl = `http://localhost:${supabasePort}`;
// Not under test-results, which Playwright empties and SQLite won't recreate.
const database = "e2e-test.db";

// Each run starts on a new database. Workers load this file too: they must not
// delete the one in use.
if (!process.env.TEST_WORKER_INDEX) rmSync(database, { force: true });

export default defineConfig({
  testDir: "e2e",
  // Every test shares one database.
  workers: 1,
  reporter: [["list"], ["html", { open: "never" }]],
  use: { baseURL: `http://localhost:${appPort}`, channel: "chrome" },
  webServer: [
    {
      command: `node e2e/fake-supabase.ts ${supabasePort}`,
      url: `${supabaseUrl}/auth/v1/.well-known/jwks.json`,
    },
    {
      // The built app served by FastAPI, as on Render.
      command: `npm run build && uv run uvicorn backend.main:app --port ${appPort}`,
      url: `http://localhost:${appPort}/api/health`,
      env: {
        SUPABASE_URL: supabaseUrl,
        SUPABASE_PUBLISHABLE_KEY: "fake-key",
        DATABASE_URL: `sqlite:///${database}`,
      },
    },
  ],
});
