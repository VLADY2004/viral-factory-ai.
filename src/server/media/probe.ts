import "server-only";
import { ALL_FORMATS, BufferSource, Input } from "mediabunny";

export type ProbeResult = {
  /** MIME del contenedor detectado leyendo el archivo (no la extensión ni lo que diga el cliente). */
  container: "video/mp4" | "video/webm" | "video/quicktime" | null;
  durationS: number | null;
  width: number | null;
  height: number | null;
  videoCodec: string | null;
  audioCodec: string | null;
};

const EMPTY: ProbeResult = { container: null, durationS: null, width: null, height: null, videoCodec: null, audioCodec: null };

/**
 * Mide el vídeo leyendo sus bytes en el servidor (Mediabunny, TypeScript puro, sin FFmpeg).
 * Si el archivo no es un vídeo legible devuelve todo a null y el control de calidad lo rechazará.
 */
export async function probeVideo(bytes: Uint8Array): Promise<ProbeResult> {
  const input = new Input({ source: new BufferSource(bytes), formats: ALL_FORMATS });
  try {
    const mime = await input.getMimeType();
    const container = mime.startsWith("video/mp4")
      ? "video/mp4"
      : mime.startsWith("video/webm")
        ? "video/webm"
        : mime.startsWith("video/quicktime")
          ? "video/quicktime"
          : null;
    const [video, audio] = await Promise.all([input.getPrimaryVideoTrack(), input.getPrimaryAudioTrack()]);
    const duration = await input.computeDuration();
    return {
      container,
      durationS: Number.isFinite(duration) ? Math.round(duration * 100) / 100 : null,
      width: video?.displayWidth || null,
      height: video?.displayHeight || null,
      videoCodec: video?.codec ?? null,
      audioCodec: audio?.codec ?? null,
    };
  } catch {
    return EMPTY;
  } finally {
    input.dispose();
  }
}
