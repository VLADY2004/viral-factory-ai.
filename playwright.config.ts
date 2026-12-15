import { defineConfig, devices } from "@playwright/test";

/**
 * E2E en un Android emulado (Pixel 7) contra la build de producción.
 * Requisitos: Supabase local en marcha y datos frescos:
 *   npm run db:reset && npm run seed && npm run build && npm run test:e2e
 */
export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [["list"]],
  use: {
    baseURL: "http://localhost:3000",
    locale: "es-ES",
    timezoneId: "Europe/Madrid",
    trace: "off",
  },
  projects: [{ name: "android", use: { ...devices["Pixel 7"] } }],
  webServer: {
    command: "npm run start",
    // IA y tendencias simuladas (nunca se activan en Vercel). No gastan cuota ni necesitan claves.
    env: { VFA_FAKE_PROVIDERS: "1", E2E_PIPER: process.env.E2E_PIPER ?? "" },
    url: "http://localhost:3000/login",
    reuseExistingServer: true,
    timeout: 120_000,
  },
});
