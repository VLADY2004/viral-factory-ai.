import { join } from "node:path";
import { expect, test, type Page } from "@playwright/test";

const DEMO = { email: "demo@viralfactory.local", password: "Demo12345" };
const FIXTURES = join(process.cwd(), "scripts", "fixtures");

async function login(page: Page) {
  await page.goto("/login");
  await page.getByLabel("Correo").fill(DEMO.email);
  await page.getByLabel("Contraseña").fill(DEMO.password);
  await page.getByRole("button", { name: "Entrar" }).last().click();
  await expect(page).toHaveURL(/\/inicio$/);
}

async function openItem(page: Page, title: RegExp) {
  await page.goto("/biblioteca");
  await page.getByRole("link", { name: title }).click();
  await expect(page).toHaveURL(/\/biblioteca\/[0-9a-f-]{36}$/);
}

test("editor: clip horizontal → encuadre 9:16 + subtítulo → versión editada con QC y .srt", async ({ page }) => {
  test.setTimeout(120_000);
  await login(page);
  await openItem(page, /Mito vs realidad: el café/);
  const itemUrl = page.url();

  await page.getByRole("link", { name: "Abrir editor" }).click();
  await expect(page.getByRole("heading", { name: "Editor" })).toBeVisible();
  await page.getByTestId("editor-file").setInputFiles(join(FIXTURES, "demo-horizontal.mp4"));

  // Clip horizontal: se puede mover el encuadre.
  const pan = page.getByLabel("Encuadre (o arrastra sobre el vídeo)");
  await expect(pan).toBeVisible();
  await pan.fill("0.2");

  // Recorte: empezar en 0,5 s.
  await page.getByLabel(/^Inicio:/).fill("0.5");
  await expect(page.getByText(/Duración final: 2\.5 s/)).toBeVisible();

  // Subtítulo escrito a mano.
  await page.getByRole("button", { name: "Añadir a mano" }).click();
  const text = page.getByLabel("Texto del subtítulo 1");
  await text.fill("Prueba de subtítulo");
  await page.getByLabel("Mayúsculas").check();

  await page.getByRole("button", { name: "Exportar y guardar versión" }).click();
  await expect(page).toHaveURL(new RegExp(`${itemUrl.replace(/[/.]/g, "\\$&")}\\?aviso=editado$`), { timeout: 90_000 });
  await expect(page.getByText("Versión editada guardada y control de calidad superado")).toBeVisible();

  // La versión nueva: editada, con subtítulos y QC medido por el servidor (720×1280, H.264).
  const newest = page.locator("li", { hasText: "Versión 2" });
  await expect(newest.getByText("Editada", { exact: true })).toBeVisible();
  await expect(newest.getByText("QC superado")).toBeVisible();
  await expect(newest.getByText("720×1280 (9:16)")).toBeVisible();
  await expect(newest.getByText("AVC")).toBeVisible();

  const srtHref = await newest.getByRole("link", { name: /Subtítulos \.srt/ }).getAttribute("href");
  const srt = await page.request.get(srtHref!);
  expect(srt.status()).toBe(200);
  const body = await srt.text();
  expect(body).toContain("Prueba de subtítulo");
  expect(body).toMatch(/^1\n00:00:00,000 --> /);
});

test("los subtítulos de una versión no se descargan sin sesión", async ({ request }) => {
  const res = await request.get("/api/subtitulos/00000000-0000-0000-0000-000000000000", { maxRedirects: 0 });
  expect([307, 401]).toContain(res.status());
});

// Descarga el modelo Whisper de Hugging Face (~40 MB la primera vez): solo se ejecuta con E2E_WHISPER=1.
test("Whisper transcribe en el dispositivo y los subtítulos se guardan con la versión", async ({ page }) => {
  test.skip(process.env.E2E_WHISPER !== "1", "Requiere acceso a huggingface.co (E2E_WHISPER=1)");
  test.setTimeout(300_000);
  await login(page);
  await openItem(page, /Mi rutina de mañana en 30 segundos/);
  await page.getByRole("link", { name: "Abrir editor" }).click();
  await page.getByTestId("editor-file").setInputFiles(join(FIXTURES, "demo-voz.mp4"));

  await page.getByLabel("Modelo de voz").selectOption("tiny");
  await page.getByLabel("Idioma").selectOption("en");
  await page.getByRole("button", { name: "Generar subtítulos" }).click();
  await expect(page.getByText(/subtítulos generados/)).toBeVisible({ timeout: 240_000 });

  const texts = await page.getByTestId("segments").getByRole("textbox").evaluateAll((els) =>
    els.map((e) => (e as HTMLInputElement).value).join(" "),
  );
  expect(texts.toLowerCase()).toContain("country");

  await page.getByRole("button", { name: "Exportar y guardar versión" }).click();
  await expect(page).toHaveURL(/\?aviso=editado$/, { timeout: 90_000 });
  await expect(page.getByRole("link", { name: /Subtítulos \.srt \(Whisper\)/ })).toBeVisible();
});

test("compartir desde Android: el service worker guarda el clip en el dispositivo y abre el editor", async ({ page }) => {
  test.setTimeout(120_000);
  await login(page);
  // Esperar a que el service worker controle la página (como en la app instalada).
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);

  // Simula lo que hace Android al elegir «Compartir → Viral Factory»: POST multipart al share_target.
  const status = await page.evaluate(async (b64) => {
    const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    const form = new FormData();
    form.append("video", new File([bytes], "mi-clip.mp4", { type: "video/mp4" }));
    const res = await fetch("/compartir/recibir", { method: "POST", body: form });
    return { url: res.url, redirected: res.redirected };
  }, (await import("node:fs")).readFileSync(join(FIXTURES, "demo-vertical.mp4")).toString("base64"));
  expect(status.url).toMatch(/\/compartir$/);

  await page.goto("/compartir");
  await expect(page.getByTestId("shared-preview")).toBeVisible();
  await expect(page.getByText(/mi-clip\.mp4/)).toBeVisible();
  await page.getByLabel("Título").fill("Clip desde la galería");
  await page.getByRole("button", { name: "Crear y abrir el editor" }).click();

  await expect(page).toHaveURL(/\/biblioteca\/[0-9a-f-]{36}\/editor\?compartido=1$/);
  await expect(page.getByTestId("editor-preview")).toBeVisible({ timeout: 20_000 });
  await page.getByRole("button", { name: "Exportar y guardar versión" }).click();
  await expect(page).toHaveURL(/\?aviso=editado$/, { timeout: 90_000 });
  await expect(page.getByRole("heading", { name: "Clip desde la galería" })).toBeVisible();

  // Tras guardar, el clip local se borra del dispositivo.
  await page.goto("/compartir");
  await expect(page.getByText("No hay ningún clip compartido")).toBeVisible();
});

test("sin service worker, el servidor no acepta el vídeo compartido: solo redirige", async ({ request }) => {
  const res = await request.post("/compartir/recibir", {
    multipart: { video: { name: "x.mp4", mimeType: "video/mp4", buffer: Buffer.from("no-se-lee") } },
    maxRedirects: 0,
  });
  expect(res.status()).toBe(303);
  expect(res.headers()["location"]).toContain("/compartir?error=sin-sw");
});
