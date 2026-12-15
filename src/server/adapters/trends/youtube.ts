// Tendencias desde la YouTube Data API v3 (videos.list, chart=mostPopular).
// Coste: 1 unidad de cuota por llamada (la cuota gratuita diaria es de 10 000 unidades).
// La clave va en una cabecera, nunca en la URL, para que no aparezca en registros.
import { TrendsError, type TrendQuery, type TrendVideo, type TrendsProvider } from "./types";

const ENDPOINT = "https://www.googleapis.com/youtube/v3/videos";

/** Convierte una duración ISO 8601 de YouTube (PT1H2M3S, P1DT2H) a segundos. */
export function parseIsoDuration(value: string | undefined | null): number | null {
  if (!value) return null;
  const m = value.match(/^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+(?:\.\d+)?)S)?)?$/);
  if (!m) return null;
  const [, d = "0", h = "0", min = "0", s = "0"] = m;
  return Number(d) * 86400 + Number(h) * 3600 + Number(min) * 60 + Math.round(Number(s));
}

const num = (v: unknown): number | null => {
  if (typeof v !== "string" && typeof v !== "number") return null;
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? n : null;
};

type YtItem = {
  id?: string;
  snippet?: {
    title?: string;
    channelTitle?: string;
    publishedAt?: string;
    categoryId?: string;
    tags?: string[];
    thumbnails?: Record<string, { url?: string } | undefined>;
  };
  contentDetails?: { duration?: string };
  statistics?: { viewCount?: string; likeCount?: string; commentCount?: string };
};

export function mapYoutubeItem(item: YtItem): TrendVideo | null {
  if (!item.id || !item.snippet?.title) return null;
  const thumbs = item.snippet.thumbnails ?? {};
  const thumb = thumbs.medium?.url ?? thumbs.high?.url ?? thumbs.default?.url ?? null;
  return {
    externalId: item.id,
    title: item.snippet.title.slice(0, 300),
    channelTitle: item.snippet.channelTitle?.slice(0, 200) ?? null,
    // Solo aceptamos miniaturas del CDN de YouTube (la base de datos también lo comprueba).
    thumbnailUrl: thumb && /^https:\/\/i\d*\.ytimg\.com\//.test(thumb) ? thumb : null,
    durationS: parseIsoDuration(item.contentDetails?.duration),
    publishedAt: item.snippet.publishedAt ?? null,
    views: num(item.statistics?.viewCount),
    likes: num(item.statistics?.likeCount),
    comments: num(item.statistics?.commentCount),
    tags: (item.snippet.tags ?? []).slice(0, 30).map((t) => t.slice(0, 100)),
    categoryId: item.snippet.categoryId ?? null,
  };
}

export class YouTubeTrendsProvider implements TrendsProvider {
  readonly id = "youtube" as const;

  constructor(
    private readonly apiKey: string,
    private readonly fetchImpl: typeof fetch = fetch,
  ) {}

  async fetchTrending({ region, categoryId, max = 50 }: TrendQuery): Promise<TrendVideo[]> {
    if (!this.apiKey) throw new TrendsError("Falta YOUTUBE_API_KEY.", "not_configured");
    const params = new URLSearchParams({
      part: "snippet,contentDetails,statistics",
      chart: "mostPopular",
      regionCode: region,
      maxResults: String(Math.min(Math.max(max, 1), 50)),
    });
    if (categoryId) params.set("videoCategoryId", categoryId);

    let res: Response;
    try {
      res = await this.fetchImpl(`${ENDPOINT}?${params}`, {
        headers: { "x-goog-api-key": this.apiKey, accept: "application/json" },
        signal: AbortSignal.timeout(15_000),
        cache: "no-store",
      });
    } catch {
      throw new TrendsError("No se pudo conectar con YouTube. Inténtalo de nuevo.", "network");
    }

    const body = (await res.json().catch(() => null)) as
      | { items?: YtItem[]; error?: { code?: number; errors?: { reason?: string }[] } }
      | null;

    if (!res.ok) {
      const reason = body?.error?.errors?.[0]?.reason ?? "";
      if (res.status === 403 && /quota/i.test(reason))
        throw new TrendsError("Se agotó la cuota gratuita diaria de YouTube. Vuelve a intentarlo mañana.", "quota");
      if (res.status === 400 && /keyInvalid|badRequest/i.test(reason))
        throw new TrendsError("La clave de YouTube no es válida. Revísala en Vercel (YOUTUBE_API_KEY).", "invalid_key");
      if (res.status === 403)
        throw new TrendsError("La clave de YouTube no tiene permiso: comprueba que la YouTube Data API v3 está habilitada y que la clave está restringida a ella.", "invalid_key");
      if (res.status === 404)
        throw new TrendsError("YouTube no tiene ranking para esa categoría en esa región. Prueba con otra.", "not_found");
      throw new TrendsError(`YouTube respondió con un error (${res.status}).`, "unknown");
    }

    return (body?.items ?? []).map(mapYoutubeItem).filter((v): v is TrendVideo => v !== null);
  }
}
