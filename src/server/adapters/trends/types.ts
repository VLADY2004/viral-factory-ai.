export type TrendVideo = {
  externalId: string;
  title: string;
  channelTitle: string | null;
  thumbnailUrl: string | null;
  durationS: number | null;
  publishedAt: string | null;
  views: number | null;
  likes: number | null;
  comments: number | null;
  tags: string[];
  categoryId: string | null;
};

export type TrendQuery = { region: string; categoryId?: string | null; max?: number };

export interface TrendsProvider {
  readonly id: "youtube" | "mock";
  fetchTrending(query: TrendQuery): Promise<TrendVideo[]>;
}

export class TrendsError extends Error {
  constructor(
    message: string,
    public readonly kind: "not_configured" | "quota" | "invalid_key" | "not_found" | "network" | "unknown",
  ) {
    super(message);
  }
}

/** Regiones ofrecidas en la interfaz (códigos ISO 3166-1 que acepta YouTube). */
export const TREND_REGIONS = [
  ["MX", "México"], ["ES", "España"], ["US", "Estados Unidos"], ["AR", "Argentina"], ["CO", "Colombia"],
  ["CL", "Chile"], ["PE", "Perú"], ["VE", "Venezuela"], ["EC", "Ecuador"], ["GT", "Guatemala"],
  ["BO", "Bolivia"], ["DO", "República Dominicana"], ["UY", "Uruguay"], ["BR", "Brasil"],
] as const;

/** Categorías "asignables" de YouTube que funcionan con chart=mostPopular en la mayoría de regiones. */
export const TREND_CATEGORIES = [
  ["", "Todas"], ["10", "Música"], ["20", "Videojuegos"], ["24", "Entretenimiento"], ["23", "Comedia"],
  ["17", "Deportes"], ["22", "Gente y blogs"], ["26", "Consejos y estilo"], ["27", "Formación"],
  ["28", "Ciencia y tecnología"], ["25", "Noticias y política"], ["1", "Cine y animación"],
  ["15", "Mascotas y animales"], ["2", "Motor"],
] as const;
