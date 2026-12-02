import { defineConfig } from "@playwright/test";

// Uses the Microsoft Edge already installed on this machine (no browser download).
export default defineConfig({
  testDir: "tests",
  outputDir: "test-results/artifacts",
  fullyParallel: false,
  workers: 1,
  reporter: [["list"]],
  use: {
    baseURL: "http://localhost:4173",
    channel: "msedge",
    colorScheme: "dark",
  },
  webServer: {
    command: "npm run build && npm run preview",
    url: "http://localhost:4173",
    // Always build fresh: a leftover server once served a stale build to these tests.
    reuseExistingServer: false,
    timeout: 180_000,
  },
});
