import type { TrendQuery, TrendVideo, TrendsProvider } from "./types";

/** Tendencias inventadas para pruebas automáticas. Nunca se usan en producción. */
export class MockTrendsProvider implements TrendsProvider {
  readonly id = "mock" as const;

  async fetchTrending({ region, categoryId }: TrendQuery): Promise<TrendVideo[]> {
    const base = [
      ["Receta de 1 minuto: tortilla sin huevo", 45, 820_000],
      ["3 trucos de Android que nadie usa", 38, 1_250_000],
      ["Probé despertarme a las 5 durante 30 días", 612, 2_400_000],
      ["Así se ve la ciudad desde un dron a 400 m", 59, 530_000],
    ] as const;
    return base.map(([title, durationS, views], i) => ({
      externalId: `mock-${region}-${categoryId || "all"}-${i}`,
      title: `${title} (prueba)`,
      channelTitle: "Canal de prueba",
      thumbnailUrl: null,
      durationS,
      publishedAt: new Date(Date.UTC(2026, 0, 1 + i)).toISOString(),
      views,
      likes: Math.round(views / 20),
      comments: Math.round(views / 400),
      tags: ["prueba"],
      categoryId: categoryId || "24",
    }));
  }
}
