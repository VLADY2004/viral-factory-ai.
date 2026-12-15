# Límites de los planes gratuitos y cómo los manejamos

Son valores orientativos: los planes gratuitos cambian, así que habrá que comprobarlos en cada servicio antes de desplegar.

| Servicio | Límite relevante | Cómo lo manejamos |
|---|---|---|
| Supabase Free | ~500 MB de base de datos, ~1 GB de Storage, 50 MB por archivo; el proyecto se pausa tras unos 7 días sin uso | Solo se sube la versión final; límite de 50 MB por archivo en el bucket y en la app; limpieza de archivos tras publicar (fase posterior, siempre con confirmación) |
| Vercel Hobby | Uso **no comercial**; cron como mucho **una vez al día** | El cron diario procesa la cola. Las publicaciones **inmediatas** se procesan al pulsar «Publicar». Las **programadas** se publican en el siguiente ciclo del cron o al pulsar «Procesar cola». En la fase 4, YouTube permite subir en privado con fecha de publicación propia, lo que evita depender del cron |
| YouTube Data API | Cuota diaria por proyecto; una subida consume buena parte | Suficiente para unos pocos vídeos al día; se registrará el uso |
| Gemini (nivel gratuito) | Límites por minuto y por día; posible uso de datos para mejorar el servicio | Tabla `ai_usage` y límite diario configurable (`daily_ai_limit`); modo manual y Ollama como alternativas |
| Hugging Face (modelo Whisper) | Descarga pública sin cuenta; el modelo pesa decenas de MB | Se descarga una vez por dispositivo y queda en caché. Modelo «Rápido» (tiny) para móviles modestos |
| Procesado en el móvil | Memoria y batería del dispositivo | Máximo de duración configurable (180 s por defecto); el vídeo exportado no puede superar 50 MB |
| GitHub Actions | Minutos gratuitos limitados en repos privados | La CI solo ejecuta pruebas, sin despliegues |

## Modo gratuito

Está activado por defecto. Mientras lo esté, la base de datos **rechaza** cualquier proveedor marcado como de pago y cualquier trabajo de pago, aunque la app intentara usarlos. Desactivarlo exige escribir `DESACTIVAR` y queda en la auditoría. Ni siquiera desactivado se gasta nada sin una autorización explícita para cada caso, que se diseñará si algún día añades un proveedor de pago.
