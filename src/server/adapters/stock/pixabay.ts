// Vídeos de archivo de Pixabay (licencia de contenido de Pixabay: uso gratuito, también comercial,
// sin atribución obligatoria). https://pixabay.com/api/docs/
// - La clave va en la URL porque Pixabay no admite otra forma; la petición la hace solo el servidor.
// - Los archivos los descarga el navegador directamente de cdn.pixabay.com (permite CORS) al dispositivo,
//   solo para el montaje: no se enlazan en ninguna web (Pixabay no permite el hotlinking permanente).
import { AUTO_OUTPUT } from "@/lib/media/auto-recipe";
import { StockError, type StockClip, type StockProvider } from "./types";

const ENDPOINT = "https://pixabay.com/api/videos/";
const MAX_FILE_BYTES = 60 * 1024 * 1024;

type Rendition = { url?: string; width?: number; height?: number; size?: number; thumbnail?: string };
type Hit = {
  id?: number;
  pageURL?: string;
  tags?: string;
  duration?: number;
  user?: string;
  videos?: Partial<Record<"large" | "medium" | "small" | "tiny", Rendition>>;
};

/** Acepta solo URLs https de cdn.pixabay.com terminadas en .mp4; cualquier otra cosa se descarta. */
export function safeCdnUrl(url: string | undefined): string | null {
  if (!url) return null;
  try {
    const u = new URL(url);
    if (u.protocol !== "https:" || u.hostname !== "cdn.pixabay.com" || u.username || u.port) return null;
    if (!/^\/[A-Za-z0-9/_.-]+\.mp4$/.test(u.pathname) || u.pathname.includes("..")) return null;
    return `https://cdn.pixabay.com${u.pathname}`;
  } catch {
    return null;
  }
}

/**
 * Elige la versión más ligera que, recortada a 9:16 (720×1280), se amplíe como mucho ×1,8
 * (un 720p horizontal ya vale); si ninguna llega, la de mayor resolución. Descarta archivos de más de 60 MB.
 * Así cada escena descarga unos 5–20 MB en lugar de 40–70 MB.
 */
export function pickRendition(videos: Hit["videos"]): (Rendition & { url: string; width: number; height: number }) | null {
  const all = (["tiny", "small", "medium", "large"] as const)
    .map((k) => videos?.[k])
    .filter((r): r is Rendition & { url: string; width: number; height: number } => !!r?.url && !!r.width && !!r.height)
    .filter((r) => !r.size || r.size <= MAX_FILE_BYTES);
  if (!all.length) return null;
  const scale = (r: { width: number; height: number }) => Math.max(AUTO_OUTPUT.width / r.width, AUTO_OUTPUT.height / r.height);
  return all.find((r) => scale(r) <= 1.8) ?? all[all.length - 1];
}

export function mapPixabayHit(hit: Hit): StockClip | null {
  const r = pickRendition(hit.videos);
  const fileUrl = safeCdnUrl(r?.url);
  if (!hit.id || !r || !fileUrl || !hit.duration) return null;
  const thumb = hit.videos?.small?.thumbnail ?? hit.videos?.tiny?.thumbnail ?? hit.videos?.medium?.thumbnail;
  return {
    provider: "pixabay",
    id: String(hit.id),
    pageUrl: hit.pageURL?.startsWith("https://pixabay.com/") ? hit.pageURL : `https://pixabay.com/videos/id-${hit.id}/`,
    author: (hit.user ?? "Pixabay").slice(0, 120),
    width: r.width,
    height: r.height,
    durationS: hit.duration,
    fileUrl,
    thumbnailUrl: thumb && /^https:\/\/cdn\.pixabay\.com\//.test(thumb) ? thumb : null,
    sizeBytes: r.size ?? null,
    tags: (hit.tags ?? "").split(",").map((t) => t.trim()).filter(Boolean).slice(0, 10),
  };
}

export class PixabayProvider implements StockProvider {
  readonly id = "pixabay" as const;

  constructor(
    private readonly apiKey: string,
    private readonly fetchImpl: typeof fetch = fetch,
  ) {}

  async search(query: string, { perPage = 30 } = {}): Promise<StockClip[]> {
    if (!this.apiKey) throw new StockError("Falta PIXABAY_API_KEY.", "not_configured");
    const params = new URLSearchParams({
      key: this.apiKey,
      q: query.slice(0, 100),
      safesearch: "true",
      per_page: String(Math.min(Math.max(perPage, 3), 200)),
    });
    let res: Response;
    try {
      res = await this.fetchImpl(`${ENDPOINT}?${params}`, { signal: AbortSignal.timeout(15_000), cache: "no-store" });
    } catch {
      throw new StockError("No se pudo conectar con Pixabay. Inténtalo de nuevo.", "network");
    }
    if (res.status === 429) throw new StockError("Pixabay: demasiadas búsquedas seguidas. Espera un minuto.", "quota");
    if (res.status === 400 || res.status === 401 || res.status === 403) {
      const text = await res.text().catch(() => "");
      if (/key/i.test(text)) throw new StockError("La clave de Pixabay no es válida. Revísala en Vercel (PIXABAY_API_KEY).", "invalid_key");
      throw new StockError(`Pixabay rechazó la búsqueda (${res.status}).`, "unknown");
    }
    if (!res.ok) throw new StockError(`Pixabay respondió con un error (${res.status}).`, "unknown");
    const body = (await res.json().catch(() => null)) as { hits?: Hit[] } | null;
    const clips = (body?.hits ?? []).map(mapPixabayHit).filter((c): c is StockClip => c !== null);
    // Primero los verticales (no hay que recortar casi nada) y, dentro de cada grupo, el orden de Pixabay.
    return clips.sort((a, b) => Number(b.height > b.width) - Number(a.height > a.width));
  }
}
