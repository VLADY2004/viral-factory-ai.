// Artículos más leídos de la Wikipedia en español (API pública de Wikimedia, sin clave y gratuita).
// Sirve como «termómetro» de lo que la gente busca hoy: noticias, estrenos, deportes, efemérides.
// Política de Wikimedia: identificarse con un User-Agent propio y no hacer más de lo necesario
// (aquí: una llamada al día).
import { TrendsError } from "./types";

export type WikiArticle = { article: string; title: string; views: number; rank: number };

const ENDPOINT = "https://wikimedia.org/api/rest_v1/metrics/pageviews/top";
const USER_AGENT = "ViralFactoryLite/1.0 (radar de tendencias; uso personal)";

// Páginas que no son temas: portada, búsquedas, espacios de nombres especiales.
const SKIP_PREFIX = /^(Especial|Special|Wikipedia|Archivo|File|Usuario|User|Ayuda|Help|Categoría|Category|Portal|Plantilla|Template|Discusión|Talk|Wikiproyecto|MediaWiki|Módulo):/i;
const SKIP_EXACT = new Set(["Wikipedia:Portada", "Main_Page", "-", "Portada", "Undefined"]);

/** Filtra y limpia la lista de artículos de la API (función pura, probada aparte). */
export function mapWikiTop(json: unknown, max = 25): WikiArticle[] {
  const items = (json as { items?: { articles?: { article?: string; views?: number; rank?: number }[] }[] })?.items;
  const articles = items?.[0]?.articles ?? [];
  const out: WikiArticle[] = [];
  for (const a of articles) {
    if (!a.article || typeof a.views !== "number") continue;
    if (SKIP_EXACT.has(a.article) || SKIP_PREFIX.test(a.article)) continue;
    const title = a.article.replace(/_/g, " ").slice(0, 300);
    out.push({ article: a.article.slice(0, 300), title, views: a.views, rank: a.rank ?? out.length + 1 });
    if (out.length >= max) break;
  }
  return out;
}

function ymd(d: Date) {
  return `${d.getUTCFullYear()}/${String(d.getUTCMonth() + 1).padStart(2, "0")}/${String(d.getUTCDate()).padStart(2, "0")}`;
}

export interface WikiTrendsProvider {
  fetchTop(max?: number): Promise<WikiArticle[]>;
}

export class WikipediaTrendsProvider implements WikiTrendsProvider {
  constructor(private readonly project = "es.wikipedia") {}

  async fetchTop(max = 25): Promise<WikiArticle[]> {
    // Los datos de «ayer» se publican a lo largo del día: si aún no están, se usan los de anteayer.
    for (const back of [1, 2]) {
      const day = new Date(Date.now() - back * 86_400_000);
      let res: Response;
      try {
        res = await fetch(`${ENDPOINT}/${this.project}/all-access/${ymd(day)}`, {
          headers: { "user-agent": USER_AGENT, accept: "application/json" },
          signal: AbortSignal.timeout(15_000),
          cache: "no-store",
        });
      } catch {
        throw new TrendsError("No se pudo conectar con Wikipedia.", "network");
      }
      if (res.status === 404) continue;
      if (!res.ok) throw new TrendsError(`Wikipedia respondió con un error (${res.status}).`, "unknown");
      return mapWikiTop(await res.json(), max);
    }
    return [];
  }
}

export class MockWikiTrendsProvider implements WikiTrendsProvider {
  async fetchTop(): Promise<WikiArticle[]> {
    return ["Eclipse lunar (prueba)", "Final de la Copa (prueba)", "Casa embrujada (prueba)"].map((title, i) => ({
      article: title.replace(/ /g, "_"),
      title,
      views: 300_000 - i * 50_000,
      rank: i + 1,
    }));
  }
}
