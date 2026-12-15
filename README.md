# Viral Factory Lite

PWA *mobile-first*, en español e instalable en Android, para **editar, revisar, aprobar y publicar vídeos verticales** sin perder nunca el control humano. Esta es la **versión gratuita**: su objetivo es costar 0 €.

> **Regla de oro:** nada se publica sin una aprobación humana explícita, ligada a la versión exacta del archivo, el título, la descripción, las etiquetas, la plataforma, la cuenta, la privacidad y la fecha. Si cualquiera de esos datos cambia, la aprobación se invalida sola.

## Estado actual: fases 0 y 1 (MVP con datos de prueba)

| Funciona y está probado | Todavía no (fase prevista) |
|---|---|
| Registro e inicio de sesión (Supabase Auth) | Edición en el móvil con FFmpeg.wasm y subtítulos con Whisper (2) |
| Panel de inicio, biblioteca y versiones inmutables con hash SHA-256 | Compartir clips desde la galería de Android (2) |
| Subida de vídeo directa a Storage privado, con hash calculado en el servidor | Tendencias reales e IA gratuita (Gemini u Ollama) (3) |
| Control de calidad automático (9:16, duración, tamaño, resolución) | **Publicación real en YouTube** mediante OAuth (4) |
| Sala de aprobación con huella e invalidación automática | Calendario y analíticas con aprendizaje (5) |
| Publicación **simulada** que recorre todo el flujo de seguridad | Instagram y TikTok (6, opcional) |
| Cola de trabajos con reintentos, cron protegido y auditoría inmutable | Despliegue (**solo con tu autorización**) |
| Modo gratuito bloqueado en la base de datos | |
| PWA instalable, con página sin conexión | |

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
- un vídeo horizontal que no pasa el control de calidad;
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
| `npm run test:e2e` | E2E con Playwright en un Pixel 7 emulado (necesita `db:reset`, `seed` y `build` antes) |
| `npm run db:start` / `db:stop` / `db:reset` | Supabase local |
| `npm run db:types` | Regenera los tipos TypeScript a partir del esquema |
| `npm run seed` | Datos de demostración (se niega a ejecutarse contra una base de datos que no sea local) |
| `npm run env:local` | Crea `.env.local` a partir del Supabase local |

## Pruebas (resultado actual)

- **Base de datos (pgTAP): 36/36.** Cubre aislamiento entre usuarios, huella y su normalización, invalidación al cambiar caption, fecha o archivo, aprobación de un solo uso, bloqueo de duplicados, caducidad, auditoría inmutable, versiones inmutables, modo gratuito, rol lector y rol anónimo.
- **Unitarias (Vitest): 22/22.** Cubre control de calidad, publicador (rechazos, hash distinto, adaptador sin configurar), seguridad del cron y una comprobación de que la máquina de estados TypeScript coincide con la de SQL.
- **E2E (Playwright, Android emulado): 6/6.** Cubre login obligatorio, flujo aprobar → publicar → auditoría, invalidación al editar, subida de vídeo con QC, PWA instalable y cron sin secreto.

La CI (`.github/workflows/ci.yml`) ejecuta todo esto en cada push. No despliega nada.

## Estructura

```
src/
  app/
    (app)/            pantallas privadas: inicio, biblioteca, aprobaciones, publicaciones,
                      cola, actividad, configuracion, mas
    (app)/actions/    Server Actions validadas con Zod
    api/cron/jobs/    procesado de la cola (protegido con CRON_SECRET)
    login/, auth/     autenticación
    manifest.ts       manifest de la PWA
  components/         interfaz (kit propio, sin dependencias de UI)
  lib/supabase/       clientes (servidor con RLS, navegador, admin) y tipos generados
  server/
    domain/           máquina de estados, control de calidad, etiquetas
    adapters/         adaptadores intercambiables (redes sociales, catálogo de proveedores)
    jobs/             cola y publicador
    security/         hash, comparación segura, autorización del cron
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
