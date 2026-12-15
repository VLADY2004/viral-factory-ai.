import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { probeVideo } from "@/server/media/probe";

const fixture = (f: string) => new Uint8Array(readFileSync(join(process.cwd(), "scripts", "fixtures", f)));

describe("medición del vídeo en el servidor", () => {
  it("mide un MP4 vertical con audio", async () => {
    expect(await probeVideo(fixture("demo-vertical.mp4"))).toEqual({
      container: "video/mp4",
      durationS: 4,
      width: 720,
      height: 1280,
      videoCodec: "avc",
      audioCodec: "aac",
    });
  });

  it("detecta un vídeo sin audio", async () => {
    const r = await probeVideo(fixture("demo-horizontal.mp4"));
    expect(r).toMatchObject({ width: 1280, height: 720, audioCodec: null });
  });

  it("un archivo que no es vídeo no se puede medir (aunque diga ser .mp4)", async () => {
    const r = await probeVideo(new TextEncoder().encode("esto no es un vídeo"));
    expect(r.container).toBeNull();
    expect(r.width).toBeNull();
  });
});
