export type TtsResult = {
  /** PCM lineal de 16 bits con signo, little-endian, mono. */
  pcm: Uint8Array;
  sampleRate: number;
  model: string;
};

export type TtsRequest = {
  /** Nombre de la voz predefinida del proveedor (p. ej. «Puck»). */
  voice: string;
  /** Indicación de estilo («un narrador de documental…»). No se lee en voz alta. */
  style: string;
  /** Texto a leer; una línea por escena. */
  text: string;
};

export interface TtsProvider {
  readonly id: "gemini" | "mock";
  readonly isPaid: false;
  synthesize(req: TtsRequest): Promise<TtsResult>;
}

export class TtsError extends Error {
  constructor(
    message: string,
    readonly code: "not_configured" | "quota" | "invalid_key" | "bad_model" | "blocked" | "empty" | "busy" | "network" | "unknown",
    readonly retryAfterS?: number,
  ) {
    super(message);
    this.name = "TtsError";
  }
}
