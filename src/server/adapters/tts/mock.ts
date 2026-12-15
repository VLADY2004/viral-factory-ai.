// Voz simulada para pruebas: un tono por línea con pausas entre líneas, para probar la alineación.
import type { TtsProvider, TtsRequest, TtsResult } from "./types";

export class MockTtsProvider implements TtsProvider {
  readonly id = "mock" as const;
  readonly isPaid = false as const;

  async synthesize(req: TtsRequest): Promise<TtsResult> {
    const sr = 24_000;
    const lines = req.text.split("\n").map((l) => l.trim()).filter(Boolean);
    const chunks: number[] = [];
    const push = (seconds: number, freq: number) => {
      const n = Math.round(seconds * sr);
      for (let i = 0; i < n; i++) chunks.push(freq ? Math.sin((2 * Math.PI * freq * i) / sr) * 0.4 * (1 + Math.sin(i / 900)) * 0.5 : 0);
    };
    push(0.15, 0);
    lines.forEach((l, i) => {
      push(Math.max(0.6, l.length * 0.06), 180 + (i % 4) * 40);
      push(0.45, 0);
    });
    const pcm = new Uint8Array(chunks.length * 2);
    const view = new DataView(pcm.buffer);
    chunks.forEach((v, i) => view.setInt16(i * 2, Math.round(v * 32767), true));
    return { pcm, sampleRate: sr, model: "mock" };
  }
}
