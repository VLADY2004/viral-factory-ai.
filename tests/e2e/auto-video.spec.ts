import { expect, test, type Page } from "@playwright/test";

// Vídeo automático con banco de vídeos simulado (VFA_FAKE_PROVIDERS=1).
// Sin E2E_PIPER=1 la voz es un tono simulado; con E2E_PIPER=1 se usa Piper de verdad (descarga ~63 MB).
const DEMO = { email: "demo@viralfactory.local", password: "Demo12345" };

async function login(page: Page) {
  await page.goto("/login");
  await page.getByLabel("Correo").fill(DEMO.email);
  await page.getByLabel("Contraseña").fill(DEMO.password);
  await page.getByRole("button", { name: "Entrar" }).last().click();
  await expect(page).toHaveURL(/\/inicio$/);
}

test("guion → escenas → vídeos de archivo → voz → montaje → versión con QC", async ({ page }) => {
  test.setTimeout(process.env.E2E_PIPER === "1" ? 420_000 : 180_000);
  await login(page);
  await page.goto("/biblioteca");
  await page.getByRole("link", { name: /3 datos curiosos del océano/ }).first().click();
  await page.waitForURL(/\/biblioteca\/[0-9a-f-]{36}$/);
  const itemUrl = new URL(page.url()).pathname;
  await page.getByRole("link", { name: "Vídeo automático" }).click();
  await expect(page.getByRole("heading", { name: "Vídeo automático" })).toBeVisible();

  // Escenas con IA simulada (3 escenas con búsqueda en inglés).
  await page.getByText("Que la IA proponga escenas y qué vídeo buscar").click();
  await page.getByRole("button", { name: "Proponer escenas" }).click();
  const scenes = page.getByTestId("auto-scene");
  await expect(scenes).toHaveCount(3);

  // Buscar vídeo para todas: elige el primero de cada búsqueda.
  await page.getByRole("button", { name: "Buscar vídeo para las que falten" }).click();
  await expect(page.getByText(/^Elegido: vídeo de Banco de prueba/)).toHaveCount(3);

  // Cambiar el vídeo de la escena 2 por el horizontal (se recorta a 9:16).
  await scenes.nth(1).getByRole("button", { name: /Vídeo de Banco de prueba, 3 s/ }).click();
  await expect(scenes.nth(1).getByRole("button", { name: /3 s/ })).toHaveAttribute("aria-pressed", "true");

  await page.getByTestId("auto-generate").click();
  await expect(page.getByTestId("auto-result")).toBeVisible({ timeout: process.env.E2E_PIPER === "1" ? 360_000 : 150_000 });

  // No se puede guardar sin reconocer que la voz es sintética.
  await expect(page.getByTestId("auto-save")).toBeDisabled();
  await page.getByTestId("auto-disclosure").check();
  await page.getByTestId("auto-save").click();

  await expect(page).toHaveURL(new RegExp(`${itemUrl.replace(/[/.]/g, "\\$&")}\\?aviso=auto$`), { timeout: 90_000 });
  const newest = page.locator("li", { hasText: "Automático · voz sintética" }).first();
  await expect(newest.getByText("QC superado")).toBeVisible();
  await expect(newest.getByText("720×1280 (9:16)")).toBeVisible();
  // La voz va en el vídeo (si el dispositivo no codifica AAC, se usa WebM con Opus).
  await expect(newest.getByText("El vídeo no tiene sonido")).toHaveCount(0);
  const srtHref = await newest.getByRole("link", { name: /Subtítulos \.srt \(del guion\)/ }).getAttribute("href");
  const srt = await page.request.get(srtHref!);
  expect(await srt.text()).toMatch(/^1\n00:00:00,000 --> /);
});

test("sin sesión no se pueden descargar vídeos a través de la app", async ({ request }) => {
  const res = await request.get("/api/stock/file/video/2020/01/01/1-1_tiny.mp4", { maxRedirects: 0 });
  expect([307, 401]).toContain(res.status());
});

test("el reenvío de Pixabay rechaza rutas raras", async ({ page }) => {
  await login(page);
  for (const bad of ["/api/stock/file/..%2F..%2Fetc%2Fpasswd", "/api/stock/file/video/a.txt"]) {
    const res = await page.request.get(bad);
    expect([400, 404]).toContain(res.status());
  }
});
