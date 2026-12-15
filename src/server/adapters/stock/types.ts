import type { StockClipRef } from "@/lib/media/auto-recipe";

/** Un vídeo de archivo con licencia libre, listo para descargarlo en el dispositivo. */
export type StockClip = StockClipRef & {
  /** Ruta en NUESTRA app (mismo origen) desde la que el navegador descarga el archivo. */
  fileUrl: string;
  thumbnailUrl: string | null;
  sizeBytes: number | null;
  tags: string[];
};

export interface StockProvider {
  readonly id: "pixabay" | "mock";
  search(query: string, opts?: { perPage?: number }): Promise<StockClip[]>;
}

export class StockError extends Error {
  constructor(
    message: string,
    public readonly kind: "not_configured" | "quota" | "invalid_key" | "network" | "unknown",
  ) {
    super(message);
  }
}
