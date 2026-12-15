# Cómo obtener las claves gratuitas

Para probar la app en local **no hace falta ninguna clave**. En la app desplegada, guarda cada clave en **Vercel → tu proyecto → Settings → Environment Variables**, con el tipo **Secret** (no en las variables compartidas del equipo). En local, en `.env.local`. **Nunca en el código, en GitHub ni en un chat.**

> Los planes gratuitos cambian. Antes de integrar cada servicio se comprobarán sus condiciones vigentes, y no se dará por funcionando nada que no se haya probado.

## Supabase en la nube (cuando autorices el despliegue)

1. Crea una cuenta en supabase.com y un proyecto en el plan **Free**.
2. En *Project Settings → API Keys* copia la URL del proyecto, la **publishable key** y la **secret key**.
3. Aplica las migraciones con `npx supabase link` y `npx supabase db push`. Lo haremos juntos.
4. En *Authentication*: activa la confirmación de correo, añade la URL de tu app a *Redirect URLs* y desactiva el registro después de crear tu cuenta.

## Gemini (fase 3, IA gratuita para ideas, guiones y textos)

1. Abre **aistudio.google.com/apikey** con tu cuenta de Google y acepta las condiciones.
2. *Create API key* y elige tu proyecto (por ejemplo `viral-factory`). **No actives la facturación** ni aceptes «Upgrade»: el nivel gratuito basta.
3. Guárdala en Vercel como `GEMINI_API_KEY` (Secret). Cuando Vercel ofrezca «Redeploy» puedes cancelar: se usará en el siguiente despliegue.
4. En la app: *Configuración → Asistente de IA → Proveedor: Google Gemini*.
5. Privacidad: en el nivel gratuito Google puede usar lo enviado para mejorar sus productos. La app solo envía temas, títulos y guiones; nunca vídeos ni datos personales. Si prefieres no enviar nada, usa el modo manual.
6. La **misma clave** sirve para las voces del vídeo animado (no hace falta otra). Opcional: `GEMINI_TTS_MODEL` para cambiar el modelo de voz (por defecto `gemini-2.5-flash-preview-tts`).

## YouTube Data API (fase 3, tendencias)

1. En Google Cloud Console **no aceptes la prueba de 300 $** (pide tarjeta). Ve directamente a *console.cloud.google.com/projectcreate* y crea un proyecto.
2. Activa **YouTube Data API v3** en *console.cloud.google.com/apis/library/youtube.googleapis.com*.
3. *Credenciales → Crear credenciales → Clave de API*. En «APIs a las que se puede acceder», elige solo **YouTube Data API v3**. El aviso de «cuenta de servicio» es para Gemini/Vertex: aquí no hace falta. En restricciones de aplicación deja «Ninguna» (las direcciones de Vercel cambian).
4. Guárdala en Vercel como `YOUTUBE_API_KEY` (Secret).
5. Si alguna vez se expone, en *Credenciales* abre la clave y pulsa **Regenerar clave**; después actualízala en Vercel.

## Pixabay (vídeo automático)

Pexels ha pausado las claves nuevas, así que usamos Pixabay, que también es gratis y sin tarjeta.

1. Crea una cuenta en **pixabay.com/es/accounts/register/** (o entra con Google).
2. Con la sesión iniciada, abre **pixabay.com/api/docs/**. En el apartado «Parameters», junto a `key`, aparece **tu clave** (números, un guion y letras).
3. Guárdala en Vercel como `PIXABAY_API_KEY` (Secret).
4. Límites: unas 100 búsquedas por minuto. La app solo busca cuando pulsas «Buscar».
5. Condiciones: no se puede enlazar directamente a sus archivos (la app los descarga al móvil) y hay que mostrar de dónde vienen los resultados («Vídeos de Pixabay»).

## YouTube OAuth (fase 4, publicar en tu canal)

1. En el mismo proyecto, configura la **pantalla de consentimiento OAuth**. Mientras esté en modo «prueba», añádete como usuario de prueba.
2. *Credenciales → ID de cliente de OAuth → Aplicación web*. URI de redirección: `https://<tu-app>/api/oauth/youtube/callback`.
3. Guarda `YOUTUBE_OAUTH_CLIENT_ID` y `YOUTUBE_OAUTH_CLIENT_SECRET`.
4. Ten en cuenta que, mientras Google no audite el proyecto, los vídeos subidos por API pueden quedar bloqueados en privado. Encaja con nuestro flujo, porque publicamos en privado y tú lo haces público.

## CRON_SECRET

Un secreto aleatorio que protege `/api/cron/jobs`. Genera uno con:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```
