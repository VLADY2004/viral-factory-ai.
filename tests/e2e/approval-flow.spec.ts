import { expect, test, type Page } from "@playwright/test";

const DEMO = { email: "demo@viralfactory.local", password: "Demo12345" };

async function login(page: Page) {
  await page.goto("/login");
  await page.getByLabel("Correo").fill(DEMO.email);
  await page.getByLabel("Contraseña").fill(DEMO.password);
  await page.getByRole("button", { name: "Entrar" }).last().click();
  await expect(page).toHaveURL(/\/inicio$/);
}

test("sin sesión, cualquier pantalla privada redirige al login", async ({ page }) => {
  await page.goto("/aprobaciones");
  await expect(page).toHaveURL(/\/login\?next=%2Faprobaciones/);
});

test("flujo completo: revisar → aprobar → publicar (simulado) → auditoría", async ({ page }) => {
  await login(page);
  await expect(page.getByText("Pendientes de aprobar")).toBeVisible();

  // Navegación inferior de móvil
  await page.getByRole("navigation", { name: "Navegación inferior" }).getByRole("link", { name: "Aprobar" }).click();
  await expect(page.getByRole("heading", { name: "Sala de aprobación" })).toBeVisible();
  const card = page.locator("li", { hasText: "3 errores al empezar en el gimnasio #shorts" });
  await expect(card.getByText("Simulada", { exact: true })).toBeVisible();

  // La casilla de confirmación es obligatoria
  const approve = card.getByRole("button", { name: "Aprobar" });
  await approve.click();
  await expect(page).toHaveURL(/\/aprobaciones$/);
  await card.getByRole("checkbox").check();
  await approve.click();
  await expect(page.getByText("Aprobado. Ya puedes publicarlo")).toBeVisible();

  // Publicar
  await page.goto("/publicaciones");
  const row = page.locator("li", { hasText: "3 errores al empezar en el gimnasio #shorts" }).first();
  await row.getByRole("button", { name: "Publicar" }).click();
  await expect(page.getByText("Publicado correctamente")).toBeVisible();
  await expect(page.getByText(/id mock_youtube_/).first()).toBeVisible();

  // Auditoría
  await page.goto("/actividad");
  await expect(page.getByText("Aprobación concedida").first()).toBeVisible();
  await expect(page.getByText("Publicado", { exact: true }).first()).toBeVisible();
});

test("editar un destino aprobado invalida la aprobación", async ({ page }) => {
  await login(page);

  // Crear y aprobar un destino nuevo sobre la pieza de la receta
  await page.goto("/biblioteca");
  await page.getByRole("link", { name: /Receta rápida de 5 minutos/ }).click();
  const form = page.locator("form", { has: page.getByRole("button", { name: "Enviar a aprobación" }) }).last();
  await form.getByLabel("Título").fill("Prueba de invalidación");
  await form.getByLabel("Descripción / caption").fill("Texto original");
  await form.getByRole("button", { name: "Enviar a aprobación" }).click();
  await expect(page.getByText("Enviado a la sala de aprobación.")).toBeVisible();

  await page.goto("/aprobaciones");
  const card = page.locator("li", { hasText: "Prueba de invalidación" });
  await card.getByRole("checkbox").check();
  await card.getByRole("button", { name: "Aprobar" }).click();
  await expect(page.getByText("Aprobado. Ya puedes publicarlo")).toBeVisible();

  // Cambiar el caption después de aprobar
  await page.goto("/biblioteca");
  await page.getByRole("link", { name: /Receta rápida de 5 minutos/ }).click();
  const target = page.locator("li", { hasText: "Prueba de invalidación" });
  await target.locator("summary").first().click();
  await expect(target.getByText("la aprobación se invalidará")).toBeVisible();
  await target.getByLabel("Descripción / caption").fill("Texto cambiado tras aprobar");
  await target.getByRole("button", { name: "Guardar borrador" }).click();
  await expect(page.getByText("Borrador guardado.")).toBeVisible();

  // Ya no está aprobada: no aparece para publicar y la auditoría lo registra
  await page.goto("/publicaciones");
  await expect(page.locator("li", { hasText: "Prueba de invalidación" })).toHaveCount(0);
  await page.goto("/actividad");
  await expect(page.getByText("Aprobación invalidada automáticamente por un cambio").first()).toBeVisible();
});

test("la app es instalable: manifest y service worker", async ({ request }) => {
  const manifest = await (await request.get("/manifest.webmanifest")).json();
  expect(manifest.display).toBe("standalone");
  expect(manifest.lang).toBe("es");
  expect(manifest.icons.some((i: { purpose?: string }) => i.purpose === "maskable")).toBe(true);
  // «Compartir» de Android
  expect(manifest.share_target).toMatchObject({
    action: "/compartir/recibir",
    method: "POST",
    enctype: "multipart/form-data",
    params: { files: [{ name: "video", accept: ["video/*"] }] },
  });
  expect((await request.get("/sw.js")).ok()).toBe(true);
  expect((await request.get("/offline")).ok()).toBe(true);
});

test("el endpoint del cron rechaza peticiones sin secreto", async ({ request }) => {
  const res = await request.get("/api/cron/jobs");
  expect(res.status()).toBe(401);
});

test("subir un vídeo crea una versión con hash calculado en el servidor y control de calidad", async ({ page }) => {
  await login(page);
  await page.goto("/biblioteca");
  await page.getByRole("link", { name: /Mi rutina de mañana/ }).click();
  await page.locator('input[type="file"]').setInputFiles("scripts/fixtures/demo-vertical.mp4");
  await expect(page.getByText("Versión guardada y control de calidad superado.")).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText("Versión 1", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("QC superado")).toBeVisible();
  await expect(page.getByText(/SHA-256 [0-9a-f]{16}/)).toBeVisible();
});
