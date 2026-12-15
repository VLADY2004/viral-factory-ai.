/**
 * Datos de demostración para desarrollo local.
 *   npm run db:reset && npm run seed
 *
 * Seguridad: se niega a ejecutarse contra una base de datos que no sea local.
 * Casi todo se crea con la sesión del usuario demo (RLS y funciones de aprobación reales);
 * la clave secreta solo se usa para lo que en la app hace el servidor (cuenta simulada y publicación).
 */
import { createHash, randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createClient } from "@supabase/supabase-js";
import type { Database, Json } from "../src/lib/supabase/database.types";
import { runQualityChecks } from "../src/server/domain/qc";

export const DEMO_EMAIL = "demo@viralfactory.local";
export const DEMO_PASSWORD = "Demo12345";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";
const secretKey = process.env.SUPABASE_SECRET_KEY ?? "";

function fail(msg: string): never {
  console.error(`✗ ${msg}`);
  process.exit(1);
}

if (!url || !publishableKey || !secretKey) fail("Faltan variables en .env.local (ver README).");
if (!/^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(url)) {
  fail(`Por seguridad el seed solo se ejecuta contra Supabase local (URL actual: ${url}).`);
}

const admin = createClient<Database>(url, secretKey, { auth: { persistSession: false } });
const userClient = createClient<Database>(url, publishableKey, { auth: { persistSession: false } });

const FIXTURES = join(import.meta.dirname, "fixtures");
const VERTICAL = { file: "demo-vertical.mp4", width: 720, height: 1280, durationS: 4, audioCodec: "aac" as string | null };
const HORIZONTAL = { file: "demo-horizontal.mp4", width: 1280, height: 720, durationS: 3, audioCodec: null };

function check<T>(res: { data: T; error: { message: string } | null }, what: string): NonNullable<T> {
  if (res.error) fail(`${what}: ${res.error.message}`);
  return res.data as NonNullable<T>;
}

async function main() {
  // 1. Usuario demo
  const created = await admin.auth.admin.createUser({
    email: DEMO_EMAIL,
    password: DEMO_PASSWORD,
    email_confirm: true,
    user_metadata: { display_name: "Demo" },
  });
  if (created.error) {
    fail(`No se pudo crear el usuario demo (${created.error.message}). Si ya existe, ejecuta antes: npm run db:reset`);
  }
  const uid = created.data.user.id;
  const signIn = await userClient.auth.signInWithPassword({ email: DEMO_EMAIL, password: DEMO_PASSWORD });
  if (signIn.error) fail(`Login demo: ${signIn.error.message}`);

  // 2. Tendencias e ideas (simuladas)
  const trends = check(
    await userClient
      .from("trends")
      .insert([
        { source: "mock", region: "ES", category: "Fitness", title: "Rutinas de 10 minutos en casa", views: 1_250_000 },
        { source: "mock", region: "ES", category: "Cocina", title: "Recetas con 3 ingredientes", views: 980_000 },
        { source: "mock", region: "ES", category: "Ciencia", title: "Mitos sobre el café", views: 640_000 },
      ])
      .select("id, title"),
    "Tendencias",
  );
  check(
    await userClient.from("ideas").insert([
      { trend_id: trends[0].id, title: "3 errores al empezar en el gimnasio", angle: "Lista rápida con un error por plano" },
      { trend_id: trends[2].id, title: "Mito vs realidad: el café", angle: "Formato serie «Mito vs realidad»" },
      { title: "Mi rutina de mañana en 30 segundos", angle: "Time-lapse con texto en pantalla" },
    ]),
    "Ideas",
  );

  // 3. Cuenta de publicación SIMULADA (en la app la crea el servidor)
  const account = check(
    await admin
      .from("social_accounts")
      .insert({
        owner_id: uid,
        platform: "youtube",
        external_account_id: `mock-youtube-${uid.slice(0, 8)}`,
        display_name: "Cuenta de prueba (simulada)",
        status: "mock",
      })
      .select("id")
      .single(),
    "Cuenta simulada",
  );

  // 4. Piezas de contenido
  async function createItem(title: string, script: string, hooks: string[]) {
    return check(
      await userClient.from("content_items").insert({ title, script, hooks, selected_hook: hooks[0] ?? null }).select("id").single(),
      `Contenido «${title}»`,
    ).id;
  }

  async function advance(itemId: string, to: Database["public"]["Enums"]["content_status"][]) {
    for (const status of to) {
      check(await userClient.from("content_items").update({ status }).eq("id", itemId).select("id"), `Estado ${status}`);
    }
  }

  async function uploadVersion(itemId: string, fx: typeof VERTICAL) {
    const bytes = readFileSync(join(FIXTURES, fx.file));
    const path = `${uid}/${itemId}/${randomUUID()}.mp4`;
    check(
      await userClient.storage.from("media").upload(path, bytes, { contentType: "video/mp4", upsert: false }),
      "Subida de vídeo",
    );
    const sha256 = createHash("sha256").update(bytes).digest("hex");
    const qc = runQualityChecks({
      mimeType: "video/mp4",
      sizeBytes: bytes.byteLength,
      durationS: fx.durationS,
      width: fx.width,
      height: fx.height,
      videoCodec: "avc",
      audioCodec: fx.audioCodec,
      maxVideoSeconds: 180,
    });
    // Igual que la app: solo el servidor (service_role) registra versiones e informes de calidad.
    const version = check(
      await admin.rpc("register_asset_version", {
        p_actor: uid,
        p_content_item_id: itemId,
        p_storage_path: path,
        p_sha256: sha256,
        p_mime_type: "video/mp4",
        p_size_bytes: bytes.byteLength,
        p_duration_s: fx.durationS,
        p_width: fx.width,
        p_height: fx.height,
        p_video_codec: "avc",
        p_audio_codec: fx.audioCodec as string,
        p_source: "seed",
        p_parent_version_id: null as unknown as string,
        p_edit_recipe: null as unknown as Json,
        p_qc_checks: qc.checks as unknown as Json,
        p_qc_passed: qc.passed,
        p_qc_notes: "Datos de demostración",
      }),
      "Versión",
    ) as { id: string };
    return version.id;
  }

  // 4a. Pendiente de aprobación
  const gym = await createItem("3 errores al empezar en el gimnasio", "Error 1: no calentar…", [
    "¿Llevas meses sin ver resultados?",
    "El error nº 2 lo cometen casi todos",
  ]);
  await advance(gym, ["script", "editing"]);
  const gymV = await uploadVersion(gym, VERTICAL);
  await advance(gym, ["ready"]); // register_asset_version ya la pasó a "qc"
  check(
    await userClient.from("publication_targets").insert({
      content_item_id: gym,
      asset_version_id: gymV,
      platform: "youtube",
      social_account_id: account.id,
      title: "3 errores al empezar en el gimnasio #shorts",
      caption: "Guárdalo para tu próximo entreno.\n\n¿Cuál cometías tú?",
      tags: ["fitness", "gimnasio", "consejos"],
      privacy: "private",
      status: "awaiting_approval",
    }),
    "Destino pendiente",
  );

  // 4b. Aprobada y publicada (simulada)
  const recipe = await createItem("Receta rápida de 5 minutos", "Paso 1…", ["Cena lista en 5 minutos"]);
  await advance(recipe, ["script", "editing"]);
  const recipeV = await uploadVersion(recipe, VERTICAL);
  await advance(recipe, ["ready"]);
  const target = check(
    await userClient
      .from("publication_targets")
      .insert({
        content_item_id: recipe,
        asset_version_id: recipeV,
        platform: "youtube",
        social_account_id: account.id,
        title: "Cena en 5 minutos con 3 ingredientes",
        caption: "Receta completa en el vídeo.",
        tags: ["cocina", "receta"],
        privacy: "private",
        status: "awaiting_approval",
      })
      .select("id, fingerprint")
      .single(),
    "Destino publicado",
  );
  check(
    await userClient.rpc("approve_publication", { p_target_id: target.id, p_fingerprint: target.fingerprint }),
    "Aprobación",
  );
  const started = check(await admin.rpc("start_publication", { p_target_id: target.id, p_worker: "seed" }), "Inicio publicación") as {
    ok: boolean;
    publication_id: string;
  };
  if (!started.ok) fail(`La publicación demo fue rechazada: ${JSON.stringify(started)}`);
  check(
    await admin.rpc("complete_publication", {
      p_publication_id: started.publication_id,
      p_external_id: "mock_youtube_seed",
      p_response: { simulated: true },
    }),
    "Completar publicación",
  );
  check(
    await admin.from("post_metrics").insert({
      owner_id: uid,
      publication_id: started.publication_id,
      views: 1840,
      likes: 112,
      comments: 9,
      avg_view_duration_s: 12.4,
      is_mock: true,
    }),
    "Métricas simuladas",
  );

  // 4c. En edición con una versión que NO pasa el QC (horizontal)
  const coffee = await createItem("Mito vs realidad: el café", "¿El café deshidrata?", ["¿El café deshidrata? Spoiler: no"]);
  await advance(coffee, ["script", "editing"]);
  await uploadVersion(coffee, HORIZONTAL);

  // 4d. Solo idea
  await createItem("Mi rutina de mañana en 30 segundos", "", []);

  // 4e. Guion listo para el vídeo automático (sin grabar)
  await createItem(
    "3 datos curiosos del océano",
    "¿Sabías que no conocemos ni el 20 % del fondo del mar? Hay más agua dulce bajo el hielo que en todos los ríos. ¡Síguenos para más datos!",
    ["Esto no te lo enseñaron en el colegio"],
  );

  // 4f. Tema para el vídeo animado (guion visual, voz, música y efectos)
  await createItem(
    "La casa donde nadie duerme",
    "Dicen que en esta casa nadie duerme después de las tres. Los vecinos escuchan pasos en el pasillo. Nadie vive ahí desde hace años. ¿Te quedarías una noche?",
    ["Nadie aguanta despierto aquí"],
  );

  // 5. Cola
  check(
    await userClient.from("jobs").insert({ type: "demo", idempotency_key: `demo:${uid}` }),
    "Trabajo demo",
  );

  await userClient.auth.signOut();
  console.log("✓ Datos de demostración creados.");
  console.log(`  Inicia sesión en http://localhost:3000 con ${DEMO_EMAIL} / ${DEMO_PASSWORD}`);
}

main().catch((e) => fail(e instanceof Error ? e.message : String(e)));
