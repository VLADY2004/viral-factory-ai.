import { expect, test, type Page } from "@playwright/test";

const DEMO = { email: "demo@viralfactory.local", password: "Demo12345" };

async function login(page: Page) {
  await page.goto("/login");
  await page.getByLabel("Correo").fill(DEMO.email);
  await page.getByLabel("Contraseña").fill(DEMO.password);
  await page.getByRole("button", { name: "Entrar" }).last().click();
  await expect(page).toHaveURL(/\/inicio$/);
}

test("radar: guarda el nicho, propone vídeos con tendencias y crea la pieza", async ({ page }) => {
  await login(page);
  await expect(page.getByRole("heading", { name: "Vídeos sugeridos para hoy" })).toBeVisible();

  await page.goto("/radar");
  await page.getByLabel("Temas de tu canal").fill("misterio, curiosidades, misterio");
  await page.getByLabel("Tendencias de TikTok o Instagram (opcional)").fill("#halloween\n#datoscuriosos");
  await page.getByRole("button", { name: "Guardar" }).click();
  await expect(page.getByText("Ajustes del radar guardados.")).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Temas de tu canal")).toHaveValue("misterio, curiosidades");

  await page.getByRole("button", { name: "Buscar vídeos para hoy" }).click();
  await expect(page.getByText(/2 sugerencias nuevas/)).toBeVisible({ timeout: 30_000 });
  await page.reload();
  const card = page.getByTestId("suggestion").filter({ hasText: "Lo que nadie te contó del eclipse" }).first();
  await expect(card.getByText("Por qué ahora:")).toBeVisible();
  await expect(card.getByText("Tu aporte:")).toBeVisible();
  await expect(page.getByText("Eclipse lunar (prueba)").first()).toBeVisible();

  // Aparece también en Inicio
  await page.goto("/inicio");
  await expect(page.getByTestId("suggestion").filter({ hasText: "Lo que nadie te contó del eclipse" }).first()).toBeVisible();

  await page.goto("/radar");
  await page
    .getByTestId("suggestion")
    .filter({ hasText: "Lo que nadie te contó del eclipse" })
    .first()
    .getByRole("button", { name: "Crear vídeo" })
    .click();
  await expect(page).toHaveURL(/\/biblioteca\/[0-9a-f-]{36}\/animado$/);
});

test("publicar yo mismo: kit con los textos aprobados y registro del enlace sin duplicados", async ({ page }) => {
  await login(page);
  await page.goto("/configuracion");
  await page.getByRole("button", { name: "Publicar yo mismo en YouTube, TikTok e Instagram" }).click();
  await expect(page.getByText("Listo: ya puedes crear destinos")).toBeVisible();

  // Destino de TikTok con comentario fijado
  await page.goto("/biblioteca");
  await page.getByRole("link", { name: /Receta rápida de 5 minutos/ }).click();
  const form = page.locator("form", { has: page.getByRole("button", { name: "Enviar a aprobación" }) }).last();
  await form.getByLabel("Cuenta").selectOption({ label: "TikTok · Mi TikTok (publicas tú)" });
  await form.getByLabel("Título").fill("Receta para TikTok");
  await form.getByLabel("Descripción / caption").fill("La receta más rápida del mundo");
  await form.getByLabel("Etiquetas").fill("receta, cocina");
  await form.getByLabel("Comentario para fijar (opcional)").fill("¿Cuál pruebo mañana?");
  await form.getByLabel("Privacidad").selectOption("public");
  await form.getByRole("button", { name: "Enviar a aprobación" }).click();
  await expect(page.getByText("Enviado a la sala de aprobación.")).toBeVisible();

  await page.goto("/aprobaciones");
  const card = page.locator("li", { hasText: "Receta para TikTok" });
  await expect(card.getByText("Publicas tú")).toBeVisible();
  await expect(card.getByText("¿Cuál pruebo mañana?")).toBeVisible();
  await card.getByRole("checkbox").check();
  await card.getByRole("button", { name: "Aprobar" }).click();
  await expect(page.getByText("Aprobado. Ya puedes publicarlo")).toBeVisible();

  // En «Publicar» no hay botón de publicar automático: se abre el kit
  await page.goto("/publicaciones");
  const row = page.locator("li", { hasText: "Receta para TikTok" });
  await expect(row.getByRole("button", { name: "Publicar" })).toHaveCount(0);
  await row.getByRole("link", { name: "Abrir kit" }).click();
  await expect(page.getByRole("heading", { name: "Kit para publicar" })).toBeVisible();

  const kit = page.getByTestId("kit-tiktok");
  await expect(kit.getByTestId("kit-tiktok-caption")).toHaveText("La receta más rápida del mundo\n\n#receta #cocina");
  await expect(kit.getByTestId("kit-tiktok-comment")).toHaveText("¿Cuál pruebo mañana?");
  await expect(kit.getByRole("button", { name: "Compartir a…" })).toBeVisible();
  await expect(kit.getByRole("link", { name: "Descargar vídeo" })).toHaveAttribute("href", /token=/);

  // Enlace de otra red: rechazado
  await kit.getByLabel(/Ya lo publiqué/).fill("https://www.youtube.com/shorts/abcdefghijk");
  await kit.getByRole("button", { name: "Registrar publicación" }).click();
  await expect(kit.getByText(/no parece de tiktok/)).toBeVisible();

  await kit.getByLabel(/Ya lo publiqué/).fill("https://www.tiktok.com/@demo/video/7312345678901234567");
  await kit.getByRole("button", { name: "Registrar publicación" }).click();
  // La tarjeta pasa a «Publicado» con el enlace (el formulario desaparece: no se puede registrar dos veces).
  await expect(page.getByTestId("kit-tiktok").getByText("Ver publicación")).toBeVisible();
  await expect(page.getByTestId("kit-tiktok").getByRole("button", { name: "Registrar publicación" })).toHaveCount(0);

  await page.goto("/publicaciones");
  await expect(page.locator("li", { hasText: "Receta para TikTok" }).getByText("Publicada por ti")).toBeVisible();
  await page.goto("/actividad");
  await expect(page.getByText("Publicado por ti (enlace registrado)").first()).toBeVisible();
});
