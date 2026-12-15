# Límites de los planes gratuitos y cómo los manejamos

Son valores orientativos: los planes gratuitos cambian, así que habrá que comprobarlos en cada servicio antes de desplegar.

| Servicio | Límite relevante | Cómo lo manejamos |
|---|---|---|
| Supabase Free | ~500 MB de base de datos, ~1 GB de Storage, 50 MB por archivo; el proyecto se pausa tras unos 7 días sin uso | Solo se sube la versión final; límite de 50 MB por archivo en el bucket y en la app; limpieza de archivos tras publicar (fase posterior, siempre con confirmación) |
| Vercel Hobby | Uso **no comercial**; cron como mucho **una vez al día** | El cron diario procesa la cola. Las publicaciones **inmediatas** se procesan al pulsar «Publicar». Las **programadas** se publican en el siguiente ciclo del cron o al pulsar «Procesar cola». En la fase 4, YouTube permite subir en privado con fecha de publicación propia, lo que evita depender del cron |
| YouTube Data API | 10 000 unidades diarias por proyecto; una subida consume buena parte | Tendencias: 1 unidad por consulta. Suficiente para unos pocos vídeos al día |
| Gemini (nivel gratuito) | Límites por minuto y por día; posible uso de datos para mejorar el servicio | Límite diario propio aplicado en la base de datos (`reserve_ai_call`, configurable hasta 500); error claro si Google devuelve 429; modo manual como alternativa |
| Gemini TTS (voz del vídeo animado) | Límite diario propio **por modelo**; con la clave de prueba se observaron unas 10 voces al día con `gemini-2.5-flash-preview-tts` (orientativo). Se reinicia a medianoche, hora del Pacífico | Cada vídeo hace **una** petición. La voz ya generada se guarda en el móvil (últimas 12) y repetir el montaje o «Escuchar» no gasta. Si la principal agota su límite, se usa la reserva `gemini-3.1-flash-tts-preview` (probada: sigue el tono y no lee la indicación), con su propio límite. Un contador muestra las voces usadas hoy y la hora de reinicio. Si se agotan las dos, voz Piper del móvil |
| Gemini saturado (503) | A veces el modelo responde «high demand» | Texto: se reintenta con `gemini-flash-lite-latest`. Voz: se reintenta una vez a los pocos segundos |
| Hugging Face (modelo Whisper) | Descarga pública sin cuenta; el modelo pesa decenas de MB | Se descarga una vez por dispositivo y queda en caché. Modelo «Rápido» (tiny) para móviles modestos |
| Wikipedia (Wikimedia REST, lo más leído) | Pública y sin clave; pide identificarse con un User-Agent y no abusar | Una consulta como mucho cada 6 horas por usuario (normalmente una al día), con User-Agent propio |
| Radar automático | Usa Gemini una vez al día | Solo si lo activas; cuenta 1 uso del límite diario de IA; el cron dispone de 120 s |
| Pixabay API | ~100 peticiones por minuto; resultados cacheables 24 h | Solo se busca al pulsar «Buscar»; error claro si responde 429 |
| Datos móviles (vídeos de Pixabay) | Cada escena descarga un clip de unos 5–20 MB | Se elige la versión más ligera que sirve para 9:16; mejor generar con Wi-Fi |
| Voz Piper | La voz pesa ~63 MB; la generación usa CPU del móvil | Se descarga una vez y queda en caché; la duración total se limita a 180 s |
| Procesado en el móvil | Memoria y batería del dispositivo | Máximo de duración configurable (180 s por defecto); el vídeo exportado no puede superar 50 MB |
| GitHub Actions | Minutos gratuitos limitados en repos privados | La CI solo ejecuta pruebas, sin despliegues |

## Modo gratuito

Está activado por defecto. Mientras lo esté, la base de datos **rechaza** cualquier proveedor marcado como de pago y cualquier trabajo de pago, aunque la app intentara usarlos. Desactivarlo exige escribir `DESACTIVAR` y queda en la auditoría. Ni siquiera desactivado se gasta nada sin una autorización explícita para cada caso, que se diseñará si algún día añades un proveedor de pago.
