import { defineConfig } from "@playwright/test";

const backendPort = 8100;
const frontendPort = 5180;

export default defineConfig({
  testDir: "e2e",
  reporter: [["list"], ["html", { open: "never" }]],
  use: { baseURL: `http://localhost:${frontendPort}`, channel: "chrome" },
  webServer: [
    {
      command: `uv run uvicorn backend.main:app --port ${backendPort}`,
      url: `http://localhost:${backendPort}/api/health`,
    },
    {
      command: `npm run dev -w frontend -- --port ${frontendPort} --strictPort`,
      env: { BACKEND_URL: `http://localhost:${backendPort}` },
      url: `http://localhost:${frontendPort}`,
    },
  ],
});
