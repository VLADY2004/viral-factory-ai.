// Música y efectos de sonido generados por código (sin derechos de terceros) y mezcla con la voz.
// Funciones puras sobre Float32Array: se ejecutan en el móvil y se pueden probar en Node.
import { sfxEvents, type MotionPlan, type SfxEvent } from "./motion-plan";
import { TONES } from "./motion-recipe";

export const MIX_RATE = 48_000;
export type MusicStyle = "pop" | "dark" | "calm" | "epic";

/** Generador pseudoaleatorio con semilla: el mismo vídeo suena igual cada vez. */
function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return ((s >>> 0) / 4294967296) * 2 - 1;
  };
}

function lowpass(x: Float32Array, cutoff: number, sr = MIX_RATE): Float32Array {
  const a = Math.exp((-2 * Math.PI * cutoff) / sr);
  const y = new Float32Array(x.length);
  let acc = 0;
  for (let k = 0; k < x.length; k++) {
    acc = (1 - a) * x[k] + a * acc;
    y[k] = acc;
  }
  return y;
}
function highpass(x: Float32Array, cutoff: number): Float32Array {
  const lp = lowpass(x, cutoff);
  const y = new Float32Array(x.length);
  for (let k = 0; k < x.length; k++) y[k] = x[k] - lp[k];
  return y;
}
/** Envolvente: ataque lineal y caída exponencial. */
function envAt(t: number, a: number, d: number, curve: number) {
  return Math.min(1, t / a) * Math.exp((-curve * t) / d);
}
function place(buf: Float32Array, sig: Float32Array, t: number, gain = 1) {
  const i = Math.round(t * MIX_RATE);
  if (i >= buf.length || i + sig.length <= 0) return;
  for (let k = Math.max(0, -i); k < sig.length && i + k < buf.length; k++) buf[i + k] += sig[k] * gain;
}
const midi = (m: number) => 440 * 2 ** ((m - 69) / 12);

function tone(freq: number, dur: number, kind: "saw" | "sine" | "square", a: number, d: number, curve: number) {
  const n = Math.round(dur * MIX_RATE);
  const out = new Float32Array(n);
  const harmonics = kind === "sine" ? [1] : kind === "square" ? [1, 3, 5, 7] : [1, 2, 3, 4, 5, 6];
  for (let k = 0; k < n; k++) {
    const t = k / MIX_RATE;
    let w = 0;
    for (const h of harmonics) w += Math.sin(2 * Math.PI * freq * h * t) / h;
    out[k] = w * envAt(t, a, d, curve);
  }
  return out;
}
function sweep(dur: number, f: (t: number) => number, envF: (t: number) => number) {
  const n = Math.round(dur * MIX_RATE);
  const out = new Float32Array(n);
  let ph = 0;
  for (let k = 0; k < n; k++) {
    const t = k / MIX_RATE;
    ph += (2 * Math.PI * f(t)) / MIX_RATE;
    out[k] = Math.sin(ph) * envF(t);
  }
  return out;
}
function noise(dur: number, rand: () => number) {
  const out = new Float32Array(Math.round(dur * MIX_RATE));
  for (let k = 0; k < out.length; k++) out[k] = rand();
  return out;
}
function shape(x: Float32Array, envF: (t: number) => number, gain = 1) {
  for (let k = 0; k < x.length; k++) x[k] *= envF(k / MIX_RATE) * gain;
  return x;
}

// ---------------------------------------------------------------------------
// Instrumentos
// ---------------------------------------------------------------------------
function instruments(rand: () => number) {
  return {
    kick: sweep(0.35, (t) => 50 + 90 * Math.exp(-t * 30), (t) => envAt(t, 0.001, 0.25, 5)),
    tom: sweep(0.6, (t) => 70 + 60 * Math.exp(-t * 12), (t) => envAt(t, 0.002, 0.45, 4)),
    clap: shape(highpass(noise(0.25, rand), 900), (t) => envAt(t, 0.002, 0.12, 6), 0.5),
    hat: shape(highpass(noise(0.05, rand), 6000), (t) => envAt(t, 0.001, 0.03, 5), 0.25),
    openHat: shape(highpass(noise(0.18, rand), 6000), (t) => envAt(t, 0.001, 0.12, 5), 0.25),
    heart: sweep(0.25, (t) => 45 + 30 * Math.exp(-t * 20), (t) => envAt(t, 0.003, 0.15, 5)),
  };
}

type Style = { bpm: number; chords: number[][]; bass: number[] };
const STYLES: Record<MusicStyle, Style> = {
  // Am – F – C – G
  pop: { bpm: 122, chords: [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]], bass: [45, 41, 48, 43] },
  // Dm – B♭ – Gm – A (menor, oscuro)
  dark: { bpm: 70, chords: [[50, 53, 57], [46, 50, 53], [43, 46, 50], [45, 49, 52]], bass: [38, 34, 31, 33] },
  // C – Am – F – G (tranquilo)
  calm: { bpm: 92, chords: [[60, 64, 67], [57, 60, 64], [53, 57, 60], [55, 59, 62]], bass: [48, 45, 41, 43] },
  // Dm – B♭ – F – C (épico)
  epic: { bpm: 100, chords: [[50, 53, 57], [46, 50, 53], [53, 57, 60], [48, 52, 55]], bass: [38, 34, 41, 36] },
};

export function synthMusic(style: MusicStyle, total: number, seed = 7): Float32Array {
  const rand = rng(seed);
  const N = Math.ceil(total * MIX_RATE);
  const music = new Float32Array(N);
  const st = STYLES[style];
  const beat = 60 / st.bpm;
  const bar = 4 * beat;
  const I = instruments(rand);
  const cache = new Map<string, Float32Array>();
  const note = (m: number, dur: number, kind: "saw" | "sine" | "square", a: number, d: number, c: number) => {
    const key = `${m}|${dur.toFixed(3)}|${kind}|${a}|${d}|${c}`;
    let s = cache.get(key);
    if (!s) cache.set(key, (s = tone(midi(m), dur, kind, a, d, c)));
    return s;
  };

  for (let b = 0; b * bar < total + bar; b++) {
    const t0 = b * bar;
    const ch = st.chords[b % 4];
    const bass = st.bass[b % 4];
    const intro = b === 0;
    for (let q = 0; q < 4; q++) {
      const tq = t0 + q * beat;
      if (style === "pop") {
        if (!intro) place(music, I.kick, tq, 0.9);
        if (q % 2 === 1) place(music, I.clap, tq, 0.55);
        place(music, I.hat, tq + beat / 2, 0.6);
        if (q === 3) place(music, I.openHat, tq + beat / 2, 0.4);
        for (let e = 0; e < 2; e++) place(music, note(bass, (beat / 2) * 0.95, "saw", 0.005, 0.25, 2), tq + (e * beat) / 2, 0.18);
        for (const m of ch) place(music, note(m + 12, beat * 0.6, "saw", 0.003, 0.18, 4), tq + beat / 2, 0.05);
      } else if (style === "calm") {
        if (!intro && q === 0) place(music, I.kick, tq, 0.35);
        place(music, I.hat, tq + beat / 2, 0.25);
        place(music, note(ch[(q + b) % 3] + 12, beat, "sine", 0.004, 0.5, 3), tq, 0.12);
        if (q === 0 || q === 2) place(music, note(bass, beat * 1.8, "sine", 0.01, 1.2, 2), tq, 0.25);
      } else if (style === "dark") {
        if (q === 0 || q === 2) {
          place(music, I.heart, tq, 0.9);
          place(music, I.heart, tq + 0.22, 0.6);
        }
        if (q === 0 && b % 2 === 1) place(music, note(ch[2] + 24, 2.5, "sine", 0.002, 1.5, 3), tq + beat * 1.5, 0.06);
      } else {
        // épico: timbales y bombo en cada tiempo, cuerdas largas
        if (!intro) place(music, I.kick, tq, 0.8);
        if (q === 3 || (q === 1 && b % 2)) place(music, I.tom, tq + beat / 2, 0.6);
        place(music, note(bass, beat * 0.9, "saw", 0.01, 0.6, 2), tq, 0.15);
        if (q % 2 === 1) place(music, I.clap, tq, 0.3);
      }
    }
    // Colchón (pad) en todos los estilos; más presente en oscuro y épico.
    const padGain = style === "dark" ? 0.1 : style === "epic" ? 0.09 : 0.06;
    const padKind = style === "epic" ? "saw" : "sine";
    for (const m of ch) place(music, note(style === "dark" ? m - 12 : m, bar, padKind, 0.3, bar, 1.2), t0, padGain);
    if (style === "dark") place(music, note(bass - 12, bar, "sine", 0.5, bar, 0.6), t0, 0.25);
  }

  const out = lowpass(music, style === "dark" ? 3500 : 9000);
  const fadeIn = 0.4 * MIX_RATE;
  const fadeOut = 1.0 * MIX_RATE;
  for (let k = 0; k < N; k++) out[k] *= Math.min(1, k / fadeIn) * Math.min(1, (N - k) / fadeOut);
  return out;
}

// ---------------------------------------------------------------------------
// Efectos
// ---------------------------------------------------------------------------
export function synthSfx(events: SfxEvent[], total: number, seed = 11): Float32Array {
  const rand = rng(seed);
  const N = Math.ceil(total * MIX_RATE);
  const out = new Float32Array(N);
  const ding = (f: number) => {
    const a = tone(f, 0.6, "sine", 0.002, 0.35, 4);
    const b = tone(f * 2.01, 0.6, "sine", 0.002, 0.2, 4);
    for (let k = 0; k < a.length; k++) a[k] = (a[k] + 0.4 * b[k]) * 0.45;
    return a;
  };
  for (const e of events) {
    let sig: Float32Array;
    switch (e.kind) {
      case "whoosh": {
        const dur = 0.45;
        const n = noise(dur, rand);
        // filtro que se abre y se cierra
        const y = new Float32Array(n.length);
        let acc = 0;
        for (let k = 0; k < n.length; k++) {
          const t = k / MIX_RATE;
          const env = Math.sin((Math.PI * t) / dur) ** 2;
          const a = Math.exp((-2 * Math.PI * (300 + 5000 * env)) / MIX_RATE);
          acc = (1 - a) * n[k] + a * acc;
          y[k] = acc * env * 1.6;
        }
        sig = y;
        break;
      }
      case "pop": {
        const f = e.freq ?? 900;
        sig = sweep(0.12, (t) => f * (1 + 1.5 * Math.exp(-t * 60)), (t) => envAt(t, 0.001, 0.05, 5) * 0.6);
        break;
      }
      case "ding":
        sig = ding(e.freq ?? 1318);
        break;
      case "tick":
        sig = shape(highpass(noise(0.02, rand), 3000), (t) => envAt(t, 0.0005, 0.01, 5), 0.35);
        break;
      case "impact": {
        const body = sweep(0.9, (t) => 40 + 120 * Math.exp(-t * 12), (t) => envAt(t, 0.001, 0.6, 3));
        const n = shape(noise(0.9, rand), (t) => envAt(t, 0.001, 0.08, 5), 0.5);
        for (let k = 0; k < body.length; k++) body[k] = (body[k] + n[k]) * 0.9;
        sig = body;
        break;
      }
      case "riser": {
        const d = e.dur ?? 1;
        sig = sweep(d, (t) => 300 + 900 * (t / d) ** 2, (t) => (t / d) ** 2 * 0.12);
        break;
      }
      case "click":
        sig = sweep(0.04, () => 2200, (t) => envAt(t, 0.0005, 0.015, 5) * 0.5);
        break;
    }
    place(out, sig, e.t, e.gain);
  }
  return out;
}

// ---------------------------------------------------------------------------
// Mezcla final
// ---------------------------------------------------------------------------
/** Re-muestrea (lineal) una señal mono a MIX_RATE. */
export function resample(x: Float32Array, fromRate: number, length: number): Float32Array {
  const out = new Float32Array(length);
  const ratio = fromRate / MIX_RATE;
  for (let k = 0; k < length; k++) {
    const p = k * ratio;
    const i = Math.floor(p);
    if (i + 1 >= x.length) break;
    out[k] = x[i] + (x[i + 1] - x[i]) * (p - i);
  }
  return out;
}

function peakOf(x: Float32Array) {
  let p = 0;
  for (let k = 0; k < x.length; k++) p = Math.max(p, Math.abs(x[k]));
  return p || 1;
}

/**
 * Mezcla voz + música + efectos. La música baja mientras habla la voz («ducking») y un limitador suave
 * evita la saturación. El volumen se ajusta para que la voz quede a un nivel parecido al de las redes.
 */
export function mixMotion(voice: Float32Array, voiceRate: number, music: Float32Array, sfx: Float32Array): Float32Array {
  const N = music.length;
  const v = resample(voice, voiceRate, N);
  const vp = peakOf(v);
  const mp = peakOf(music);
  // Envolvente de la voz suavizada (~250 ms) para el ducking.
  const env = new Float32Array(N);
  const a = Math.exp(-1 / (0.25 * MIX_RATE));
  let acc = 0;
  let vpow = 0;
  let vcount = 0;
  for (let k = 0; k < N; k++) {
    const x = Math.abs(v[k]) / vp;
    acc = Math.max(x > 0.05 ? 1 : 0, acc * a);
    env[k] = acc;
    if (x > 0.05) {
      vpow += (v[k] / vp) ** 2;
      vcount++;
    }
  }
  // La voz se lleva a ~0,2 RMS mientras habla (≈ -14 dB), con el pico limitado a 0,95.
  const vrms = Math.sqrt(vpow / Math.max(1, vcount)) || 0.2;
  const vg = Math.min(0.95, 0.2 / vrms);
  const out = new Float32Array(N);
  for (let k = 0; k < N; k++) {
    const musicGain = (0.55 - 0.33 * env[k]) * 0.8;
    const m = (v[k] / vp) * vg + (music[k] / mp) * musicGain * 0.8 + sfx[k] * 0.6;
    out[k] = Math.tanh(m * 1.1) * 0.95;
  }
  return out;
}

/** Banda sonora completa (voz + música según el tono + efectos sincronizados) a 48 kHz, mono. */
export function motionSoundtrack(plan: MotionPlan, voice: Float32Array, voiceRate: number): Float32Array {
  const music = synthMusic(TONES[plan.tone].music, plan.total);
  const sfx = synthSfx(sfxEvents(plan), plan.total);
  return mixMotion(voice, voiceRate, music, sfx);
}
