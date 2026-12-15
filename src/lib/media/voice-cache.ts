// Caché de voces en el propio móvil (Cache Storage del navegador).
// La misma voz con el mismo texto no se vuelve a pedir a Gemini: repetir el montaje, cambiar una
// plantilla o volver a pulsar «Escuchar» no gasta el límite diario. Solo se guardan las últimas 12.
// El audio no sale del dispositivo y se puede borrar desde el navegador (datos del sitio).

const CACHE = "vfa-voz-v1";
const MAX_ENTRIES = 12;

export type CachedVoice = { pcm: ArrayBuffer; rate: number };

/** Clave estable: SHA-256 de la voz y las líneas (no incluye datos del usuario más allá del texto). */
export async function voiceCacheKey(preset: string, lines: string[]): Promise<string> {
  const data = new TextEncoder().encode(JSON.stringify(["v1", preset, lines.map((l) => l.trim())]));
  const hash = await crypto.subtle.digest("SHA-256", data);
  const hex = [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, "0")).join("");
  return `/__voz-cache/${hex}`;
}

function available(): boolean {
  return typeof caches !== "undefined" && typeof crypto?.subtle !== "undefined";
}

export async function getCachedVoice(key: string): Promise<CachedVoice | null> {
  if (!available()) return null;
  try {
    const res = await (await caches.open(CACHE)).match(key);
    if (!res) return null;
    return { pcm: await res.arrayBuffer(), rate: Number(res.headers.get("x-sample-rate") ?? 24_000) };
  } catch {
    return null;
  }
}

export async function putCachedVoice(key: string, voice: CachedVoice): Promise<void> {
  if (!available()) return;
  try {
    const cache = await caches.open(CACHE);
    await cache.put(
      key,
      new Response(voice.pcm.slice(0), {
        headers: { "content-type": "application/octet-stream", "x-sample-rate": String(voice.rate) },
      }),
    );
    // Cache Storage devuelve las claves en orden de inserción: se borran las más antiguas.
    const keys = await cache.keys();
    for (const old of keys.slice(0, Math.max(0, keys.length - MAX_ENTRIES))) await cache.delete(old);
  } catch {
    /* sin espacio o en modo privado: simplemente no se guarda */
  }
}
