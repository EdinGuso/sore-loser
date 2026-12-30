/** Tools to work out sounds, sample by sample. No browser APIs: this runs in a worker, and in Node for the checks. */
export type Samples = Float32Array<ArrayBuffer>;
/** One entry for mono, two for left and right. */
export type Sides = Samples[];
export type Random = () => number;

const TAU = Math.PI * 2;
/** Samples per second of what is being made. Dark sounds need only half of them. */
export let SR = 44100;
export function atRate<T>(rate: number, make: () => T): T {
  const before = SR;
  SR = rate;
  try { return make(); } finally { SR = before; }
}

export const hz = (note: number): number => 440 * 2 ** ((note - 69) / 12);
export const clamp = (x: number, a: number, b: number): number => Math.min(b, Math.max(a, x));
/** 0 below a, 1 above b, smooth between. */
export const join = (x: number, a: number, b: number): number => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/** Always the same random numbers for the same seed, so that sounds and music can be checked. */
export const dice = (seed: number): Random => {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
};
export const fall = (t: number, tau: number): number => Math.exp(-t / tau);
export const rise = (t: number, a: number): number => (t < a ? t / a : 1);
/** Half a wave from 0 over 1 to 0 within sec seconds. */
export const hump = (t: number, sec: number): number => Math.sin(Math.PI * clamp(t / sec, 0, 1));
/** Distortion. d: how much. */
export const sat = (x: number, d: number): number => Math.tanh(x * d) / Math.tanh(d);

/** State variable filter, the cutoff may move with every sample. */
export class Filter {
  lp = 0; bp = 0; hp = 0;
  private a = 0; private b = 0; private f = -1; private q = -1;
  private k = 0; private c1 = 0; private c2 = 0; private c3 = 0;
  run(x: number, f: number, q: number): this {
    if (f !== this.f || q !== this.q) {
      this.f = f; this.q = q;
      const g = Math.tan((Math.PI * Math.min(f, SR * 0.45)) / SR);
      this.k = 1 / q; this.c1 = 1 / (1 + g * (g + this.k)); this.c2 = g * this.c1; this.c3 = g * this.c2;
    }
    const v3 = x - this.b, v1 = this.c1 * this.a + this.c2 * v3, v2 = this.b + this.c2 * this.a + this.c3 * v3;
    this.a = 2 * v1 - this.a; this.b = 2 * v2 - this.b;
    this.lp = v2; this.bp = v1 * this.k; this.hp = x - this.k * v1 - v2;
    return this;
  }
}
/** A sine that keeps its phase while the pitch moves. push: phase modulation. */
export const sine = (p = 0) => (f: number, push = 0): number => { p += f / SR; return Math.sin(TAU * p + push); };
/** A saw without the harsh mirror tones of a naive one. */
export const saw = (p = 0) => (f: number): number => {
  const d = f / SR;
  p += d;
  if (p >= 1) p -= 1;
  let v = 2 * p - 1;
  if (p < d) { const x = p / d; v -= x + x - x * x - 1; } else if (p > 1 - d) { const x = (p - 1) / d; v -= x * x + x + x + 1; }
  return v;
};

export const empty = (sec: number): Samples => new Float32Array(Math.round(sec * SR));
/** Adds fn(t) for sec seconds, from at on. */
export function layer(out: Samples, at: number, sec: number, gain: number, fn: (t: number) => number): void {
  const s = Math.round(at * SR), n = Math.min(out.length - s, Math.round(sec * SR)), fade = Math.min(200, n >> 2);
  for (let i = 0; i < n; i++) out[s + i] += gain * fn(i / SR) * (i > n - fade ? (n - i) / fade : 1);
}
/** Adds a finished sound. pan from -1 to 1. rate: how fast it is played, 2 is an octave higher. */
export function paste(out: Sides, sound: Sides, at: number, gain: number, pan = 0, rate = 1): void {
  const s = Math.round(at * SR), sides = [gain * Math.min(1, 1 - pan), gain * Math.min(1, 1 + pan)];
  out.forEach((side, c) => {
    const from = sound[c % sound.length], n = Math.min(side.length - s, Math.floor((from.length - 1) / rate)), g = out.length > 1 ? sides[c] : gain;
    for (let i = 0; i < n; i++) { const x = i * rate, k = x | 0, f = x - k; side[s + i] += g * (from[k] * (1 - f) + from[k + 1] * f); }
  });
}
/** What all sounds have. rate: samples per second. sec: how long. wide: left and right differ. The rest is for finish. */
export interface Body { rate?: number; sec: number; wide?: boolean; drive?: number; peak?: number; cut?: number; end?: number }
/** Glues the layers together, takes out rumble, sets the peak and closes the end. */
export function finish(sides: Sides, { drive = 1, peak = 0.9, cut = 28, end = 0.02 }: Partial<Body> = {}): Sides {
  let top = 1e-9, loud = 1e-9;
  for (const d of sides) {
    const f = new Filter();
    for (let i = 0; i < d.length; i++) { d[i] = f.run(d[i], cut, 0.7).hp; top = Math.max(top, Math.abs(d[i])); }
  }
  for (const d of sides) for (let i = 0; i < d.length; i++) { d[i] = Math.tanh((d[i] / top) * drive); loud = Math.max(loud, Math.abs(d[i])); }
  const n = Math.round(end * SR);
  for (const d of sides) for (let i = 0; i < d.length; i++) d[i] *= (peak / loud) * (i > d.length - n ? (d.length - i) / n : 1);
  return sides;
}
/** Things that ring: wood, tin, glass. list: [pitch, how long, how loud]. */
export function ring(out: Samples, at: number, gain: number, list: number[][], r: Random | null = null, wide = 0.015): void {
  for (const [f, tau, g] of list) { const o = sine(), k = f * (r ? 1 + (r() - 0.5) * 2 * wide : 1); layer(out, at, Math.min(tau * 7, 4), gain * g, (t) => o(k) * fall(t, tau) * rise(t, 0.0004)); }
}
/** Noise through a filter: air, paper, dirt. */
export function hiss(out: Samples, at: number, sec: number, gain: number, r: Random, kind: 'lp' | 'bp' | 'hp', cutoff: (t: number) => number, q: number, shape: (t: number) => number): void {
  const f = new Filter();
  layer(out, at, sec, gain, (t) => f.run(r() * 2 - 1, cutoff(t), q)[kind] * shape(t));
}
/** Something light falls and bounces, each time sooner and quieter. */
export function tumble(sides: Sides, piece: Sides, r: Random, at: number, gain: number, pan: number, rate: number): void {
  let gap = 0.13 + r() * 0.16;
  for (let i = 0; i < 5 && gap > 0.03; i++) { paste(sides, piece, at, gain, pan, rate * (1 + (r() - 0.5) * 0.08)); at += gap; gap *= 0.55 + r() * 0.12; gain *= 0.62; pan = clamp(pan + (r() - 0.5) * 0.3, -1, 1); }
}
