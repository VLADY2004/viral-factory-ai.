# Viral Factory Lite

PWA *mobile-first*, en español e instalable en Android, para **editar, revisar, aprobar y publicar vídeos verticales** sin perder nunca el control humano. Esta es la **versión gratuita**: su objetivo es costar 0 €.

> **Regla de oro:** nada se publica sin una aprobación humana explícita, ligada a la versión exacta del archivo, el título, la descripción, las etiquetas, la plataforma, la cuenta, la privacidad y la fecha. Si cualquiera de esos datos cambia, la aprobación se invalida sola.

## Estado actual: fases 0, 1 y 2

| Funciona y está probado | Todavía no (fase prevista) |
|---|---|
| Registro e inicio de sesión (Supabase Auth) | Tendencias reales e IA gratuita (Gemini u Ollama) (3) |
| Panel de inicio, biblioteca y versiones inmutables con hash SHA-256 | **Publicación real en YouTube** mediante OAuth (4) |
| **Editor en el móvil** (fase 2): recorte, encuadre 9:16 arrastrando, exportación MP4/H.264 en el dispositivo | Calendario y analíticas con aprendizaje (5) |
| **Subtítulos automáticos con Whisper** en el dispositivo (fase 2), editables, con estilo y descarga `.srt` | Instagram y TikTok (6, opcional) |
| **Compartir desde la galería de Android** (fase 2) con la app instalada | Despliegue (**solo con tu autorización**) |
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

**Las cuentas sociales son simuladas.** Ninguna integración real está conectada ni se ha probado contra YouTube, Instagram o TikTok. En la pantalla de configuración, cada integración aparece como «pendiente de configuración», con los pasos para obtener su clave gratuita (ver [docs/obtener-claves-gratis.md](docs/obtener-claves-gratis.md)).

## Requisitos

- Node.js 22 o superior.
- Docker, solo para ejecutar Supabase en local.
- No necesitas ninguna cuenta ni clave para probar el MVP.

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

Para instalarla en Android hace falta HTTPS, es decir, desplegarla. **No se ha desplegado nada.** Ese paso se hará solo cuando lo autorices.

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

- **Base de datos (pgTAP): 53/53.** Cubre aislamiento entre usuarios, huella y su normalización, invalidación al cambiar caption, fecha o archivo, aprobación de un solo uso, bloqueo de duplicados, caducidad, auditoría inmutable, versiones inmutables, modo gratuito, rol lector y rol anónimo. Fase 2: el cliente no puede crear versiones ni informes de QC, registro atómico desde el servidor, versión de origen de la misma pieza, subtítulos privados e inmutables.
- **Unitarias (Vitest): 45/45.** Control de calidad (incluidos códecs y audio), medición del vídeo en el servidor, encuadre 9:16, recorte, subtítulos (normalizar, ajustar al recorte, dividir, SRT/VTT), receta de edición, publicador, seguridad del cron y máquina de estados.
- **E2E (Playwright, Android emulado): 11/11.** Fase 1 más: editor (clip horizontal → 9:16 con subtítulo → versión editada con QC y `.srt`), **transcripción real con Whisper**, compartir desde Android a través del service worker, y que el servidor nunca acepta el vídeo compartido directamente.

La CI (`.github/workflows/ci.yml`) ejecuta todo esto en cada push. No despliega nada.

## Estructura

```
src/
  app/
    (app)/            pantallas privadas: inicio, biblioteca, aprobaciones, publicaciones,
                      cola, actividad, configuracion, mas
    (app)/biblioteca/[id]/editor/   editor en el dispositivo (fase 2)
    (app)/compartir/  clip recibido desde «Compartir» de Android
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
    adapters/         adaptadores intercambiables (redes sociales, catálogo de proveedores)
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
