// Dibujo de cada fotograma del vídeo animado en un lienzo 1080×1920 (coordenadas de diseño).
// Plantillas genéricas (portada, impacto, número, lista, chat, progreso, pregunta, línea de tiempo, cita)
// con colores según el tono y subtítulos palabra por palabra con palabras resaltadas.
import type { Tone } from "./motion-recipe";
import { normWord } from "./motion-recipe";
import { sceneAt, type MotionPlan, type PlannedScene } from "./motion-plan";

export const DESIGN_W = 1080;
export const DESIGN_H = 1920;
const W = DESIGN_W;
const H = DESIGN_H;

type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
export type Fonts = { display: string; body: string };

export type Palette = {
  dark: [string, string];
  light: [string, string];
  rays: string;
  card: string;
  soft: string;
  ink: string;
  muted: string;
  accent: string;
  accentDeep: string;
  highlightDark: string;
  highlightLight: string;
  good: string;
  /** Todas las escenas con fondo oscuro (misterio). */
  allDark: boolean;
};

export const PALETTES: Record<Tone, Palette> = {
  fun: {
    dark: ["#ff8c4a", "#e2501b"], light: ["#fffaf4", "#f6e3cf"], rays: "255,120,50",
    card: "#ffffff", soft: "#f7f1ea", ink: "#1d1712", muted: "#8a7a6c",
    accent: "#ff6a2b", accentDeep: "#c93f10", highlightDark: "#ffd23f", highlightLight: "#ff6a2b", good: "#22b45e", allDark: false,
  },
  tech: {
    dark: ["#6d5dfc", "#2b1f7a"], light: ["#f3f0ff", "#e4defc"], rays: "140,120,255",
    card: "#ffffff", soft: "#f2effd", ink: "#17142b", muted: "#77708f",
    accent: "#6d5dfc", accentDeep: "#4a3bd6", highlightDark: "#7ef0c4", highlightLight: "#6d5dfc", good: "#18b06c", allDark: false,
  },
  serious: {
    dark: ["#1f3b57", "#0b1622"], light: ["#f5f7fa", "#e3e8ef"], rays: "90,150,210",
    card: "#ffffff", soft: "#eef2f6", ink: "#111a24", muted: "#6b7887",
    accent: "#2f7fd1", accentDeep: "#1d5d9e", highlightDark: "#9fd0ff", highlightLight: "#2f7fd1", good: "#2a9d6a", allDark: false,
  },
  inspiring: {
    dark: ["#28407a", "#0d1330"], light: ["#fffaf0", "#f6e7c8"], rays: "255,200,90",
    card: "#ffffff", soft: "#faf3e3", ink: "#191510", muted: "#857860",
    accent: "#f0a417", accentDeep: "#c27f05", highlightDark: "#ffd25a", highlightLight: "#d98c00", good: "#2aa465", allDark: false,
  },
  mystery: {
    dark: ["#2a1236", "#07040b"], light: ["#1a1420", "#0d0a12"], rays: "170,40,60",
    card: "#1e1824", soft: "#2a2230", ink: "#f2eaf5", muted: "#a596ad",
    accent: "#e0324b", accentDeep: "#a81d33", highlightDark: "#ff4d63", highlightLight: "#ff4d63", good: "#9b59b6", allDark: true,
  },
};

// ---------------------------------------------------------------------------
// Utilidades
// ---------------------------------------------------------------------------
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const prog = (t: number, s: number, d: number) => clamp((t - s) / d);
const easeOut = (p: number) => 1 - Math.pow(1 - p, 3);
const easeInOut = (p: number) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);
const back = (p: number) => {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(p - 1, 3) + c1 * Math.pow(p - 1, 2);
};
const lerp = (a: number, b: number, p: number) => a + (b - a) * p;

class Painter {
  constructor(
    readonly ctx: Ctx,
    readonly f: Fonts,
    readonly pal: Palette,
  ) {}

  rr(x: number, y: number, w: number, h: number, r: number) {
    const c = this.ctx;
    r = Math.min(r, w / 2, h / 2);
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  }
  card(x: number, y: number, w: number, h: number, r = 44, fill = this.pal.card, shadow = 0.18) {
    const c = this.ctx;
    c.save();
    c.shadowColor = `rgba(20,10,5,${this.pal.allDark ? 0.5 : shadow})`;
    c.shadowBlur = 40;
    c.shadowOffsetY = 18;
    this.rr(x, y, w, h, r);
    c.fillStyle = fill;
    c.fill();
    c.restore();
  }
  font(size: number, weight: number, display = false) {
    return `${weight} ${Math.round(size)}px ${display ? this.f.display : this.f.body}`;
  }
  text(s: string, x: number, y: number, size: number, color: string, weight = 700, align: CanvasTextAlign = "center", display = false) {
    const c = this.ctx;
    c.font = this.font(size, weight, display);
    c.fillStyle = color;
    c.textAlign = align;
    c.textBaseline = "middle";
    c.fillText(s, x, y);
  }
  /** Tamaño de letra para que `s` quepa en `maxW`. */
  fit(s: string, maxW: number, size: number, weight: number, display = false, min = 28) {
    const c = this.ctx;
    let sz = size;
    for (; sz > min; sz -= 4) {
      c.font = this.font(sz, weight, display);
      if (c.measureText(s).width <= maxW) break;
    }
    return sz;
  }
  wrap(s: string, maxW: number, size: number, weight: number, display = false): string[] {
    const c = this.ctx;
    c.font = this.font(size, weight, display);
    const lines: string[] = [];
    let line = "";
    for (const w of s.split(/\s+/)) {
      const next = line ? `${line} ${w}` : w;
      if (c.measureText(next).width > maxW && line) {
        lines.push(line);
        line = w;
      } else line = next;
    }
    if (line) lines.push(line);
    return lines;
  }
  pill(label: string, x: number, y: number, bg: string, fg: string, size = 40, rot = 0, scale = 1) {
    if (scale <= 0) return;
    const c = this.ctx;
    c.save();
    c.translate(x, y);
    c.rotate(rot);
    c.scale(scale, scale);
    c.font = this.font(size, 700);
    const w = c.measureText(label).width + size * 1.4;
    const h = size * 1.9;
    c.shadowColor = "rgba(0,0,0,.25)";
    c.shadowBlur = 24;
    c.shadowOffsetY = 8;
    this.rr(-w / 2, -h / 2, w, h, h / 2);
    c.fillStyle = bg;
    c.fill();
    c.shadowColor = "transparent";
    this.text(label, 0, 2, size, fg, 700);
    c.restore();
  }
  check(x: number, y: number, r: number, p: number) {
    if (p <= 0) return;
    const c = this.ctx;
    c.save();
    c.translate(x, y);
    c.scale(back(p), back(p));
    c.beginPath();
    c.arc(0, 0, r, 0, Math.PI * 2);
    c.fillStyle = this.pal.good;
    c.fill();
    c.strokeStyle = "#fff";
    c.lineWidth = r * 0.28;
    c.lineCap = "round";
    c.lineJoin = "round";
    c.beginPath();
    c.moveTo(-r * 0.42, 0);
    c.lineTo(-r * 0.1, r * 0.32);
    c.lineTo(r * 0.45, -r * 0.32);
    c.stroke();
    c.restore();
  }
  /** Icono redondeado: un emoji o, si no hay, un botón de reproducir. */
  icon(x: number, y: number, size: number, s: number, emoji?: string) {
    if (s <= 0) return;
    const c = this.ctx;
    c.save();
    c.translate(x, y);
    c.scale(s, s);
    this.card(-size / 2, -size / 2, size, size, size * 0.24, this.pal.card, 0.35);
    if (emoji) {
      c.font = `${Math.round(size * 0.55)}px "Noto Color Emoji", "Apple Color Emoji", "Segoe UI Emoji", sans-serif`;
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.fillText(emoji, 0, size * 0.04);
    } else {
      const g = c.createLinearGradient(-size * 0.3, -size * 0.3, size * 0.3, size * 0.3);
      g.addColorStop(0, this.pal.accent);
      g.addColorStop(1, this.pal.accentDeep);
      c.beginPath();
      c.arc(0, 0, size * 0.3, 0, Math.PI * 2);
      c.fillStyle = g;
      c.fill();
      c.beginPath();
      c.moveTo(-size * 0.08, -size * 0.13);
      c.lineTo(size * 0.15, 0);
      c.lineTo(-size * 0.08, size * 0.13);
      c.closePath();
      c.fillStyle = "#fff";
      c.fill();
    }
    c.restore();
  }

  // ---- fondos ----
  bgGradient(dark: boolean) {
    const c = this.ctx;
    const [a, b] = dark ? this.pal.dark : this.pal.light;
    const g = dark
      ? c.createRadialGradient(W * 0.5, H * 0.35, 100, W * 0.5, H * 0.5, H * 0.8)
      : c.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, a);
    g.addColorStop(1, b);
    c.fillStyle = g;
    c.fillRect(0, 0, W, H);
  }
  bgRays(t: number) {
    const c = this.ctx;
    c.fillStyle = this.pal.dark[1];
    c.fillRect(0, 0, W, H);
    c.save();
    c.translate(W / 2, H * 0.42);
    c.rotate(t * 0.12);
    for (let i = 0; i < 24; i++) {
      c.rotate((Math.PI * 2) / 24);
      const g = c.createLinearGradient(0, 0, 0, -H);
      g.addColorStop(0, `rgba(${this.pal.rays},.5)`);
      g.addColorStop(1, `rgba(${this.pal.rays},0)`);
      c.beginPath();
      c.moveTo(-10, 0);
      c.lineTo(-70, -H);
      c.lineTo(70, -H);
      c.lineTo(10, 0);
      c.fillStyle = g;
      c.fill();
    }
    c.restore();
    const v = c.createRadialGradient(W / 2, H * 0.42, 50, W / 2, H * 0.42, H * 0.7);
    v.addColorStop(0, `rgba(${this.pal.rays},.2)`);
    v.addColorStop(1, "rgba(0,0,0,.75)");
    c.fillStyle = v;
    c.fillRect(0, 0, W, H);
  }
}

// ---------------------------------------------------------------------------
// Subtítulos palabra por palabra
// ---------------------------------------------------------------------------
function captions(P: Painter, t: number, s: PlannedScene, dark: boolean) {
  const c = P.ctx;
  const { words, times } = s;
  if (!words.length) return;
  let cur = 0;
  times.forEach((x, i) => {
    if (t >= x) cur = i;
  });
  const chunk = 3;
  const from = Math.floor(cur / chunk) * chunk;
  const shown = words.slice(from, from + chunk);
  const size = P.fit(shown.join(" "), W - 120, 66, 800, true, 40);
  c.font = P.font(size, 800, true);
  const widths = shown.map((w) => c.measureText(w + " ").width);
  let x = W / 2 - widths.reduce((a, b) => a + b, 0) / 2;
  const y = H * 0.78;
  const keys = new Set(s.scene.highlight.flatMap((h) => h.split(/\s+/)).map(normWord).filter(Boolean));
  shown.forEach((w, k) => {
    const i = from + k;
    const p = prog(t, times[i], 0.18);
    if (p > 0) {
      const isKey = keys.has(normWord(w));
      c.save();
      c.globalAlpha = p;
      c.translate(x + widths[k] / 2, y + (1 - easeOut(p)) * 30);
      if (isKey) c.scale(1 + 0.12 * (1 - easeOut(p)), 1 + 0.12 * (1 - easeOut(p)));
      c.font = P.font(size, 800, true);
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.shadowColor = dark ? "rgba(0,0,0,.45)" : "rgba(255,255,255,.6)";
      c.shadowBlur = 12;
      c.fillStyle = isKey ? (dark ? P.pal.highlightDark : P.pal.highlightLight) : dark ? "#fff" : P.pal.ink;
      c.fillText(w, 0, 0);
      c.restore();
    }
    x += widths[k];
  });
}

// ---------------------------------------------------------------------------
// Plantillas
// ---------------------------------------------------------------------------
type Draw = (P: Painter, t: number, s: PlannedScene) => boolean; // devuelve si el fondo es oscuro

const drawHook: Draw = (P, t, s) => {
  if (s.scene.template.type !== "hook") return true;
  const tp = s.scene.template;
  const lt = t - s.start;
  P.bgRays(t);
  P.icon(W / 2, H * 0.42, 300, back(prog(lt, 0, 0.6)) * (1 + 0.02 * Math.sin(lt * 4)), tp.emoji);
  const pT = prog(lt, 0.35, 0.5);
  P.ctx.save();
  P.ctx.globalAlpha = pT;
  const lines = P.wrap(tp.title, W - 160, 92, 800, true).slice(0, 2);
  lines.forEach((l, i) =>
    P.text(l, W / 2, H * 0.15 + i * 104 - (1 - easeOut(pT)) * 40, P.fit(l, W - 140, 92, 800, true), "#fff", 800, "center", true),
  );
  P.ctx.restore();
  return true;
};

const drawImpact: Draw = (P, t, s) => {
  if (s.scene.template.type !== "impact") return true;
  const tp = s.scene.template;
  const lt = t - s.start;
  P.bgRays(t * 0.6);
  const c = P.ctx;
  const p1 = prog(t, s.beats[0], 0.4);
  const s1 = P.fit(tp.line1.toUpperCase(), W - 120, 130, 900, true);
  c.save();
  c.translate(W / 2, H * (tp.line2 ? 0.34 : 0.42));
  c.scale(lerp(1.6, 1, easeOut(p1)), lerp(1.6, 1, easeOut(p1)));
  c.globalAlpha = p1;
  P.text(tp.line1.toUpperCase(), 0, 0, s1, "#fff", 900, "center", true);
  c.restore();
  if (tp.line2) {
    const p2 = prog(t, s.beats[1], 0.3);
    const s2 = P.fit(tp.line2.toUpperCase(), W - 120, 200, 900, true);
    c.save();
    c.translate(W / 2, H * 0.47);
    c.rotate(-0.05);
    c.scale(lerp(1.8, 1, easeOut(p2)), lerp(1.8, 1, easeOut(p2)));
    c.globalAlpha = p2;
    P.text(tp.line2.toUpperCase(), 0, 0, s2, P.pal.highlightDark, 900, "center", true);
    c.restore();
    // pequeño temblor de cámara tras el golpe
    if (p2 > 0 && p2 < 1) c.translate(Math.sin(lt * 90) * 6 * (1 - p2), 0);
  }
  return true;
};

function formatNumber(v: number) {
  return new Intl.NumberFormat("es-ES", { maximumFractionDigits: Number.isInteger(v) ? 0 : 1 }).format(v);
}

const drawNumber: Draw = (P, t, s) => {
  if (s.scene.template.type !== "number") return false;
  const tp = s.scene.template;
  const lt = t - s.start;
  const dark = P.pal.allDark;
  P.bgGradient(dark);
  const p = easeOut(prog(lt, 0, 0.5));
  const y = H * 0.2 + (1 - p) * 80;
  const c = P.ctx;
  c.save();
  c.globalAlpha = p;
  P.card(110, y, W - 220, 700, 48);
  const pc = easeInOut(prog(t, s.beats[0], Math.max(0.3, s.beats[1] - s.beats[0])));
  const shown = Number.isInteger(tp.value) ? Math.round(tp.value * pc) : Math.round(tp.value * pc * 10) / 10;
  const label = `${tp.prefix ?? ""}${formatNumber(shown)}${tp.suffix ?? ""}`;
  const size = P.fit(`${tp.prefix ?? ""}${formatNumber(tp.value)}${tp.suffix ?? ""}`, W - 320, 210, 900, true);
  const bump = 1 + 0.08 * Math.sin(Math.PI * prog(t, s.beats[1], 0.3));
  c.save();
  c.translate(W / 2, y + 290);
  c.scale(bump, bump);
  P.text(label, 0, 0, size, P.pal.accent, 900, "center", true);
  c.restore();
  P.wrap(tp.label, W - 340, 52, 700).slice(0, 2).forEach((l, i) => P.text(l, W / 2, y + 520 + i * 64, 52, P.pal.ink, 700));
  c.restore();
  return dark;
};

const drawChecklist: Draw = (P, t, s) => {
  if (s.scene.template.type !== "checklist") return false;
  const tp = s.scene.template;
  const lt = t - s.start;
  const dark = P.pal.allDark;
  P.bgGradient(dark);
  const n = tp.items.length;
  const rowH = 135;
  const cardH = 220 + n * rowH;
  const p = easeOut(prog(lt, 0, 0.5));
  const y = Math.max(H * 0.1, H * 0.42 - cardH / 2) + (1 - p) * 80;
  const c = P.ctx;
  c.save();
  c.globalAlpha = p;
  P.card(120, y, W - 240, cardH, 44);
  P.text(tp.title, W / 2, y + 100, P.fit(tp.title, W - 320, 56, 800, true), P.pal.ink, 800, "center", true);
  tp.items.forEach((it, i) => {
    const b = s.beats[i] - 0.25;
    const pi = easeOut(prog(t, b, 0.35));
    const iy = y + 220 + i * rowH;
    c.globalAlpha = p * pi;
    P.rr(170, iy - 50, W - 340, 100, 24);
    c.fillStyle = P.pal.soft;
    c.fill();
    P.text(it, 210 + (1 - pi) * 30, iy, P.fit(it, W - 520, 44, 600), P.pal.ink, 600, "left");
    P.check(W - 240, iy, 32, prog(t, b + 0.2, 0.35));
  });
  c.restore();
  return dark;
};

const drawChat: Draw = (P, t, s) => {
  if (s.scene.template.type !== "chat") return true;
  const tp = s.scene.template;
  const lt = t - s.start;
  P.bgGradient(true);
  const c = P.ctx;
  const p = easeOut(prog(lt, 0, 0.55));
  const lines = P.wrap(tp.message, W - 380, 46, 600).slice(0, 4);
  const boxH = 120 + lines.length * 62;
  const cardH = 230 + boxH;
  const y = lerp(H * 0.5, H * 0.28, p);
  c.save();
  c.globalAlpha = p;
  P.card(110, y, W - 220, cardH, 44);
  P.icon(190, y + 90, 80, 1);
  P.text(tp.header, 260, y + 78, P.fit(tp.header, W - 420, 44, 700), P.pal.ink, 700, "left");
  const [b0, b1] = s.beats;
  const typing = lt > 0 && t < b1;
  P.text(typing ? "● escribiendo…" : "● en línea", 260, y + 122, 30, P.pal.good, 600, "left");
  P.rr(160, y + 180, W - 320, boxH, 28);
  c.fillStyle = P.pal.soft;
  c.fill();
  const full = lines.join("\n");
  const n = Math.floor(clamp((t - b0) / Math.max(0.2, b1 - b0)) * full.length);
  const typed = Array.from(full).slice(0, n).join("").split("\n");
  typed.forEach((l, i) => {
    const caret = i === typed.length - 1 && Math.floor(lt * 3) % 2 ? "|" : "";
    P.text(l + caret, 200, y + 240 + i * 62, 46, P.pal.ink, 600, "left");
  });
  c.restore();
  const pp = prog(t, b1 + 0.05, 0.45);
  if (pp > 0) P.pill("✓ Enviado", W * 0.62, y - 40, P.pal.ink === "#f2eaf5" ? P.pal.accent : P.pal.ink, "#fff", 40, -0.06, back(pp));
  return true;
};

const drawProgress: Draw = (P, t, s) => {
  if (s.scene.template.type !== "progress") return false;
  const tp = s.scene.template;
  const lt = t - s.start;
  const dark = P.pal.allDark;
  P.bgGradient(dark);
  const c = P.ctx;
  const p = easeOut(prog(lt, 0, 0.55));
  const pw = 480;
  const ph = 960;
  const px = W / 2 - pw / 2;
  const py = H * 0.1 + (1 - p) * 120;
  c.save();
  c.globalAlpha = p;
  P.card(px, py, pw, ph, 70, "#1b1b22", 0.35);
  P.rr(px + 18, py + 18, pw - 36, ph - 36, 54);
  const sg = c.createLinearGradient(0, py, 0, py + ph);
  sg.addColorStop(0, P.pal.dark[1]);
  sg.addColorStop(1, P.pal.accent);
  c.fillStyle = sg;
  c.fill();
  P.rr(W / 2 - 70, py + 38, 140, 36, 18);
  c.fillStyle = "#000";
  c.fill();
  const [b0, b1] = s.beats;
  const pr = clamp((t - b0) / Math.max(0.3, b1 - b0));
  const cx = W / 2;
  const cy = py + ph * 0.42;
  const r = 150;
  c.lineWidth = 26;
  c.strokeStyle = "rgba(255,255,255,.18)";
  c.beginPath();
  c.arc(cx, cy, r, 0, Math.PI * 2);
  c.stroke();
  c.strokeStyle = P.pal.highlightDark;
  c.lineCap = "round";
  c.beginPath();
  c.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * easeInOut(pr));
  c.stroke();
  P.text(`${Math.round(easeInOut(pr) * 100)}%`, cx, cy, 96, "#fff", 800, "center", true);
  P.wrap(tp.label, pw - 80, 34, 600).slice(0, 2).forEach((l, i) => P.text(l, cx, cy + 250 + i * 44, 34, "rgba(255,255,255,.92)", 600));
  if (pr >= 1) P.pill("✓ Listo", cx, py + ph - 140, "#fff", "#1b1b22", 38, 0, back(prog(t, b1 + 0.05, 0.35)));
  c.restore();
  return dark;
};

const drawChoice: Draw = (P, t, s) => {
  if (s.scene.template.type !== "choice") return false;
  const tp = s.scene.template;
  const lt = t - s.start;
  const dark = P.pal.allDark;
  P.bgGradient(dark);
  const c = P.ctx;
  P.pill("✋ Tú decides", W / 2, H * 0.17, P.pal.ink === "#f2eaf5" ? P.pal.accent : P.pal.ink, "#fff", 44, 0, back(prog(lt, 0.05, 0.4)));
  const p = easeOut(prog(lt, 0.15, 0.5));
  const qLines = P.wrap(tp.question, W - 360, 58, 800, true).slice(0, 2);
  const cardH = 330 + qLines.length * 70;
  const y = H * 0.24 + (1 - p) * 80;
  c.save();
  c.globalAlpha = p;
  P.card(110, y, W - 220, cardH, 44);
  qLines.forEach((l, i) => P.text(l, 170, y + 100 + i * 70, P.fit(l, W - 340, 58, 800, true), P.pal.ink, 800, "left", true));
  const by = y + 140 + qLines.length * 70;
  P.rr(170, by, 330, 110, 26);
  c.fillStyle = P.pal.soft;
  c.fill();
  P.text(tp.no, 335, by + 55, P.fit(tp.no, 290, 40, 700), P.pal.ink, 700);
  const tapAt = s.beats[0];
  const tap = prog(t, tapAt, 0.25);
  P.rr(540, by, 370, 110, 26);
  c.fillStyle = tap > 0 && tap < 1 ? P.pal.accentDeep : P.pal.accent;
  c.fill();
  const yes = tap >= 1 ? `✓ ${tp.yes}` : tp.yes;
  P.text(yes, 725, by + 55, P.fit(yes, 330, 40, 700), "#fff", 700);
  c.restore();
  // cursor que pulsa «sí»
  const pc = easeInOut(prog(t, tapAt - 1.0, 1.0));
  const cx = lerp(W * 0.85, 760, pc);
  const cy = lerp(H * 0.62, by + 70, pc);
  const press = tap > 0 && tap < 1 ? 0.85 : 1;
  c.save();
  c.globalAlpha = p;
  c.translate(cx, cy);
  c.scale(press, press);
  c.beginPath();
  c.moveTo(0, 0);
  c.lineTo(0, 70);
  c.lineTo(18, 54);
  c.lineTo(32, 84);
  c.lineTo(44, 78);
  c.lineTo(30, 50);
  c.lineTo(54, 48);
  c.closePath();
  c.fillStyle = "#1d1712";
  c.strokeStyle = "#fff";
  c.lineWidth = 5;
  c.fill();
  c.stroke();
  c.restore();
  return dark;
};

const drawTimeline: Draw = (P, t, s) => {
  if (s.scene.template.type !== "timeline") return false;
  const tp = s.scene.template;
  const lt = t - s.start;
  const dark = P.pal.allDark;
  P.bgGradient(dark);
  const c = P.ctx;
  const n = tp.items.length;
  const gap = 230;
  const top = H * 0.42 - ((n - 1) * gap) / 2;
  const x0 = 230;
  // línea que crece
  const pl = easeOut(prog(lt, 0.1, Math.max(0.5, (s.beats[n - 1] ?? s.end) - s.start)));
  c.save();
  c.strokeStyle = dark ? "rgba(255,255,255,.25)" : "rgba(0,0,0,.12)";
  c.lineWidth = 10;
  c.lineCap = "round";
  c.beginPath();
  c.moveTo(x0, top - 40);
  c.lineTo(x0, top - 40 + ((n - 1) * gap + 80) * pl);
  c.stroke();
  c.restore();
  tp.items.forEach((it, i) => {
    const pi = prog(t, s.beats[i] - 0.15, 0.4);
    if (pi <= 0) return;
    const y = top + i * gap;
    c.save();
    c.globalAlpha = pi;
    c.beginPath();
    c.arc(x0, y, 26 * back(pi), 0, Math.PI * 2);
    c.fillStyle = P.pal.accent;
    c.fill();
    const cx = x0 + 70 + (1 - easeOut(pi)) * 40;
    P.card(cx, y - 80, W - cx - 100, 160, 32);
    P.text(it.time, cx + 40, y - 30, 34, P.pal.accent, 800, "left", true);
    P.text(it.label, cx + 40, y + 28, P.fit(it.label, W - cx - 180, 44, 700), P.pal.ink, 700, "left");
    c.restore();
  });
  return dark;
};

const drawQuote: Draw = (P, t, s) => {
  if (s.scene.template.type !== "quote") return true;
  const tp = s.scene.template;
  const lt = t - s.start;
  P.bgGradient(true);
  const c = P.ctx;
  const p = easeOut(prog(lt, 0.05, 0.5));
  const lines = P.wrap(tp.text, W - 360, 58, 700, true).slice(0, 5);
  const cardH = 220 + lines.length * 76 + (tp.author ? 70 : 0);
  const y = H * 0.4 - cardH / 2 + (1 - p) * 60;
  c.save();
  c.globalAlpha = p;
  P.card(110, y, W - 220, cardH, 48);
  P.text("“", 190, y + 90, 180, P.pal.accent, 900, "center", true);
  lines.forEach((l, i) => {
    const pi = prog(t, s.start + 0.3 + i * 0.25, 0.35);
    c.globalAlpha = p * pi;
    P.text(l, W / 2, y + 160 + i * 76 + (1 - easeOut(pi)) * 20, 58, P.pal.ink, 700, "center", true);
  });
  c.globalAlpha = p;
  if (tp.author) P.text(`— ${tp.author}`, W / 2, y + cardH - 70, 38, P.pal.muted, 600);
  c.restore();
  if (tp.emoji) P.icon(W - 200, y - 10, 150, back(prog(t, s.beats[1], 0.5)), tp.emoji);
  return true;
};

const DRAW: Record<PlannedScene["scene"]["template"]["type"], Draw> = {
  hook: drawHook,
  impact: drawImpact,
  number: drawNumber,
  checklist: drawChecklist,
  chat: drawChat,
  progress: drawProgress,
  choice: drawChoice,
  timeline: drawTimeline,
  quote: drawQuote,
};

/** Dibuja el fotograma del instante t. El contexto debe tener ya la escala a 1080×1920. */
export function drawMotionFrame(ctx: Ctx, plan: MotionPlan, t: number, fonts: Fonts) {
  const P = new Painter(ctx, fonts, PALETTES[plan.tone]);
  const s = sceneAt(plan, t);
  ctx.save();
  // Entrada de escena: pequeño zoom y destello.
  const into = t - s.start;
  if (s.index > 0 && into < 0.25) {
    const z = 1 + 0.04 * (1 - easeOut(into / 0.25));
    ctx.translate(W / 2, H / 2);
    ctx.scale(z, z);
    ctx.translate(-W / 2, -H / 2);
  }
  const dark = DRAW[s.scene.template.type](P, t, s);
  ctx.restore();
  captions(P, t, s, dark);
  if (s.index > 0 && into < 0.12) {
    ctx.save();
    ctx.globalAlpha = 0.6 * (1 - into / 0.12);
    ctx.fillStyle = dark ? "#000" : "#fff";
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }
}
