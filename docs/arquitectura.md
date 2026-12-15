# Arquitectura

## Visión general

```
 ┌──────────── Tu Android / PC (navegador, PWA) ─────────────┐
 │  Next.js (React 19)                                        │
 │  - Subida directa a Storage con tu sesión (RLS)            │
 │  - Fase 2: FFmpeg.wasm + Whisper en el dispositivo         │
 └──────────────┬─────────────────────────────────────────────┘
                │ HTTPS
 ┌──────────────▼──────────────┐        ┌───────────────────────┐
 │ Next.js en el servidor      │        │ Adaptadores           │
 │ - proxy.ts (sesión)         │───────▶│ social: mock | YouTube│
 │ - Server Actions + Zod      │        │ (fase 4) | IG/TikTok  │
 │ - Publicador (service_role) │        │ catálogo de proveedores│
 │ - /api/cron/jobs            │        └───────────────────────┘
 └──────┬──────────────────────┘
        │ RLS (usuario) / service_role (solo publicador y cola)
 ┌──────▼───────────────────────────────────────────────┐
 │ Supabase                                              │
 │ Postgres: datos, máquina de estados, huellas,         │
 │           aprobaciones, cola, auditoría (triggers)    │
 │ Storage: bucket privado "media" (una carpeta/usuario) │
 │ Auth: email + contraseña                              │
 └───────────────────────────────────────────────────────┘
```

**Principio de diseño:** las reglas críticas viven en la base de datos (triggers y funciones `SECURITY DEFINER`), no solo en la app. Aunque el código de la app tuviera un error, Postgres rechaza publicar sin aprobación, duplicar o gastar con el modo gratuito activo.

## Flujo

```
idea → guion → edición → control de calidad → lista
                                  │
                    destino de publicación (versión + cuenta + textos + fecha)
                                  │  huella SHA-256
                                  ▼
                    pendiente de aprobación ──(persona aprueba esa huella)──▶ aprobado
                          ▲                                                    │
                          └──── cualquier cambio revoca la aprobación ─────────┤
                                                                               ▼
                          cola (publish) → start_publication() → verificar hash → adaptador
                                                                               │
                                                              publicada / fallida (auditada)
```

## Modelo de datos

| Tabla | Para qué |
|---|---|
| `profiles`, `settings` | Usuario, rol, modo gratuito, límites |
| `trends`, `ideas` | Tendencias e ideas (fase 3) |
| `content_items` | Pieza de contenido con su máquina de estados |
| `asset_versions` | Versiones de vídeo **inmutables** con SHA-256, códecs medidos por el servidor, versión de origen y receta de edición |
| `captions` | Subtítulos de una versión concreta (Whisper o manuales), inmutables |
| `qc_reports` | Resultado del control de calidad por versión |
| `social_accounts` | Cuentas (simuladas en fase 1; OAuth en fase 4, token en Vault) |
| `provider_configs` | Estado de proveedores; trigger de modo gratuito |
| `publication_targets` | «Esta versión, en esta cuenta, con este texto, en esta fecha» y su huella |
| `approvals` | Aprobación humana de una huella: vigente, revocada, consumida o caducada |
| `publications` | Publicación real con clave de idempotencia y bloqueo de duplicados |
| `jobs` | Cola con `FOR UPDATE SKIP LOCKED`, reintentos exponenciales e idempotencia |
| `post_metrics`, `ai_usage` | Métricas (simuladas por ahora) y uso de IA para respetar cuotas gratuitas |
| `audit_log` | Auditoría de solo inserción |

El esquema completo está en `supabase/migrations/`.

## Decisiones respecto al plan

- **Next.js 16** (la versión estable actual) en lugar de 15. Usa Cache Components: las lecturas de sesión van dentro de `<Suspense>`, y `proxy.ts` sustituye a `middleware.ts`.
- **Service worker escrito a mano** (`public/sw.js`) en lugar de Serwist. Es más simple, no depende de webpack y no guarda en caché ningún dato privado.
- **Sin n8n** en la versión gratuita. La cola vive en Postgres y la procesan Vercel Cron o el botón «Procesar cola».
- **Mediabunny (WebCodecs) en lugar de FFmpeg.wasm** para el editor (fase 2): usa el codificador del propio móvil, pesa mucho menos y su licencia (MPL-2.0) es más sencilla que la GPL de FFmpeg. También mide los vídeos en el servidor, sin binarios nativos.
- **Whisper con Transformers.js** en un *worker*; el motor ONNX se sirve desde la app y no desde un CDN.
- **Publicación con cuentas simuladas** en la fase 1. El adaptador de YouTube existe, pero rechaza publicar hasta la fase 4.

## Cola de trabajos

- `claim_jobs()` reclama trabajos con `SKIP LOCKED`, de modo que dos workers nunca cogen el mismo. También recupera trabajos bloqueados más de 15 minutos.
- `fail_job()` reintenta con espera exponencial (2, 4, 8… minutos). Las publicaciones **no** se reintentan a ciegas, porque la aprobación ya se consumió y hay que volver a aprobar.
- Vercel Hobby solo permite un cron al día. Ver [límites](limites-gratuitos.md).
