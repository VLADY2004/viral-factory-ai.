// Vídeo animado: plan temporal de cada escena (palabras, momentos clave de la animación y efectos de sonido).
// Funciones puras: las comparten el dibujo, la mezcla de audio y las pruebas.
import { normWord, wordTimes, type MotionScene, type Storyboard } from "./motion-recipe";

export type PlannedScene = {
  scene: MotionScene;
  index: number;
  start: number;
  end: number;
  words: string[];
  times: number[];
  /** Momentos clave de la plantilla (cada ✓, cada punto de la línea de tiempo, el clic…), en segundos absolutos. */
  beats: number[];
};

export type MotionPlan = { scenes: PlannedScene[]; total: number; tone: Storyboard["tone"] };

/** Primer momento en que se dice alguna palabra de `phrase` dentro de la escena (o null). */
function timeOfPhrase(words: string[], times: number[], phrase: string, from: number): number | null {
  const targets = phrase.split(/\s+/).map(normWord).filter((w) => w.length > 2);
  for (let i = 0; i < words.length; i++) {
    if (times[i] < from) continue;
    if (targets.includes(normWord(words[i]))) return times[i];
  }
  return null;
}

function spread(n: number, from: number, to: number): number[] {
  return Array.from({ length: n }, (_, i) => from + ((to - from) * (i + 0.5)) / n);
}

/** Momentos clave de cada plantilla: se encajan en la palabra que los menciona o se reparten por la voz. */
export function sceneBeats(scene: MotionScene, words: string[], times: number[], start: number, end: number): number[] {
  const voiceEnd = times.length ? Math.min(end, times[times.length - 1] + 0.4) : end;
  const t = scene.template;
  const matchAll = (phrases: string[]) => {
    const even = spread(phrases.length, start + 0.4, Math.max(start + 0.6, voiceEnd - 0.2));
    let last = start + 0.3;
    return phrases.map((p, i) => {
      const hit = timeOfPhrase(words, times, p, last);
      const v = hit !== null && hit < end - 0.15 ? hit : Math.max(last + 0.25, even[i]);
      last = Math.min(end - 0.2, v);
      return last;
    });
  };
  const at = (fraction: number) => start + (voiceEnd - start) * fraction;
  switch (t.type) {
    case "checklist":
      return matchAll(t.items);
    case "timeline":
      return matchAll(t.items.map((i) => i.label));
    case "impact":
      return [start + 0.05, t.line2 ? (timeOfPhrase(words, times, t.line2, start + 0.3) ?? at(0.55)) : at(0.55)];
    case "number":
      return [start + 0.3, Math.max(start + 0.8, timeOfPhrase(words, times, String(t.value), start) ?? at(0.6))];
    case "chat":
      return [start + 0.4, Math.max(start + 1, at(0.6))];
    case "progress":
      return [start + 0.3, Math.max(start + 1, at(0.75))];
    case "choice":
      return [Math.max(start + 1.2, at(0.7))];
    case "hook":
    case "quote":
      return [start + 0.05, Math.max(start + 0.5, at(0.4))];
  }
}

export function planMotion(storyboard: Storyboard, timeline: { start: number; end: number }[], total: number): MotionPlan {
  const scenes = storyboard.scenes.map((scene, index) => {
    const start = index === 0 ? 0 : timeline[index].start;
    const end = index === storyboard.scenes.length - 1 ? total : timeline[index].end;
    const words = scene.say.split(/\s+/).filter(Boolean);
    const times = wordTimes(scene.say, timeline[index]);
    return { scene, index, start, end, words, times, beats: sceneBeats(scene, words, times, start, end) };
  });
  return { scenes, total, tone: storyboard.tone };
}

/** Escena activa en el instante t. */
export function sceneAt(plan: MotionPlan, t: number): PlannedScene {
  return plan.scenes.find((s) => t < s.end) ?? plan.scenes[plan.scenes.length - 1];
}

// ---------------------------------------------------------------------------
// Efectos de sonido sincronizados con la animación
// ---------------------------------------------------------------------------
export type SfxKind = "whoosh" | "pop" | "ding" | "tick" | "impact" | "riser" | "click";
export type SfxEvent = { kind: SfxKind; t: number; gain: number; freq?: number; dur?: number };

const SCALE = [1046, 1175, 1318, 1568, 1760];

export function sfxEvents(plan: MotionPlan): SfxEvent[] {
  const ev: SfxEvent[] = [];
  for (const s of plan.scenes) {
    const { start, beats } = s;
    if (s.index > 0) ev.push({ kind: "whoosh", t: start - 0.2, gain: 0.35 });
    const t = s.scene.template;
    switch (t.type) {
      case "hook":
        ev.push({ kind: "pop", t: start + 0.05, gain: 0.9, freq: 700 }, { kind: "ding", t: start + 0.4, gain: 0.5, freq: 1046 });
        break;
      case "impact":
        ev.push({ kind: "impact", t: beats[0], gain: 0.8 });
        if (t.line2) ev.push({ kind: "riser", t: beats[1] - 0.8, gain: 1.1, dur: 0.8 }, { kind: "impact", t: beats[1], gain: 0.95 });
        break;
      case "number":
        ev.push({ kind: "riser", t: beats[0], gain: 1, dur: Math.max(0.3, beats[1] - beats[0]) }, { kind: "ding", t: beats[1], gain: 0.6, freq: 1568 });
        break;
      case "checklist":
      case "timeline":
        beats.forEach((b, i) => ev.push({ kind: t.type === "checklist" ? "ding" : "pop", t: b - 0.05, gain: 0.55, freq: SCALE[i % SCALE.length] }));
        break;
      case "chat": {
        const n = Math.min(40, Math.max(6, Math.round(t.message.length / 2)));
        for (let k = 0; k < n; k++) ev.push({ kind: "tick", t: beats[0] + ((beats[1] - beats[0]) * k) / n, gain: 0.8 });
        ev.push({ kind: "pop", t: beats[1] + 0.05, gain: 0.8, freq: 1100 });
        break;
      }
      case "progress":
        ev.push({ kind: "riser", t: beats[0], gain: 1, dur: Math.max(0.3, beats[1] - beats[0]) }, { kind: "ding", t: beats[1] + 0.05, gain: 0.6, freq: 1568 });
        break;
      case "choice":
        ev.push({ kind: "pop", t: start + 0.05, gain: 0.7, freq: 900 }, { kind: "click", t: beats[0], gain: 1 });
        [1046, 1318, 1568].forEach((f, i) => ev.push({ kind: "ding", t: beats[0] + 0.25 + i * 0.08, gain: 0.45, freq: f }));
        break;
      case "quote":
        ev.push({ kind: "pop", t: start + 0.1, gain: 0.7, freq: 800 }, { kind: "ding", t: beats[1], gain: 0.4, freq: 1318 });
        break;
    }
  }
  return ev.filter((e) => e.t >= 0 && e.t < plan.total).sort((a, b) => a.t - b.t);
}
