// Acceso tipado a variables de entorno. Falla con un mensaje claro si falta algo obligatorio.

function required(name: string, value: string | undefined): string {
  if (!value) {
    throw new Error(
      `Falta la variable de entorno ${name}. Copia .env.example a .env.local y complétala (ver README).`,
    );
  }
  return value;
}

export const publicEnv = {
  // Se leen de forma literal para que Next.js las incruste en el cliente.
  supabaseUrl: () => required("NEXT_PUBLIC_SUPABASE_URL", process.env.NEXT_PUBLIC_SUPABASE_URL),
  supabasePublishableKey: () =>
    required("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY),
};

export const serverEnv = {
  supabaseSecretKey: () => required("SUPABASE_SECRET_KEY", process.env.SUPABASE_SECRET_KEY),
  cronSecret: () => process.env.CRON_SECRET ?? "",
  geminiApiKey: () => process.env.GEMINI_API_KEY ?? "",
  geminiModel: () => process.env.GEMINI_MODEL ?? "",
  geminiTtsModel: () => process.env.GEMINI_TTS_MODEL ?? "",
  geminiTtsFallbackModel: () => process.env.GEMINI_TTS_FALLBACK_MODEL ?? "",
  youtubeApiKey: () => process.env.YOUTUBE_API_KEY ?? "",
  pixabayApiKey: () => process.env.PIXABAY_API_KEY ?? "",
  youtubeOAuthClientId: () => process.env.YOUTUBE_OAUTH_CLIENT_ID ?? "",
  youtubeOAuthClientSecret: () => process.env.YOUTUBE_OAUTH_CLIENT_SECRET ?? "",
};
