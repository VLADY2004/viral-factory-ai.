# Seguridad: garantías y dónde se aplican

| Garantía | Dónde se aplica | Prueba |
|---|---|---|
| Nada se publica sin aprobación humana explícita | `start_publication()` exige una aprobación `granted`; `publications.approval_id` es obligatorio y un trigger comprueba que esté consumida | pgTAP y E2E |
| La aprobación cubre el archivo, el título, el caption, las etiquetas, la plataforma, la cuenta, la privacidad y la fecha | `publication_fingerprint()`: SHA-256 de todos esos datos | pgTAP |
| Cualquier cambio invalida la aprobación | Trigger `revoke_on_fingerprint_change` y vuelta a «pendiente» | pgTAP y E2E |
| Se aprueba lo que se vio | `approve_publication(target, huella)` falla si la huella cambió entre ver y aprobar | pgTAP |
| Casilla de confirmación obligatoria | `required` en el formulario y validación Zod en el servidor | E2E |
| Aprobación de un solo uso y con caducidad | Estado `consumed` y `expires_at` (7 días por defecto, o la fecha programada + 1 h) | pgTAP |
| El archivo publicado es el aprobado | El publicador descarga el archivo y recalcula el SHA-256 antes de llamar a la red social | Vitest |
| Sin publicaciones duplicadas | Índice único (versión, plataforma, cuenta) para publicaciones activas, `idempotency_key` y clave de trabajo `publish:<aprobación>` | pgTAP |
| Versiones inmutables | Trigger que impide modificarlas y Storage sin política UPDATE | pgTAP |
| El hash no lo decide el cliente | El servidor descarga lo subido y calcula el hash y el tamaño | E2E |
| Aislamiento entre usuarios | RLS en todas las tablas y Storage por carpeta `<id_usuario>/…` | pgTAP |
| El rol anónimo no ve nada | `REVOKE ALL` sobre las tablas para `anon` | pgTAP |
| Roles | `owner`, `admin`, `editor`, `reviewer` y `viewer`; solo `owner`, `admin` y `reviewer` aprueban; el usuario no puede cambiar su rol | pgTAP |
| Nunca gastar sin autorización | Modo gratuito activo por defecto: triggers rechazan proveedores y trabajos de pago; desactivarlo exige escribir `DESACTIVAR` y queda auditado | pgTAP |
| Auditoría | `audit_log` de solo inserción (triggers bloquean UPDATE, DELETE y TRUNCATE) | pgTAP |
| Sin contraseñas sociales | Solo OAuth (fase 4); los tokens se guardarán en Supabase Vault (`token_secret_id`) | (fase 4) |
| Cron protegido | `Authorization: Bearer <CRON_SECRET>` con comparación en tiempo constante; sin secreto, deniega | Vitest y E2E |
| Clave secreta solo en el servidor | `src/lib/supabase/admin.ts` importa `server-only`; solo la usan el publicador, la cola y el alta de cuentas | revisión |
| Seed seguro | Se niega a ejecutarse contra una URL que no sea `localhost` o `127.0.0.1` | revisión |
| Sin caché de datos privados | El service worker solo guarda la página sin conexión y los estáticos versionados | revisión |

## Limitaciones conocidas (pendientes)

- **Metadatos de vídeo declarados por el navegador.** La duración y las dimensiones del control de calidad las mide el navegador en la fase 1. El hash y el tamaño sí los calcula el servidor. En la fase 2 se medirán con FFmpeg.
- **Equipo.** El MVP es para una sola persona: tú creas y apruebas. La regla «no aprobar tu propio contenido» se añadirá si incorporas equipo.
- **Registro abierto.** En producción conviene desactivar el registro (`enable_signup`) después de crear tu cuenta y activar la confirmación por correo.
- **Borrar la cuenta.** Si hay publicaciones, falla a propósito (las claves foráneas `restrict` protegen el historial). Falta un flujo de baja.
- **Límite de peticiones (rate limiting)** propio de la app: previsto para el endurecimiento final. Supabase Auth ya limita los intentos de login.
- **Webhooks entrantes:** no hay ninguno en esta versión. Si vuelve n8n, se validarán con HMAC, marca de tiempo y nonce.
