import { serverEnv } from "@/lib/env";

// Catálogo de proveedores de la versión gratuita. Ninguno es de pago.
// Si falta una clave, el proveedor aparece como "pendiente" con instrucciones para obtenerla.

export type ProviderKind = "llm" | "trends" | "stock" | "voice" | "social";
export type ProviderInfo = {
  id: string;
  kind: ProviderKind;
  name: string;
  isPaid: boolean;
  phase: number;
  status: "active" | "pending" | "planned";
  missing: string[];
  howTo: string[];
};

export function providerCatalog(): ProviderInfo[] {
  const gemini = serverEnv.geminiApiKey();
  const ytKey = serverEnv.youtubeApiKey();
  const pixabayKey = serverEnv.pixabayApiKey();
  const ytOAuth = serverEnv.youtubeOAuthClientId() && serverEnv.youtubeOAuthClientSecret();

  return [
    {
      id: "manual",
      kind: "llm",
      name: "Modo manual (sin IA)",
      isPaid: false,
      phase: 1,
      status: "active",
      missing: [],
      howTo: ["Siempre disponible: escribes tú los hooks, títulos y captions."],
    },
    {
      id: "gemini",
      kind: "llm",
      name: "Google Gemini (nivel gratuito)",
      isPaid: false,
      phase: 3,
      status: gemini ? "active" : "pending",
      missing: gemini ? [] : ["GEMINI_API_KEY"],
      howTo: [
        "Entra en aistudio.google.com/apikey con tu cuenta de Google y crea una API key.",
        "Usa el nivel gratuito, sin añadir facturación al proyecto.",
        "Ten en cuenta que en el nivel gratuito Google puede usar los datos enviados para mejorar sus productos.",
        "Guárdala como GEMINI_API_KEY (tipo Secret) en Vercel > Settings > Environment Variables, nunca en el código.",
        "Después elige «Google Gemini» en Asistente de IA, aquí en Configuración.",
      ],
    },
    {
      id: "ollama",
      kind: "llm",
      name: "Ollama (IA local en tu PC)",
      isPaid: false,
      phase: 3,
      status: "planned",
      missing: ["Ollama instalado en tu ordenador"],
      howTo: ["Alternativa 100 % local y gratuita; requiere un PC con memoria suficiente."],
    },
    {
      id: "youtube-trends",
      kind: "trends",
      name: "Tendencias de YouTube (Data API)",
      isPaid: false,
      phase: 3,
      status: ytKey ? "active" : "pending",
      missing: ytKey ? [] : ["YOUTUBE_API_KEY"],
      howTo: [
        "Crea un proyecto gratuito en Google Cloud Console.",
        "Activa “YouTube Data API v3” y crea una clave de API.",
        "Restringe la clave a esa API y guárdala como YOUTUBE_API_KEY (tipo Secret) en Vercel.",
        "No hace falta tarjeta: no aceptes la prueba de pago de Google Cloud.",
      ],
    },
    {
      id: "pixabay",
      kind: "stock",
      name: "Vídeos de archivo de Pixabay",
      isPaid: false,
      phase: 3,
      status: pixabayKey ? "active" : "pending",
      missing: pixabayKey ? [] : ["PIXABAY_API_KEY"],
      howTo: [
        "Crea una cuenta gratuita en pixabay.com (sin tarjeta).",
        "Con la sesión iniciada, abre pixabay.com/api/docs: en el apartado “Parameters”, junto a “key”, aparece tu clave.",
        "Guárdala como PIXABAY_API_KEY (tipo Secret) en Vercel.",
        "Los vídeos se pueden usar gratis, también en redes sociales, sin citar al autor (licencia de contenido de Pixabay).",
      ],
    },
    {
      id: "piper",
      kind: "voice",
      name: "Voz sintética Piper (en tu móvil)",
      isPaid: false,
      phase: 3,
      status: "active",
      missing: [],
      howTo: [
        "No necesita clave: la voz se genera en tu dispositivo.",
        "La primera vez descarga la voz elegida (unos 60 MB) desde Hugging Face y la guarda en el móvil.",
      ],
    },
    {
      id: "gemini-tts",
      kind: "voice",
      name: "Voces naturales de Gemini (vídeo animado)",
      isPaid: false,
      phase: 3,
      status: gemini ? "active" : "pending",
      missing: gemini ? [] : ["GEMINI_API_KEY"],
      howTo: [
        "Usa la misma clave gratuita de Gemini (GEMINI_API_KEY): no hace falta otra.",
        "Cada voz generada cuenta en tu límite diario de IA (Configuración). El nivel gratuito de Google también tiene su propio límite diario.",
        "Solo se envía el texto del guion; nunca tus vídeos. Si se acaba el límite, el vídeo animado usa la voz gratuita del móvil.",
      ],
    },
    {
      id: "youtube-publish",
      kind: "social",
      name: "Publicar en YouTube Shorts (OAuth)",
      isPaid: false,
      phase: 4,
      status: ytOAuth ? "pending" : "planned",
      missing: ytOAuth ? ["Integración de la fase 4"] : ["YOUTUBE_OAUTH_CLIENT_ID", "YOUTUBE_OAUTH_CLIENT_SECRET"],
      howTo: [
        "En el mismo proyecto de Google Cloud, configura la pantalla de consentimiento OAuth.",
        "Crea un “ID de cliente OAuth” de tipo aplicación web con la URL de retorno de la app.",
        "Los proyectos sin verificar pueden tener las subidas bloqueadas en privado: es compatible con nuestro flujo.",
        "Nunca se te pedirá la contraseña de YouTube: solo se usa OAuth.",
      ],
    },
    {
      id: "instagram",
      kind: "social",
      name: "Instagram Reels",
      isPaid: false,
      phase: 6,
      status: "planned",
      missing: ["Cuenta Business/Creator", "App de Meta revisada"],
      howTo: ["Fase opcional: requiere revisión de la app por Meta."],
    },
    {
      id: "tiktok",
      kind: "social",
      name: "TikTok",
      isPaid: false,
      phase: 6,
      status: "planned",
      missing: ["App de TikTok for Developers auditada"],
      howTo: ["Fase opcional: sin auditoría, TikTok suele permitir solo publicaciones privadas."],
    },
  ];
}
