import type { StockClip, StockProvider } from "./types";

/** Vídeos de archivo simulados para pruebas automáticas (servidos por /api/stock/fixture). Nunca en Vercel. */
export class MockStockProvider implements StockProvider {
  readonly id = "mock" as const;

  async search(query: string): Promise<StockClip[]> {
    const q = query.trim().toLowerCase() || "prueba";
    return [
      { name: "vertical", width: 720, height: 1280, durationS: 4 },
      { name: "horizontal", width: 1280, height: 720, durationS: 3 },
    ].map((f, i) => ({
      provider: "mock" as const,
      id: `mock-${f.name}-${i}`,
      pageUrl: `https://example.com/stock/${encodeURIComponent(q)}/${i}`,
      author: "Banco de prueba",
      width: f.width,
      height: f.height,
      durationS: f.durationS,
      fileUrl: `/api/stock/fixture/${f.name}`,
      thumbnailUrl: null,
      sizeBytes: null,
      tags: [q],
    }));
  }
}
