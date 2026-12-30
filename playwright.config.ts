import { defineConfig } from "@playwright/test";

const db = "postgres://postgres:postgres@127.0.0.1:5499/postgres";
const at = { geolocation: { latitude: 18.5204, longitude: 73.8567 }, permissions: ["geolocation"] };
export default defineConfig({
  testDir: "tests",
  timeout: 75_000,
  expect: { timeout: 8_000 },
  fullyParallel: true,
  workers: 2,
  reporter: "line",
  use: { baseURL: "http://localhost:3100", actionTimeout: 8_000, navigationTimeout: 15_000, channel: "chrome", trace: "off", screenshot: "only-on-failure" },
  projects: [
    { name: "desktop", use: { viewport: { width: 1366, height: 820 }, ...at } },
    { name: "mobile", use: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, ...at } },
  ],
  // The same setup as the live site: a Postgres database over the network and real emails, caught locally.
  webServer: [
    { command: "npx tsx tests/backend.ts", url: "http://127.0.0.1:2526/", timeout: 60_000, reuseExistingServer: true },
    {
      command: "npx next start -p 3100", port: 3100, timeout: 60_000, reuseExistingServer: true,
      env: { DATABASE_URL: db, SMTP_HOST: "127.0.0.1", SMTP_PORT: "2525", SMTP_USER: "club@example.com", SMTP_PASS: "test", ADMIN_EMAILS: "admin.desktop@example.com,admin.mobile@example.com,desk.desktop@example.com,desk.mobile@example.com", APP_URL: "http://localhost:3100" },
    },
  ],
});
