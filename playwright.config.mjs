import { defineConfig, devices } from "@playwright/test";

const PORT = 4183;

export default defineConfig({
  testDir: "test/browser",
  timeout: 60_000,
  fullyParallel: false,
  workers: 2,
  retries: 0,
  reporter: [["list"]],
  webServer: {
    command: "node scripts/serve.mjs",
    env: { PORT: String(PORT) },
    url: `http://127.0.0.1:${PORT}/`,
    reuseExistingServer: false,
  },
  use: {
    baseURL: `http://127.0.0.1:${PORT}/`,
    ...devices["Desktop Chrome"],
    viewport: { width: 412, height: 915 },
    // As family-chess: every project but the last runs with the service worker blocked, so
    // page.route sees every request and nothing is served from the worker's cache.
    serviceWorkers: "block",
  },
  projects: [
    { name: "game", testIgnore: [/z-offline-/] },
    // The home-screen app with its service worker (offline, updates), last.
    { name: "offline app", testMatch: /z-offline-.*\.spec\.mjs/, dependencies: ["game"], use: { serviceWorkers: "allow" } },
  ],
});
