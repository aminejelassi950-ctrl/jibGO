import { frenchStorageState } from "./tests/e2e/french-state";
import { defineConfig, devices } from "@playwright/test";
import { randomBytes, randomUUID } from "node:crypto";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const database = process.env.TEST_E2E_DATABASE_URL;
if (!database || !new URL(database).pathname.endsWith("_test")) {
  throw new Error("Set TEST_E2E_DATABASE_URL to a migrated disposable database ending in _test.");
}
const origin = "http://localhost:3107";
process.env.JIBGO_E2E_RUN ??= randomUUID();
process.env.JIBGO_E2E_OUTBOX ??= mkdtempSync(join(tmpdir(), "jibgo-browser-mail-"));
process.env.JIBGO_E2E_SECRET ??= randomBytes(48).toString("base64url");

export default defineConfig({
  testDir: "./tests/e2e",
  workers: 1,
  timeout: 60_000,
  use: { baseURL: origin, trace: "off", storageState: frenchStorageState },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: "pnpm exec next start --hostname 127.0.0.1 --port 3107",
    url: origin, reuseExistingServer: false, timeout: 30_000,
    env: {
      AUTH_URL: origin, DATABASE_URL: database, AUTH_SECRET: process.env.JIBGO_E2E_SECRET,
      APP_ENV: "local", AUTH_GOOGLE_ID: "", AUTH_GOOGLE_SECRET: "",
      GOOGLE_MAPS_BROWSER_KEY: "test-maps-key", GOOGLE_MAPS_MAP_ID: "DEMO_MAP_ID",
      MAIL_TRANSPORT: "file", MAIL_DIRECTORY: process.env.JIBGO_E2E_OUTBOX, MAIL_FROM: "JIBGO <test@jibgo.test>",
    },
  },
});
