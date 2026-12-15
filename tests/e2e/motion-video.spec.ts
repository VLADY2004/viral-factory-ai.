import { expect, test, type Page } from "@playwright/test";

// Vídeo animado con IA y voz simuladas (VFA_FAKE_PROVIDERS=1): guion visual → voz por /api/voz →
// animación, música y efectos en el navegador → versión con QC y subtítulos.
const DEMO = { email: "demo@viralfactory.local", password: "Demo12345" };

async function login(page: Page) {
  await page.goto("/login");
  await page.getByLabel("Correo").fill(DEMO.email);
  await page.getByLabel("Contraseña").fill(DEMO.password);
  await page.getByRole("button", { name: "Entrar" }).last().click();
  await expect(page).toHaveURL(/\/inicio$/);
}

test("tema → guion visual → voz → animación con música → versión con QC", async ({ page }) => {
  test.setTimeout(240_000);
  await login(page);
  await page.goto("/biblioteca");
  await page.getByRole("link", { name: /La casa donde nadie duerme/ }).first().click();
  await page.waitForURL(/\/biblioteca\/[0-9a-f-]{36}$/);
  const itemUrl = new URL(page.url()).pathname;
  await page.getByRole("link", { name: "Vídeo animado" }).click();
  await expect(page.getByRole("heading", { name: "Vídeo animado" })).toBeVisible();

  // Sin IA: el guion se reparte en escenas con plantillas.
  await page.getByLabel("Tono", { exact: true }).selectOption("mystery");
  await page.getByRole("button", { name: /repartir mi guion en escenas, sin IA/ }).click();
  const scenes = page.getByTestId("motion-scene");
  await expect(scenes.first()).toBeVisible();
  const n = await scenes.count();
  expect(n).toBeGreaterThanOrEqual(2);
  await expect(page.getByLabel("Colores y música")).toHaveValue("mystery");

  // Con la IA (simulada): sustituye las escenas por un guion visual con varias plantillas.
  // El tono pedido (misterio) se respeta aunque la IA proponga otro.
  await page.getByRole("button", { name: "Crear guion visual" }).click();
  await expect(scenes).toHaveCount(4);
  await expect(page.getByLabel("Colores y música")).toHaveValue("mystery");

  // Cambiar la animación de la escena 3 y su texto.
  await scenes.nth(2).getByLabel("Animación").selectOption("impact");
  await scenes.nth(2).getByLabel("Línea 1").fill("CIEN PERSONAS");

  const counter = page.getByTestId("voice-counter");
  const used = async () => Number((await counter.locator("strong").textContent()) ?? "NaN");
  const before = await used();

  await page.getByTestId("motion-generate").click();
  await expect(page.getByTestId("motion-result")).toBeVisible({ timeout: 200_000 });
  await expect(counter.locator("strong")).toHaveText(String(before + 1));

  // Repetir el montaje con el mismo texto y voz reutiliza la voz guardada en el móvil: no gasta límite.
  await page.getByTestId("motion-generate").click();
  await expect(page.getByText(/Voz reutilizada de este móvil/)).toBeVisible({ timeout: 200_000 });
  await expect(page.getByTestId("motion-result")).toBeVisible({ timeout: 200_000 });
  await expect(counter.locator("strong")).toHaveText(String(before + 1));

  await expect(page.getByTestId("motion-save")).toBeDisabled();
  await page.getByTestId("motion-disclosure").check();
  await page.getByTestId("motion-save").click();

  await expect(page).toHaveURL(new RegExp(`${itemUrl.replace(/[/.]/g, "\\$&")}\\?aviso=animado$`), { timeout: 90_000 });
  const newest = page.locator("li", { hasText: "Animado · voz sintética" }).first();
  await expect(newest.getByText("QC superado")).toBeVisible();
  await expect(newest.getByText(/(1080×1920|720×1280) \(9:16\)/)).toBeVisible();
  await expect(newest.getByText("El vídeo no tiene sonido")).toHaveCount(0);
  const srtHref = await newest.getByRole("link", { name: /Subtítulos \.srt/ }).getAttribute("href");
  const srt = await page.request.get(srtHref!);
  expect(await srt.text()).toMatch(/^1\n00:00:00,\d{3} --> /);
});

test("la ruta de voz exige sesión", async ({ request }) => {
  const res = await request.post("/api/voz", { data: { preset: "divertido_h", lines: ["hola"] }, maxRedirects: 0 });
  expect([401, 307, 302]).toContain(res.status());
  expect(res.headers()["content-type"] ?? "").not.toContain("octet-stream");
});
