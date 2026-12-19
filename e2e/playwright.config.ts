import { defineConfig, devices } from "@playwright/test";
import { API_URL, e2eEnv, WEB_PORT, WEB_URL } from "./support/env.ts";

const CI = Boolean(process.env.CI);

/**
 * End-to-end tests against the production build of the web app and the real API, on a phone
 * and a desktop. Needs MySQL and Mailpit running (`npm run db:up`).
 */
export default defineConfig({
  testDir: "tests",
  fullyParallel: true,
  forbidOnly: CI,
  retries: CI ? 1 : 0,
  workers: CI ? 2 : undefined,
  reporter: CI ? [["github"], ["html", { open: "never" }]] : [["list"]],
  timeout: 30_000,
  expect: { timeout: 7_000 },
  use: {
    baseURL: WEB_URL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    locale: "en-IN",
    timezoneId: "Asia/Kolkata",
  },
  projects: [
    { name: "phone", use: { ...devices["Pixel 7"] } },
    {
      name: "desktop",
      use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 800 } },
    },
  ],
  webServer: [
    {
      name: "api",
      command: "npx tsx ../e2e/scripts/prepare-db.ts && npm start",
      cwd: "../backend",
      url: `${API_URL}/health`,
      env: e2eEnv,
      reuseExistingServer: false,
      timeout: 120_000,
      stdout: "ignore",
      stderr: "pipe",
    },
    {
      name: "web",
      command: `npx vite build --outDir ../e2e/.build --emptyOutDir --logLevel warn && npx vite preview --outDir ../e2e/.build --port ${WEB_PORT} --strictPort --bypass-lock`,
      cwd: "../frontend",
      url: WEB_URL,
      env: e2eEnv,
      reuseExistingServer: false,
      timeout: 120_000,
    },
  ],
});
