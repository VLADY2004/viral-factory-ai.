// Dibujo de subtítulos sobre un canvas. Se usa igual en la vista previa y en la exportación,
// así lo que ves en el editor es exactamente lo que queda incrustado en el vídeo.
import { wrapCaption } from "./captions";
import type { SubtitleStyle } from "./edit-recipe";

type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

const SIZE_FACTOR: Record<SubtitleStyle["size"], number> = { s: 0.05, m: 0.064, l: 0.08 };
// Posición vertical del centro del bloque de texto. "bottom" deja sitio a los botones de TikTok/Shorts/Reels.
const Y_FACTOR: Record<SubtitleStyle["position"], number> = { top: 0.2, center: 0.5, bottom: 0.72 };

export const SUBTITLE_FONT = '700 {size}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

export function drawSubtitle(ctx: Ctx, width: number, height: number, text: string, style: SubtitleStyle) {
  const content = style.uppercase ? text.toLocaleUpperCase("es") : text;
  if (!content.trim()) return;

  const fontSize = Math.round(width * SIZE_FACTOR[style.size]);
  const lineHeight = Math.round(fontSize * 1.25);
  const maxWidth = width * 0.86;
  ctx.save();
  ctx.font = SUBTITLE_FONT.replace("{size}", String(fontSize));
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineJoin = "round";

  // Ajuste de líneas por anchura real del texto (máximo 3 líneas).
  const avgChar = ctx.measureText("abcdefghijklmnopqrstuvwxyz").width / 26 || fontSize * 0.55;
  let lines = wrapCaption(content, Math.max(8, Math.floor(maxWidth / avgChar)));
  while (lines.some((l) => ctx.measureText(l).width > maxWidth) && lines.length < 6) {
    const longest = Math.max(...lines.map((l) => l.length));
    lines = wrapCaption(content, Math.max(4, longest - 2));
  }
  if (lines.length > 3) lines = [...lines.slice(0, 2), lines.slice(2).join(" ")];

  const blockHeight = lines.length * lineHeight;
  const centerY = Math.min(height - blockHeight / 2 - 8, Math.max(blockHeight / 2 + 8, height * Y_FACTOR[style.position]));
  const firstY = centerY - blockHeight / 2 + lineHeight / 2;

  if (style.box) {
    const boxWidth = Math.min(width * 0.94, Math.max(...lines.map((l) => ctx.measureText(l).width)) + fontSize);
    const pad = fontSize * 0.35;
    ctx.fillStyle = "rgba(0, 0, 0, 0.62)";
    roundRect(ctx, (width - boxWidth) / 2, centerY - blockHeight / 2 - pad, boxWidth, blockHeight + pad * 2, fontSize * 0.3);
    ctx.fill();
  }

  lines.forEach((line, i) => {
    const y = firstY + i * lineHeight;
    if (!style.box) {
      ctx.strokeStyle = style.outline;
      ctx.lineWidth = Math.max(2, fontSize * 0.16);
      ctx.strokeText(line, width / 2, y, maxWidth);
    }
    ctx.fillStyle = style.color;
    ctx.fillText(line, width / 2, y, maxWidth);
  });
  ctx.restore();
}

function roundRect(ctx: Ctx, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
