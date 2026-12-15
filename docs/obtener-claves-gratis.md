# Cómo obtener las claves gratuitas

Para usar el MVP **no hace falta ninguna clave**: todo funciona en local con datos y cuentas simuladas. Estas claves solo se necesitarán en las fases indicadas. Guárdalas siempre en `.env.local` (o en las variables de entorno del hosting), **nunca en el código ni en GitHub**.

> Los planes gratuitos cambian. Antes de integrar cada servicio se comprobarán sus condiciones vigentes, y no se dará por funcionando nada que no se haya probado.

## Supabase en la nube (cuando autorices el despliegue)

1. Crea una cuenta en supabase.com y un proyecto en el plan **Free**.
2. En *Project Settings → API Keys* copia la URL del proyecto, la **publishable key** y la **secret key**.
3. Aplica las migraciones con `npx supabase link` y `npx supabase db push`. Lo haremos juntos.
4. En *Authentication*: activa la confirmación de correo, añade la URL de tu app a *Redirect URLs* y desactiva el registro después de crear tu cuenta.

## Gemini (fase 3, IA gratuita para hooks y captions)

1. Entra en Google AI Studio con tu cuenta de Google.
2. Crea una API key **sin activar la facturación** del proyecto, para quedarte en el nivel gratuito.
3. Guárdala como `GEMINI_API_KEY`.
4. En el nivel gratuito Google puede usar el contenido enviado para mejorar sus productos. Si no te parece bien, la alternativa es Ollama en tu PC.

## YouTube Data API (fase 3, tendencias)

1. En Google Cloud Console crea un proyecto gratuito.
2. *APIs y servicios → Biblioteca →* activa **YouTube Data API v3**.
3. *Credenciales → Crear credenciales → Clave de API*. Restríngela a YouTube Data API v3.
4. Guárdala como `YOUTUBE_API_KEY`.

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
