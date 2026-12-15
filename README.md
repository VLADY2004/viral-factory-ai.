# Viral Factory Lite

PWA *mobile-first*, en español e instalable en Android, para **editar, revisar, aprobar y publicar vídeos verticales** sin perder nunca el control humano. Esta es la **versión gratuita**: su objetivo es costar 0 €.

> **Regla de oro:** nada se publica sin una aprobación humana explícita, ligada a la versión exacta del archivo, el título, la descripción, las etiquetas, el comentario fijado, la plataforma, la cuenta, la privacidad y la fecha. Si cualquiera de esos datos cambia, la aprobación se invalida sola.

## Estado actual: fases 0 a 4 + vídeo automático + vídeo animado

| Funciona y está probado | Todavía no (fase prevista) |
|---|---|
| Registro e inicio de sesión (Supabase Auth) | Publicación automática por API (opcional; hoy publicas tú con el kit) |
| Panel de inicio, biblioteca y versiones inmutables con hash SHA-256 | Calendario y analíticas con aprendizaje (5) |
| **Editor en el móvil** (fase 2): recorte, encuadre 9:16 arrastrando, exportación MP4/H.264 en el dispositivo | Instagram y TikTok (6, opcional) |
| **Subtítulos automáticos con Whisper** en el dispositivo (fase 2), editables, con estilo y descarga `.srt` | Ollama (IA local) como alternativa a Gemini |
| **Compartir desde la galería de Android** (fase 2) con la app instalada | |
| **Tendencias reales de YouTube** (fase 3) por país y categoría, sin duplicados, con filtro de cortos | |
| **Ideas, guion + 5 hooks y título/descripción/hashtags con IA** (fase 3): Gemini gratuito o modo manual | |
| **Vídeo automático sin grabar**: guion → escenas → vídeos de archivo libres (Pixabay) → voz sintética Piper → montaje 9:16 con subtítulos, todo en el dispositivo | |
| **Vídeo animado**: tema → guion visual con IA (escenas, plantillas animadas, tono y voz) → voz natural de Gemini (9 voces: divertida, grave, de miedo, épica…; voz de reserva al agotar el límite diario, voces guardadas en el móvil y contador de uso) → animación, música y efectos generados por código → montaje 9:16 en el dispositivo | |
| **Radar de tendencias** (fase 4): YouTube + lo más leído en Wikipedia + lo que pegues de TikTok, con tu nicho → 3-5 vídeos originales con hook, «por qué ahora» y «tu aporte». Botón o ciclo diario | |
| **Kit para publicar a mano** (fase 4) en YouTube Shorts, TikTok e Instagram Reels: archivo aprobado, textos por red con hashtags, comentario para fijar, «Compartir a…» de Android, descarga y aviso de contenido IA | |
| **«Ya lo publiqué»** (fase 4): registra el enlace, consume la aprobación una sola vez y bloquea duplicados | |
| Límite diario de IA aplicado en la base de datos | |
| El servidor mide cada vídeo (formato, duración, resolución, códecs) y solo él registra versiones y QC | |
| Control de calidad automático (9:16, duración, tamaño, resolución, códec, audio) | |
| Sala de aprobación con huella e invalidación automática | |
| Publicación **simulada** que recorre todo el flujo de seguridad | |
| Cola de trabajos con reintentos, cron protegido y auditoría inmutable | |
| Modo gratuito bloqueado en la base de datos | |
| PWA instalable, con página sin conexión | |

### Editor (fase 2)

- Todo se procesa **en el dispositivo** con [Mediabunny](https://mediabunny.dev) (WebCodecs). El clip original **no se sube**: solo el vídeo final exportado.
- Salida vertical 9:16 a 1080×1920 (o 720×1280 si el clip tiene menos detalle). Si el dispositivo no puede codificar H.264 se usa WebM (VP9/VP8). Si no puede codificar nada, el editor lo avisa y puedes subir el vídeo sin editar.
- **Subtítulos:** Whisper (Transformers.js) en un *worker* del navegador. La primera vez descarga el modelo desde Hugging Face (sin cuenta) y queda en la caché del navegador. El motor ONNX lo sirve la propia app (`public/vendor/ort`, copiado de `node_modules` en `predev`/`prebuild`), no un CDN de terceros. Los subtítulos se dibujan con el mismo código en la vista previa y en la exportación.
- Cada versión editada guarda su **receta** (recorte, encuadre, estilo) y sus subtítulos. Como los subtítulos van incrustados, cualquier corrección produce un archivo distinto y obliga a aprobar de nuevo.
- **Compartir desde Android:** el `share_target` del manifest envía el vídeo al service worker, que lo guarda solo en IndexedDB (se descarta a la hora) y abre «Clip compartido». Solo funciona con la app **instalada desde HTTPS**, es decir, después de desplegarla.

### Vídeo automático (sin grabar)

- **Flujo:** la pieza necesita un guion. En *Vídeo automático* lo repartes en escenas (por frases, con Gemini o en modo manual), eliges para cada escena un vídeo de archivo, generas, revisas el resultado y lo guardas como versión nueva. Pasa por el control de calidad y la aprobación de siempre.
- **Vídeos de archivo: [Pixabay](https://pixabay.com/service/license-summary/)** (gratis, uso también comercial, sin atribución obligatoria; la app enlaza al vídeo original igualmente). La búsqueda la hace el servidor con `PIXABAY_API_KEY`; el móvil descarga cada clip directamente de `cdn.pixabay.com` (permite CORS) solo para el montaje. Se elige la versión más ligera que sirve para 9:16 (normalmente 720p, 5–20 MB). **Probado con una clave real**: búsquedas y descargas funcionan.
- **Voz: [Piper](https://github.com/rhasspy/piper)** en el navegador. El texto se convierte en fonemas con espeak-ng compilado a WebAssembly (`@diffusionstudio/piper-wasm`, servido desde `public/vendor/piper`) y la voz se genera con onnxruntime-web en un *worker*. La voz (~63 MB) se descarga una vez de Hugging Face y queda en la Cache API. Solo se ofrecen voces cuya licencia permite uso comercial: `es_MX-claude-high` (Apache-2.0), `es_MX-ald-medium` (Unlicense) y `es_ES-davefx-medium` (CC0). **Probado de verdad**: la voz generada se transcribió con Whisper y se entiende.
- **Montaje:** cada escena dura lo que su voz más una pausa; el vídeo se recorta a 9:16 (720×1280, 30 fps) con un zoom lento y se repite si es más corto que la voz. Los subtítulos salen del propio texto. Salida MP4 H.264 + AAC, o WebM VP9/VP8 + Opus si el dispositivo no codifica AAC (por ejemplo, Chromium sin códecs propietarios).
- **No se mezclan vídeos de otros canales** (como los de tendencias): tienen derechos de autor. Las tendencias sirven solo de inspiración.
- **Contenido sintético:** antes de guardar hay que confirmar que se marcará como «contenido alterado o sintético» al publicar. La receta guarda `voice.synthetic = true` y la versión queda como «Automático · voz sintética».

### Vídeo animado (motion graphics, sin grabar)

- **Flujo:** en *Vídeo animado* eliges tono (o que lo elija la IA) y duración, y la IA escribe el **guion visual**: lo que dice la voz en cada escena, qué animación usar y qué palabras resaltar. Sin IA, también puedes repartir tu guion en escenas. Todo se puede editar. Después generas, revisas y guardas como versión nueva, con QC y aprobación como siempre.
- **9 plantillas animadas** dibujadas en un `<canvas>` 1080×1920 (`src/lib/media/motion-draw.ts`): portada con emoji, texto de impacto, número que cuenta, lista con ✓, chat que se escribe solo, teléfono con progreso, pregunta con botón pulsado, línea de tiempo y cita. Cada momento clave (cada ✓, el clic, el golpe) cae en la palabra que lo menciona. Subtítulos palabra por palabra con palabras resaltadas.
- **5 tonos** (divertido, misterio, serio, inspirador, tecnología) con colores, **música** y **efectos** propios. La música y los efectos (whoosh, pop, ding, golpe, tecleo, subida…) se **sintetizan por código** en el móvil (`motion-audio.ts`): no hay derechos de terceros. La música baja sola mientras habla la voz.
- **Voz natural: Gemini TTS** (`gemini-2.5-flash-preview-tts`, gratis con la misma `GEMINI_API_KEY`) mediante `POST /api/voz`: exige sesión, cuenta en el límite diario de IA (operación `tts`), no guarda el audio y devuelve PCM. Se genera toda la narración de una vez (suena más fluida) y la app encaja cada escena en las pausas reales de la voz. 9 voces: divertido/a, muy emocionado, cercana, narrador serio, presentadora, miedo (grave), misterio (susurro) y épico. Botón «Escuchar» para probarlas. Si Gemini está saturado o se acaba el límite, se puede usar la voz Piper del móvil.
- **Probado con claves reales:** guion visual de Gemini para dos temas (eligió por sí solo el tono y la voz adecuados), voz real, alineación, música, efectos y montaje; la voz se transcribió con Whisper para comprobar que no lee instrucciones. Hallazgos que ya están resueltos en el código: el modelo de voz más nuevo de Google leía en voz alta la indicación de estilo (se usa el 2.5) y con «:» en la indicación también pasaba (se quitaron); `gemini-flash-latest` a veces responde 503 por saturación (se reintenta con `gemini-flash-lite-latest`); el modelo ligero devolvió una vez JSON roto (ahora se pide **salida estructurada** con un esquema JSON).
- **Contenido sintético:** como en el vídeo automático, hay que confirmar que se marcará al publicar; la receta (`kind: "motion"`) guarda el guion visual, la voz (`synthetic: true`) y la línea de tiempo.

### Tendencias e IA (fase 3)

- **Tendencias:** YouTube Data API v3 (`videos.list`, `chart=mostPopular`), 1 unidad de cuota por consulta de las 10 000 diarias gratuitas. La clave va en la cabecera `x-goog-api-key`, nunca en la URL. **Probado con una clave real** (México: 50 vídeos, 15 de ellos de 3 minutos o menos).
- **IA automática:** Google Gemini por su API REST oficial (`generateContent` con salida JSON). Modelo por defecto `gemini-flash-latest`, cambiable con `GEMINI_MODEL`. **Probado con una clave real** (ideas, guion visual, texto de publicación y radar); si el modelo está saturado (503) se usa `gemini-flash-lite-latest`.
- **Modo manual (siempre gratis):** la app te da el texto para pegarlo en cualquier chat de IA y tú pegas la respuesta. Se valida igual que la de Gemini.
- **Seguridad de la IA:** los textos de terceros (tendencias, guiones) van delimitados como datos, no como órdenes; la respuesta debe ser JSON con un formato fijo y límites de longitud (Zod); el resultado es solo un **borrador** que tú revisas y guardas. La IA nunca aprueba ni publica, y cualquier texto que cambies en un destino aprobado invalida la aprobación.
- **Límite diario:** `reserve_ai_call()` cuenta y reserva cada uso de forma atómica en la base de datos; el navegador no puede escribir en `ai_usage`. Se configura en *Configuración → Asistente de IA*.
- **Pruebas sin claves:** `VFA_FAKE_PROVIDERS=1` activa proveedores simulados en local y en CI. Nunca se activan en Vercel.

### Radar y kit para publicar (fase 4)

- **Radar:** *Más → Radar de tendencias*. Fuentes: vídeos más vistos de YouTube en tu país (tu clave), artículos más leídos ayer en Wikipedia en español (API pública de Wikimedia, sin clave) y los hashtags o sonidos que copies a mano de *TikTok Creative Center* (TikTok no ofrece estas listas gratis por API y no se hace *scraping*). Con tu nicho, la IA propone vídeos **originales** (sin copiar ni usar material con derechos) con hook, por qué funcionan hoy, tu aporte personal y el formato recomendado (animado o automático). «Crear vídeo» crea la pieza y abre el creador. **Probado con datos reales** (YouTube México + Wikipedia + Gemini).
- **Radar automático:** opcional; el cron diario genera una tanda al día para quien lo active y use Gemini. Cuenta 1 uso en el límite diario de IA (`reserve_ai_call_for`, solo servidor).
- **Publicar yo mismo:** en *Configuración* (o en el destino) se crean tres cuentas «Publicas tú» (YouTube, TikTok e Instagram). No se guarda ningún token ni contraseña. El flujo es el de siempre: destino → control de calidad → aprobación.
- **Kit:** solo para destinos **aprobados**. Muestra el archivo exacto aprobado, los textos tal cual se aprobaron adaptados a cada red (en TikTok e Instagram, descripción + hashtags, máx. 2200 caracteres comprobados en la base de datos), el comentario para fijar (forma parte de la huella), la visibilidad y fecha aprobadas, el aviso para marcar el contenido como IA y los pasos de subida.
- **«Ya lo publiqué»:** `register_manual_publication()` comprueba la aprobación vigente, la huella recalculada, que el enlace sea `https` del dominio de esa red, la fecha aprobada y los duplicados; consume la aprobación y lo audita. El publicador automático rechaza las cuentas manuales.

**La app no publica en tu nombre.** Las cuentas «simuladas» siguen existiendo para probar el flujo automático sin riesgo. En la pantalla de configuración, cada integración aparece como «pendiente de configuración», con los pasos para obtener su clave gratuita (ver [docs/obtener-claves-gratis.md](docs/obtener-claves-gratis.md)).

## Requisitos

- Node.js 22 o superior.
- Docker, solo para ejecutar Supabase en local.
- No necesitas ninguna cuenta ni clave para probar la app en local (las tendencias y la IA usan el modo manual o, en pruebas, proveedores simulados).

## Arranque rápido (todo en local)

```bash
npm install
npm run db:start      # arranca Supabase local (Docker) y aplica las migraciones
npm run env:local     # crea .env.local con las claves del Supabase LOCAL
npm run seed          # datos de demostración
npm run dev           # http://localhost:3000
```

Entra con **demo@viralfactory.local / Demo12345**. Los datos de demostración incluyen:

- una publicación pendiente en la sala de aprobación;
- una pieza ya publicada (simulada);
- un vídeo horizontal que no pasa el control de calidad (ábrelo en el editor para convertirlo a 9:16);
- una idea sin vídeo.

Para reiniciar los datos: `npm run db:reset && npm run seed`.

La app está desplegada en Vercel (con tu autorización) y Supabase en la nube; cada cambio que se fusiona en `main` se publica solo.

## Scripts

| Script | Qué hace |
|---|---|
| `npm run dev` / `build` / `start` | Desarrollo, build de producción y servidor |
| `npm run check` | Lint, tipos y pruebas unitarias |
| `npm test` | Pruebas unitarias (Vitest) |
| `npm run test:db` | Pruebas pgTAP de la base de datos: RLS, aprobaciones, duplicados, modo gratuito… |
| `npm run test:e2e` | E2E con Playwright en un Pixel 7 emulado (necesita `db:reset`, `seed` y `build` antes). Con `E2E_WHISPER=1` incluye la transcripción real (descarga ~40 MB de Hugging Face) |
| `npm run db:start` / `db:stop` / `db:reset` | Supabase local |
| `npm run db:types` | Regenera los tipos TypeScript a partir del esquema |
| `npm run seed` | Datos de demostración (se niega a ejecutarse contra una base de datos que no sea local) |
| `npm run env:local` | Crea `.env.local` a partir del Supabase local |

## Pruebas (resultado actual)

- **Base de datos (pgTAP): 103/103.** Cubre aislamiento entre usuarios, huella y su normalización, invalidación al cambiar caption, fecha o archivo, aprobación de un solo uso, bloqueo de duplicados, caducidad, auditoría inmutable, versiones inmutables, modo gratuito, rol lector y rol anónimo. Fase 2: el cliente no puede crear versiones ni informes de QC, registro atómico desde el servidor, versión de origen de la misma pieza, subtítulos privados e inmutables. Fase 3: límite diario de IA atómico, el cliente no puede escribir ni borrar `ai_usage`, el lector no usa IA, tendencias sin duplicados y miniaturas solo del CDN de YouTube. Vídeo automático: versiones con origen `auto` y subtítulos `tts`, auditados; orígenes desconocidos rechazados. Fase 4: el comentario fijado entra en la huella (sin comentario, la huella es idéntica a la anterior) y cambiarlo invalida la aprobación; «Ya lo publiqué» exige aprobación vigente, enlace https de la red correcta (rechaza dominios parecidos), fecha alcanzada y cuenta manual; consume la aprobación, no se registra dos veces y bloquea duplicados; límite de 2200 caracteres en TikTok/Instagram; el publicador automático rechaza cuentas manuales; sugerencias aisladas por usuario y `reserve_ai_call_for` solo para el servidor.
- **Unitarias (Vitest): 125/125.** Control de calidad (incluidos códecs y audio), medición del vídeo en el servidor, encuadre 9:16, recorte, subtítulos (normalizar, ajustar al recorte, dividir, SRT/VTT), receta de edición, publicador, seguridad del cron y máquina de estados. Fase 3: prompts (datos delimitados), validación de respuestas de IA, adaptadores de YouTube y Gemini con errores simulados (cuota, 404, bloqueos) y que la clave nunca va en la URL. Vídeo automático: reparto en escenas, línea de tiempo, subtítulos, receta (voz sintética obligatoria, solo voces revisadas) y adaptador de Pixabay (elección de calidad, solo `cdn.pixabay.com`, errores de clave). Vídeo animado: guion visual (plantillas, voces, sin «:» en los estilos), reparto sin IA, alineación con las pausas, momentos clave en la palabra que los menciona, efectos, música por estilo, mezcla sin saturar y con la música bajando bajo la voz; voz de Gemini (clave en cabecera, reintento sin audio, límite por minuto frente a diario); Gemini texto con salida estructurada, reintento sin esquema y modelo de reserva ante 503. Fase 4: Wikipedia (filtro de páginas especiales, día anterior con reserva, User-Agent propio, errores de red), nicho y hashtags pegados, prompt y validación del radar, esquema estructurado que conserva un campo llamado `format`, y kit por red (hashtags sin duplicar, límites, nombre de archivo). Voz: reserva al agotar el límite diario (no ante otros errores) y día de Google (medianoche del Pacífico, invierno y verano).
- **E2E (Playwright, Android emulado): 19/19** (con `E2E_WHISPER=1`; sin él, 18 + 1 omitida). Fase 1 más: editor (clip horizontal → 9:16 con subtítulo → versión editada con QC y `.srt`), **transcripción real con Whisper**, compartir desde Android a través del service worker, y que el servidor nunca acepta el vídeo compartido directamente. Fase 3: tendencias → ideas con IA → pieza → guion; modo manual con respuesta errónea y correcta; sugerir título y descripción sin guardar. Vídeo automático: escenas con IA → vídeos de archivo (horizontal recortado a 9:16) → voz → montaje → versión con QC, con audio y `.srt`. Con `E2E_PIPER=1` usa la voz Piper real (descarga ~63 MB). Vídeo animado: reparto sin IA → guion visual con IA → cambio de plantilla → voz por `/api/voz` → animación con música → versión 9:16 con QC, sonido y `.srt` (el contador de voces sube y repetir el montaje reutiliza la voz sin gastar); y `/api/voz` sin sesión no devuelve audio. Fase 4: nicho → radar → sugerencias en el radar y en Inicio → «Crear vídeo»; activar «Publicar yo mismo» → destino de TikTok con comentario → aprobación → kit con los textos exactos y descarga → enlace de otra red rechazado → registro → historial y auditoría.

La CI (`.github/workflows/ci.yml`) ejecuta todo esto en cada push. No despliega nada.

## Estructura

```
src/
  app/
    (app)/            pantallas privadas: inicio, biblioteca, aprobaciones, publicaciones,
                      cola, actividad, configuracion, mas
    (app)/biblioteca/[id]/editor/   editor en el dispositivo (fase 2)
    (app)/compartir/  clip recibido desde «Compartir» de Android
    (app)/tendencias, (app)/ideas   tendencias de YouTube e ideas (fase 3)
    (app)/radar        radar de tendencias con sugerencias (fase 4)
    (app)/biblioteca/[id]/kit/      kit para publicar a mano (fase 4)
    (app)/actions/    Server Actions validadas con Zod
    api/subtitulos/   descarga .srt de una versión (RLS)
    compartir/recibir respaldo del share target (no acepta el archivo)
    api/cron/jobs/    procesado de la cola (protegido con CRON_SECRET)
    login/, auth/     autenticación
    manifest.ts       manifest de la PWA
  components/         interfaz (kit propio, sin dependencias de UI)
  lib/supabase/       clientes (servidor con RLS, navegador, admin) y tipos generados
  lib/media/          encuadre, receta, subtítulos, exportación (Mediabunny), Whisper (worker)
  server/
    domain/           máquina de estados, control de calidad, etiquetas
    adapters/         adaptadores intercambiables (redes sociales, IA, tendencias, catálogo)
    ai/               prompts, esquemas de respuesta y ejecución con límite diario
    jobs/             cola y publicador
    security/         hash, comparación segura, autorización del cron
    media/            medición del vídeo en el servidor
  proxy.ts            refresco de sesión y protección de rutas (Next 16: "proxy" sustituye a "middleware")
supabase/
  migrations/         esquema SQL versionado
  tests/database/     pruebas pgTAP
scripts/              seed, fixtures de vídeo y generador de .env.local
tests/                unit/ y e2e/
docs/                 arquitectura, seguridad, claves gratuitas y límites
```

## Documentación

- [Arquitectura](docs/arquitectura.md)
- [Seguridad: garantías y dónde se aplican](docs/seguridad.md)
- [Cómo obtener las claves gratuitas](docs/obtener-claves-gratis.md)
- [Límites de los planes gratuitos](docs/limites-gratuitos.md)

## Licencias de terceros que se distribuyen con la app

- **espeak-ng y piper-phonemize** (fonetizador de la voz, en `public/vendor/piper`, compilado por `@diffusionstudio/piper-wasm`): GPL-3.0. Se sirven sin modificar; código fuente en [espeak-ng/espeak-ng](https://github.com/espeak-ng/espeak-ng), [rhasspy/piper-phonemize](https://github.com/rhasspy/piper-phonemize) y [diffusion-studio/piper-wasm](https://github.com/diffusion-studio/piper-wasm).
- **onnxruntime-web** (`public/vendor/ort`): MIT.
- **Voces Piper** (se descargan de Hugging Face en el dispositivo, no se incluyen en el repositorio): `es_MX-claude-high` Apache-2.0, `es_MX-ald-medium` Unlicense, `es_ES-davefx-medium` CC0.
- **Vídeos de Pixabay**: [licencia de contenido de Pixabay](https://pixabay.com/service/license-summary/). Se descargan bajo demanda, no se incluyen en el repositorio.
