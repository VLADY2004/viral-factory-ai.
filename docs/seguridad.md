# Seguridad: garantías y dónde se aplican

| Garantía | Dónde se aplica | Prueba |
|---|---|---|
| Nada se publica sin aprobación humana explícita | `start_publication()` exige una aprobación `granted`; `publications.approval_id` es obligatorio y un trigger comprueba que esté consumida | pgTAP y E2E |
| La aprobación cubre el archivo, el título, el caption, las etiquetas, el comentario fijado, la plataforma, la cuenta, la privacidad y la fecha | `publication_fingerprint()`: SHA-256 de todos esos datos (con comentario vacío da la misma huella que la versión anterior, así que las aprobaciones existentes siguen valiendo) | pgTAP |
| Cualquier cambio invalida la aprobación | Trigger `revoke_on_fingerprint_change` y vuelta a «pendiente» | pgTAP y E2E |
| Se aprueba lo que se vio | `approve_publication(target, huella)` falla si la huella cambió entre ver y aprobar | pgTAP |
| Casilla de confirmación obligatoria | `required` en el formulario y validación Zod en el servidor | E2E |
| Aprobación de un solo uso y con caducidad | Estado `consumed` y `expires_at` (7 días por defecto, o la fecha programada + 1 h) | pgTAP |
| El archivo publicado es el aprobado | El publicador descarga el archivo y recalcula el SHA-256 antes de llamar a la red social | Vitest |
| Sin publicaciones duplicadas | Índice único (versión, plataforma, cuenta) para publicaciones activas, `idempotency_key` y clave de trabajo `publish:<aprobación>` | pgTAP |
| Versiones inmutables | Trigger que impide modificarlas y Storage sin política UPDATE | pgTAP |
| El hash no lo decide el cliente | El servidor descarga lo subido y calcula el hash y el tamaño | E2E |
| Los metadatos y el QC no los decide el cliente | El servidor mide formato, duración, resolución y códecs (`src/server/media/probe.ts`). Desde la fase 2 el cliente **no puede insertar** en `asset_versions` ni en `qc_reports`: solo `register_asset_version()` (exclusiva de `service_role`) los crea, junto con subtítulos y auditoría, en una transacción | pgTAP y E2E |
| Subtítulos ligados a la versión exacta | Tabla `captions` (una por versión, inmutable). Al ir incrustados en el vídeo, corregirlos crea un archivo nuevo y obliga a aprobar otra vez | pgTAP y E2E |
| El clip original no sale del dispositivo | Edición y transcripción en el navegador; «Compartir» lo guarda solo en IndexedDB (1 h). `/compartir/recibir` en el servidor solo redirige y no lee el archivo | E2E |
| Sin CDN de terceros para Whisper | El motor ONNX se sirve desde la propia app; solo el modelo se descarga de Hugging Face | revisión |
| Aislamiento entre usuarios | RLS en todas las tablas y Storage por carpeta `<id_usuario>/…` | pgTAP |
| El rol anónimo no ve nada | `REVOKE ALL` sobre las tablas para `anon` | pgTAP |
| Roles | `owner`, `admin`, `editor`, `reviewer` y `viewer`; solo `owner`, `admin` y `reviewer` aprueban; el usuario no puede cambiar su rol | pgTAP |
| Nunca gastar sin autorización | Modo gratuito activo por defecto: triggers rechazan proveedores y trabajos de pago; desactivarlo exige escribir `DESACTIVAR` y queda auditado | pgTAP |
| Auditoría | `audit_log` de solo inserción (triggers bloquean UPDATE, DELETE y TRUNCATE) | pgTAP |
| La IA solo propone borradores | Las respuestas (Gemini o pegadas en modo manual) se validan con Zod (JSON con formato fijo y límites de longitud) y solo rellenan campos; guardar sigue las reglas de siempre y un cambio en un destino aprobado invalida la aprobación | Vitest y E2E |
| Inyección de instrucciones (*prompt injection*) | Títulos de tendencias, temas y guiones van dentro de `<datos>` (se eliminan etiquetas que intenten cerrarlo y caracteres de control) y el prompt indica que son datos, no órdenes. Aunque la IA obedeciera, no tiene herramientas: solo devuelve texto | Vitest |
| Límite diario de IA | `reserve_ai_call()` bloquea la fila de ajustes y cuenta los usos de hoy antes de llamar; el cliente no puede insertar ni borrar en `ai_usage`; el lector no puede usar IA | pgTAP |
| Claves de Google | Solo en variables de entorno del servidor; se envían en la cabecera `x-goog-api-key`, nunca en la URL (no aparecen en registros) | Vitest |
| Contenido externo | Miniaturas solo de `i*.ytimg.com` (comprobado en el código y con un `CHECK` en la base de datos); enlaces a YouTube con `rel="noreferrer noopener"` | pgTAP |
| Vídeos de archivo | La búsqueda la hace el servidor (la clave nunca llega al navegador). El servidor solo devuelve URLs `https://cdn.pixabay.com/…mp4` validadas, y el navegador vuelve a comprobar el origen antes de descargar. La descarga va sin cookies ni *referer* y el archivo solo se usa en el dispositivo para el montaje | Vitest |
| Voz del vídeo animado (`/api/voz`) | Exige sesión; valida voz (lista cerrada) y texto (máx. 10 líneas, 1400 caracteres); cada llamada pasa por `reserve_ai_call` (límite diario); la clave de Google solo en el servidor y en cabecera; el audio no se guarda en el servidor | Vitest y E2E |
| Respuestas de la IA | Gemini recibe un esquema JSON (salida estructurada) y además todo se valida con Zod; nada de la IA se guarda sin que el usuario lo revise | Vitest |
| Contenido sintético | La receta del vídeo automático y del animado exige `voice.synthetic = true`; no se puede guardar sin confirmar que se marcará como contenido sintético al publicar; la versión queda etiquetada | Vitest y E2E |
| Licencias | Solo voces Piper con licencia que permite uso comercial (revisadas en su MODEL_CARD). El fonetizador espeak-ng es GPL-3.0 y se distribuye sin modificar, con enlace a su código fuente | revisión |
| Proveedores simulados | `VFA_FAKE_PROVIDERS=1` solo funciona fuera de Vercel | Vitest |
| Permisos de la API explícitos | Cada tabla concede de forma explícita lo que necesita cada rol (`20261217000200_explicit_grants.sql`). Los proyectos nuevos de Supabase en la nube no los conceden solos, y la base local se configura igual para que las pruebas lo detecten. `anon` no tiene ningún permiso y nadie puede hacer `TRUNCATE` desde la API | pgTAP |
| Sin contraseñas sociales | Publicación manual: cuentas «Publicas tú» sin tokens ni contraseñas; la persona sube el vídeo desde la app oficial. Si algún día se conecta una red por API, será con OAuth y tokens en Supabase Vault (`token_secret_id`) | pgTAP |
| Publicación manual registrada | `register_manual_publication()`: aprobación vigente y no caducada, huella recalculada, enlace `https` del dominio exacto de la red (expresión regular anclada), no antes de la fecha aprobada (margen 15 min), cuenta manual; consume la aprobación una vez, índice único contra duplicados y auditoría `publication.manual_registered`. El kit solo muestra destinos aprobados y el archivo exacto aprobado (URL firmada 1 h) | pgTAP y E2E |
| Radar | Tendencias de terceros como datos delimitados (`<datos>`); las sugerencias son borradores aislados por usuario (RLS); el ciclo diario solo corre para quien lo activa y gasta con `reserve_ai_call_for()` (solo `service_role`); la respuesta del cron no incluye ids de usuario | pgTAP y Vitest |
| Cron protegido | `Authorization: Bearer <CRON_SECRET>` con comparación en tiempo constante; sin secreto, deniega | Vitest y E2E |
| Clave secreta solo en el servidor | `src/lib/supabase/admin.ts` importa `server-only`; solo la usan el publicador, la cola y el alta de cuentas | revisión |
| Seed seguro | Se niega a ejecutarse contra una URL que no sea `localhost` o `127.0.0.1` | revisión |
| Sin caché de datos privados | El service worker solo guarda la página sin conexión y los estáticos versionados | revisión |

## Limitaciones conocidas (pendientes)

- **Versiones antiguas de la fase 1** conservan los metadatos medidos por el navegador (`metadata_source = 'client'`). Todas las nuevas se miden en el servidor.
- **Medición en el servidor en memoria.** El servidor descarga el vídeo completo (máximo 50 MB) para medirlo y calcular el hash. Suficiente para el plan gratuito; con archivos mayores habría que hacerlo por tramos.
- **Equipo.** El MVP es para una sola persona: tú creas y apruebas. La regla «no aprobar tu propio contenido» se añadirá si incorporas equipo.
- **Registro abierto.** En producción conviene desactivar el registro (`enable_signup`) después de crear tu cuenta y activar la confirmación por correo.
- **Borrar la cuenta.** Si hay publicaciones, falla a propósito (las claves foráneas `restrict` protegen el historial). Falta un flujo de baja.
- **Límite de peticiones (rate limiting)** propio de la app: previsto para el endurecimiento final. Supabase Auth ya limita los intentos de login.
- **Webhooks entrantes:** no hay ninguno en esta versión. Si vuelve n8n, se validarán con HMAC, marca de tiempo y nonce.
