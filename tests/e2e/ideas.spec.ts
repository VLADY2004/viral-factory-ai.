import { expect, test, type Page } from "@playwright/test";

// Fase 3 con proveedores simulados (VFA_FAKE_PROVIDERS=1): no gasta cuota ni necesita claves.
const DEMO = { email: "demo@viralfactory.local", password: "Demo12345" };

async function login(page: Page) {
  await page.goto("/login");
  await page.getByLabel("Correo").fill(DEMO.email);
  await page.getByLabel("Contraseña").fill(DEMO.password);
  await page.getByRole("button", { name: "Entrar" }).last().click();
  await expect(page).toHaveURL(/\/inicio$/);
}

test("tendencias → ideas con IA → pieza → guion propuesto", async ({ page }) => {
  await login(page);

  // Desde «Más» en el móvil
  await page.getByRole("navigation", { name: "Navegación inferior" }).getByRole("link", { name: "Más" }).click();
  await page.getByRole("link", { name: "Tendencias de YouTube" }).click();
  await expect(page.getByRole("heading", { name: "Tendencias" })).toBeVisible();

  await page.getByLabel("País").selectOption("MX");
  await page.getByRole("button", { name: "Actualizar tendencias" }).click();
  await expect(page.getByText("4 vídeos en tendencia actualizados.")).toBeVisible();
  const list = page.getByRole("list", { name: "Vídeos en tendencia" });
  await expect(list.getByText("3 trucos de Android que nadie usa (prueba)")).toBeVisible();

  // Volver a actualizar no duplica
  await page.getByRole("button", { name: "Actualizar tendencias" }).click();
  await expect(page.getByText("4 vídeos en tendencia actualizados.")).toBeVisible();
  await expect(list.getByRole("listitem")).toHaveCount(4);

  // Filtro de vídeos cortos (≤ 3 min): quita el de 612 s
  await page.getByRole("link", { name: "Solo cortos (≤ 3 min)" }).click();
  await expect(list.getByRole("listitem")).toHaveCount(3);

  // Ideas a partir de una tendencia
  await list.getByRole("listitem").filter({ hasText: "3 trucos de Android" }).getByRole("link", { name: /Ideas a partir/ }).click();
  await expect(page.getByText("Tendencia: 3 trucos de Android que nadie usa (prueba)")).toBeVisible();
  await page.getByLabel("Tema o nicho").fill("trucos de Android para principiantes");
  await page.getByRole("button", { name: "Generar ideas" }).click();
  await expect(page.getByText("3 ideas nuevas (borradores para revisar).")).toBeVisible();

  const idea = page.locator("li", { hasText: "Idea simulada 1" });
  await expect(idea.getByText("IA", { exact: true })).toBeVisible();
  await idea.getByRole("button", { name: "Crear pieza" }).click();
  await expect(page.getByRole("heading", { name: "Idea simulada 1" })).toBeVisible();
  await expect(page.getByLabel("Hooks candidatos")).toHaveValue("¿Sabías esto? (hook simulado 1)");

  // Asistente de guion: propone, el usuario lo pasa al formulario y guarda
  await page.getByText("Proponer guion y hooks con IA").click();
  await page.getByRole("button", { name: "Proponer guion" }).click();
  await expect(page.getByTestId("ai-script-proposal")).toContainText("Guion simulado");
  await page.getByRole("button", { name: "Usar en el formulario" }).click();
  await expect(page.getByLabel("Guion", { exact: true })).toHaveValue(/^Guion simulado/);
  await expect(page.getByLabel("Hooks candidatos")).toHaveValue(/Hook simulado A\nHook simulado B/);
  await page.getByRole("button", { name: "Guardar" }).first().click();
  await expect(page.getByText("Cambios guardados.")).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Guion", { exact: true })).toHaveValue(/^Guion simulado/);

  // La idea usada ya no aparece como pendiente
  await page.goto("/ideas");
  await expect(page.locator("li", { hasText: "Idea simulada 1" })).toHaveCount(0);
});

test("modo manual: copiar el texto, pegar la respuesta y validar", async ({ page }) => {
  await login(page);
  await page.goto("/ideas");
  await page.getByLabel("Tema o nicho").fill("ahorro para estudiantes");
  await page.getByRole("radio", { name: "Manual (copiar y pegar)" }).click();
  await page.getByRole("button", { name: "Obtener texto para copiar" }).click();
  await expect(page.getByLabel("Texto para copiar")).toHaveValue(/Tema: ahorro para estudiantes/);

  // Respuesta mal formada → error claro, nada se guarda
  await page.getByLabel("Respuesta de la IA").fill("lo siento, no puedo");
  await page.getByRole("button", { name: "Generar ideas" }).click();
  await expect(page.getByText("La respuesta no es un JSON válido.")).toBeVisible();
  // Lo escrito no se pierde tras el error
  await expect(page.getByLabel("Tema o nicho")).toHaveValue("ahorro para estudiantes");
  await expect(page.getByLabel("Respuesta de la IA")).toHaveValue("lo siento, no puedo");

  // Respuesta pegada desde un chat, con ```json
  await page
    .getByLabel("Respuesta de la IA")
    .fill('```json\n{"ideas":[{"title":"Reto de 30 días sin gastos hormiga","angle":"Diario de gastos","hook":"Gasté 0 en café un mes"}]}\n```');
  await page.getByRole("button", { name: "Generar ideas" }).click();
  await expect(page.getByText("1 idea nueva (borradores para revisar).")).toBeVisible();
  await expect(page.getByText("Reto de 30 días sin gastos hormiga", { exact: true })).toBeVisible();

  // Descartar
  const card = page.locator("li", { hasText: "Reto de 30 días sin gastos hormiga" });
  await card.getByRole("button", { name: "Descartar" }).click();
  // La tarjeta desaparece de la lista (la idea queda guardada como descartada).
  await expect(card).toHaveCount(0);
});

test("sugerir título y descripción rellena el destino sin guardarlo", async ({ page }) => {
  await login(page);
  await page.goto("/biblioteca");
  await page.getByRole("link", { name: /Receta rápida de 5 minutos/ }).click();
  const assist = page.locator("details", { hasText: "Sugerir título y descripción con IA" }).last();
  await assist.locator("summary").click();
  await assist.getByRole("button", { name: "Sugerir texto" }).click();
  await expect(assist.getByTestId("ai-copy-proposal")).toContainText("Título simulado");
  await assist.getByRole("button", { name: "Usar en el formulario" }).click();
  const form = page.locator("form", { has: page.getByRole("button", { name: "Enviar a aprobación" }) }).last();
  await expect(form.getByLabel("Título")).toHaveValue("Título simulado");
  // Los hashtags van solo en «Etiquetas» (el kit los añade al final en cada red, sin duplicarlos).
  await expect(form.getByLabel("Descripción / caption")).toHaveValue("Descripción simulada del vídeo.");
  await expect(form.getByLabel("Etiquetas")).toHaveValue("prueba, shorts");
  await expect(form.getByLabel("Comentario para fijar (opcional)")).toHaveValue("¿Qué te pareció? (comentario simulado)");
});
