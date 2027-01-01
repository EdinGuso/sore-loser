// What the special cards do, and the voice of The Cat, which needs the same throat.
import { clamp, fall, Filter, finish, hiss, hump, hz, join, layer, paste, ring, rise, sat, saw, sine, SR } from '../dsp.ts';
import type { Random, Samples } from '../dsp.ts';
import { bits, BRIGHT, DARK } from '../instruments.ts';
import { cut, tune, drop, thump } from './kit.ts';
import type { Recipe } from './kit.ts';

/** A line through points [when, how much], soft at each point. */
const line = (points: number[][]) => (u: number): number => {
  const i = points.findIndex(([at]) => at > u);
  if (i < 1) return points[i ? points.length - 1 : 0][1];
  const [a, x] = points[i - 1], [b, y] = points[i];
  return x + (y - x) * join(u, a, b);
};
/** Slow and quick trembling of everything alive, about -1 to 1. */
const shaky = (r: Random, speed: number): (() => number) => { const f = new Filter(); return () => f.run(r() * 2 - 1, speed, 0.6).lp * Math.sqrt(SR / speed) * 0.6; };
/** What a throat says. All lines go from 0 to 1. pitch in Hz, one, two: the first two tones of the mouth in Hz, loud, trill: how much the tongue rolls, breath, rough. */
interface Throat { pitch: number[][]; one: number[][]; two: number[][]; loud: number[][]; trill?: number[][]; breath?: number; rough?: number[][]; size?: number; beat?: number }
/**
 * The mouth filters one after the other, as in a real head: a pitch as high as that of a cat has few overtones, and they swell when a tone of the
 * mouth passes them.
 */
function voice(out: Samples, at: number, sec: number, gain: number, r: Random, v: Throat): void {
  const [pitch, one, two, loud, trill, rough] = [v.pitch, v.one, v.two, v.loud, v.trill ?? [[0, 0]], v.rough ?? [[0, 0]]].map(line), size = v.size ?? 1, beat = v.beat ?? 27;
  const z = saw(), half = sine(), roll = sine(), soft = new Filter(), edge = new Filter(), air = new Filter(), f = [0, 1, 2, 3].map(() => new Filter()), slow = shaky(r, 7), quick = shaky(r, 60), late = shaky(r, 5);
  layer(out, at, sec, gain, (t) => {
    const u = t / sec, l = loud(u), k = pitch(u) * (1 + 0.012 * slow() + 0.006 * quick() + 0.05 * trill(u) * roll(beat)), tongue = 1 - trill(u) * (0.5 + 0.5 * roll(0));
    // The louder, the brighter. Rough: every second beat of the vocal folds is weaker.
    let x = soft.run(z(k) * (1 + rough(u) * half(k / 2)), k * (2 + 9 * l), 0.6).lp;
    x += 3.2 * edge.run(x, 2200, 0.5).hp + air.run(r() * 2 - 1, 1500, 0.5).hp * (v.breath ?? 0.05) * (0.4 + l);
    const a = one(u) * size, b = two(u) * size;
    x = f[0].run(x, a, clamp(a / 300, 1.5, 5)).lp;
    x = f[1].run(x, b, clamp(b / 380, 2, 9)).lp;
    x = f[2].run(x, 5300 * size, 8).lp;
    return f[3].run(x, 7900 * size, 7).lp * l * (1 + 0.1 * late()) * tongue;
  });
}
/** One breath of a purr: the throat closes and opens about 25 times a second, and each time a small puff rings in chest and head. */
function purring(out: Samples, at: number, sec: number, gain: number, r: Random, beat: number, body: number[][], breath: number, bright: number): void {
  const list = body.map(([hz, q, g]) => ({ hz, q, g, f: new Filter() })), wind = new Filter(), late = shaky(r, 4);
  let next = 0, since = 9, push = 0, second = 0;
  layer(out, at, sec, gain, (t) => {
    since += 1 / SR;
    if (t >= next) { next = t + (1 + (r() - 0.5) * 0.09) / beat; since = 0; push = 0.8 + r() * 0.4; second = 0.3 + r() * 0.25; }
    // Soft at both ends: a hard start sounds like an engine.
    const n = r() * 2 - 1, two = Math.max(0, since - 0.4 / beat), soft = (s: number, a: number): number => (s / a) * Math.exp(1 - s / a);
    const puff = push * (soft(since, 0.0016) + 0.8 * n * soft(since, 0.006)) + second * (soft(two, 0.0018) + 0.9 * n * soft(two, 0.006));
    let y = wind.run(n, bright, 0.7).bp * breath * (0.25 + push * soft(since, 0.008));
    for (const b of list) y += b.f.run(puff, b.hz, b.q).bp * b.g;
    return y * hump(t, sec) ** 0.45 * (1 + 0.12 * late());
  });
}
/** Something crisp breaks: many tiny cracks close together. pitch: 1 is crisp, less is with the mouth closed. */
function crunch(out: Samples, at: number, sec: number, gain: number, r: Random, count: number, pitch: number): void {
  for (let i = 0; i < count; i++) {
    const u = i / count, k = pitch * (900 + 2300 * r() * r() + 500 * r()), f = new Filter(), g = gain * (0.35 + r() * 0.65) * (1 - 0.55 * u), tau = 0.0025 + r() * 0.004;
    layer(out, at + sec * u ** 1.2 + r() * 0.006, tau * 7, g, (t) => f.run(r() * 2 - 1, k, 2.2).bp * 2 * fall(t, tau));
  }
  hiss(out, at, sec + 0.05, gain * 0.5, r, 'bp', () => 420 * pitch ** 0.5, 1.2, (t) => hump(t, sec + 0.05) * (0.5 + r() * 0.5)); // the jaw
}
/** Fat that cracks in the pan. */
function crackle(out: Samples, at: number, gain: number, r: Random, k: number): void {
  const f = new Filter(), tau = 0.0012 + r() * 0.002;
  layer(out, at, 0.03, gain, (t) => f.run((r() * 2 - 1) + (t < 0.0004 ? 2 : 0), k, 2.5).bp * 2.4 * fall(t, tau));
}

export const CARDS_SOUNDS = {
  // What the special cards do.
  /** Perfect Timing: a clear bell on top of the frying pan. */
  parry: { versions: 1, rate: BRIGHT, sec: 1.1, end: 0.3, make(out, _, play) { tune(out, play, 'bell', [[93, 0, 1], [86, 0.03, 1], [81, 0.06, 1]], 0.5); } },
  /** Free Lunch: one big bite, two quick chews, and gone. Gulp. */
  snack: { versions: 2, rate: BRIGHT, sec: 0.74, drive: 1.5, end: 0.05, make([out], r) {
    crunch(out, 0, 0.12, 1, r, 24, 1); crunch(out, 0.21, 0.05, 0.8, r, 10, 0.6); crunch(out, 0.33, 0.05, 0.7, r, 10, 0.5);
    drop(out, 0.49, 0.06, 0.3, 560, 280); drop(out, 0.55, 0.09, 0.42, 230, 520); // gu-lp
    hiss(out, 0.485, 0.05, 0.35, r, 'bp', () => 800, 2, (t) => fall(t, 0.012));
  } },
  /** Switcheroo: sucked away, nothing for a blink, and back with a pop. */
  swap: { versions: 1, rate: BRIGHT, sec: 0.62, drive: 1.4, end: 0.06, make([out], r) {
    const o = sine(), at = 0.33;
    hiss(out, 0, 0.27, 1.3, r, 'bp', (t) => 350 * 9 ** (t / 0.27), 2, (t) => (t / 0.27) ** 2.2);
    layer(out, 0, 0.27, 0.5, (t) => o(170 * 7 ** ((t / 0.27) ** 1.6)) * (t / 0.27) ** 1.6);
    thump(out, at, 0.22, 0.9, 95, 260, 0.018, 0.05); drop(out, at, 0.05, 0.8, 420, 1500); // the cork
    hiss(out, at, 0.16, 0.6, r, 'bp', (t) => 700 + 1500 * fall(t, 0.03), 0.9, (t) => fall(t, 0.03));
    ring(out, at + 0.02, 0.16, [[1760, 0.07, 1], [2637, 0.05, 0.6]]);
  } },
  /** Pep Talk: a cheer on the kazoo. */
  pep: { versions: 1, rate: DARK, sec: 0.8, end: 0.1, make(out, _, play) { tune(out, play, 'kazoo', [[69, 0, 0.1], [74, 0.1, 0.1], [77, 0.2, 0.1], [81, 0.3, 0.4]], 0.5); tune(out, play, 'marimba', [[69, 0, 0.3], [74, 0.1, 0.3], [77, 0.2, 0.3], [81, 0.3, 0.45]], 0.5); } },
  /** Guardian Angle: heaven opens for a moment. */
  angle: { versions: 1, rate: BRIGHT, sec: 1.6, end: 0.3, make(out, _, play) {
    for (const m of [65, 69, 72, 77]) paste(out, cut(play('choir', m), 1.3, 0.7), 0, 0.3);
    for (const [i, m] of [77, 81, 84, 89].entries()) paste(out, play('bell', m), i * 0.03, 0.25);
  } },
  /** Cold Feet: ice forms. */
  chill: { versions: 2, sec: 0.4, cut: 500, make([out], r) {
    for (let i = 0; i < 7; i++) ring(out, i * 0.028 + r() * 0.015, 0.4 + r() * 0.4, [[2600 + r() * 2600, 0.03, 1], [6000 + r() * 2000, 0.012, 0.4]]);
  } },
  /** Highlighter: two strokes with a felt pen. */
  mark: { versions: 1, rate: BRIGHT, sec: 0.25, make([out], r) { hiss(out, 0, 0.06, 1, r, 'bp', (t) => 2200 + 20000 * t, 3, (t) => hump(t, 0.05)); hiss(out, 0.07, 0.09, 1, r, 'bp', (t) => 3600 - 14000 * t, 3, (t) => hump(t, 0.08)); ring(out, 0.15, 0.5, [[1760, 0.02, 1]]); } },
  /** One and Done is loaded again: a heavy lock closes. */
  one: { versions: 1, rate: BRIGHT, sec: 0.8, drive: 1.8, end: 0.1, make([out], r, play) {
    const box = bits(r);
    hiss(out, 0, 0.09, 1.6, r, 'bp', () => 1700, 0.8, (t) => fall(t, 0.012));
    thump(out, 0, 0.45, 1.5, 58, 190, 0.018, 0.1);
    paste([out], box[2], 0, 0.8, 0, 0.55);
    paste([out], box[4], 0.004, 0.7, 0, 0.8);
    tune([out], play, 'marimba', [[74, 0.09, 0.3], [81, 0.17, 0.6], [62, 0.17, 0.5]], 0.7);
  } },
  /** Bubble Wrap. */
  wrap: { versions: 3, rate: DARK, sec: 0.3, drive: 1.4, make([out], r) { for (let i = 0; i < 6; i++) { const k = 500 + r() * 700; drop(out, i * 0.035 + r() * 0.02, 0.025, 1, k, k * 2); } } },
  /** Heavy Landing. */
  stomp: { versions: 2, rate: BRIGHT, sec: 1, drive: 1.9, end: 0.15, make([out], r) {
    const box = bits(r);
    thump(out, 0, 0.9, 1, 38, 120, 0.05, 0.2);
    hiss(out, 0, 0.6, 1.2, r, 'lp', (t) => 150 + 1800 * fall(t, 0.05), 0.8, (t) => fall(t, 0.09));
    for (let i = 0; i < 4; i++) paste([out], box[i], 0.1 + r() * 0.25, 0.2, 0, 0.6 + r() * 0.4);
  } },
  /** Sore Loser: a ghost gets up, and its heart beats faster and faster. */
  sore: { versions: 1, rate: DARK, sec: 3.9, drive: 1.3, end: 0.3, make([out], r, play) {
    const v = sine();
    const ghosts = [1, 1.19, 1.5].map(() => sine(r()));
    layer(out, 0, 1, 0.5, (t) => { const f = (180 + 420 * join(t, 0, 0.6)) * (1 + 0.03 * v(7)); return (ghosts[0](f) + 0.6 * ghosts[1](f * 1.19) + 0.4 * ghosts[2](f * 1.5)) * hump(t, 1); });
    hiss(out, 0, 0.8, 0.8, r, 'bp', (t) => 400 + 4000 * join(t, 0, 0.6), 2, (t) => hump(t, 0.8) ** 2);
    paste([out], cut(play('choir', 62), 1, 0.6), 0.1, 0.25);
    for (let i = 0; i < 10; i++) thump(out, 0.6 + i * (0.5 - i * 0.02), 0.2, 0.9, 45, 40, 0.03, 0.05);
  } },
  /** Unpaid Intern: a typewriter. */
  moon: { versions: 3, rate: BRIGHT, sec: 0.09, make([out], r) { hiss(out, 0, 0.04, 1, r, 'bp', () => 2900 + r() * 200, 1.5, (t) => fall(t, 0.005)); ring(out, 0.002, 0.5, [[1250 + r() * 200, 0.012, 1]]); } },
  /** Victory Lap. */
  lap: { versions: 1, rate: DARK, sec: 0.9, end: 0.1, make(out, _, play) { tune(out, play, 'marimba', [[74, 0, 0.3], [77, 0.07, 0.3], [81, 0.14, 0.3], [86, 0.21, 0.65]], 0.6); tune(out, play, 'whistle', [[86, 0.21, 0.25]], 0.25); } },
  /** Boomerang Tax: caught. */
  back: { versions: 1, rate: DARK, sec: 0.36, make([out], r) { for (let i = 0; i < 3; i++) hiss(out, i * 0.08, 0.08, 0.5 + i * 0.25, r, 'bp', () => 700 + i * 350, 2, (t) => hump(t, 0.07) ** 2); ring(out, 0.24, 0.8, [[620, 0.02, 1], [1500, 0.01, 0.5]]); } },

  /** Loyalty Card: a stamp. */
  loyal: { versions: 2, rate: DARK, sec: 0.16, drive: 1.4, make([out], r) { thump(out, 0, 0.12, 0.8, 120, 160, 0.01, 0.02); ring(out, 0.05, 0.4, [[1320 + r() * 60, 0.02, 1], [2640, 0.01, 0.4]]); } },
  /** Spicy Rounds: it sizzles like something in a hot pan. */
  spicy: { versions: 2, rate: BRIGHT, sec: 0.7, drive: 2, end: 0.12, make([out], r) {
    const f = new Filter(), g = new Filter(), spit = shaky(r, 45);
    layer(out, 0, 0.7, 0.8, (t) => { const n = r() * 2 - 1; return (f.run(n, 2800, 1.1).bp + 0.5 * g.run(n, 1500, 1).bp) * clamp(0.5 + 0.5 * spit(), 0.05, 1.6) * rise(t, 0.012) * (0.7 * fall(t, 0.09) + 0.45 * fall(t, 0.3)); });
    for (let i = 0; i < 16; i++) crackle(out, 0.65 * r() ** 1.3, 0.25 + 0.5 * r() * r(), r, 1400 + 2200 * r());
  } },
  /** Power Nap: a snore through the nose, breathing in, "chhhrrrk", and the whistle at its end. */
  nap: { versions: 1, rate: DARK, sec: 1.7, drive: 1.4, end: 0.1, make([out], r) {
    const f = [[330, 3, 1], [950, 4, 0.8], [2300, 4, 0.5]].map(([k, q, g]) => ({ k, q, g, f: new Filter() })), j = shaky(r, 30), w = sine(), v = sine();
    let p = 0, wide = 1;
    layer(out, 0, 0.78, 1, (t) => {
      const u = t / 0.78, n = r() * 2 - 1;
      p += (62 + 46 * u * u) * (1 + 0.1 * j()) / SR; // the soft palate flaps, faster and faster
      if (p > 1) { p -= 1; wide = 0.6 + 0.8 * r(); }
      const flap = wide * fall(p, 0.16) * join(u, 0.12, 0.45), x = flap * (0.7 + 1.1 * n) + n * 0.28;
      let y = 0;
      for (const b of f) y += b.f.run(x, b.k * (1 + 0.35 * u), b.q).bp * b.g;
      return sat(y * 0.7, 2.2) * join(u, 0, 0.5) * (1 - join(u, 0.9, 1));
    });
    layer(out, 0.85, 0.75, 0.52, (t) => w(1250 - 520 * join(t, 0, 0.75) + 25 * v(6)) * hump(t, 0.75));
  } },
  /** The Cat wants to play, in turn as a plain house cat, "miaow", and as a big, old, hungry tomcat, "mraaaooow". */
  meow: { versions: 2, rate: BRIGHT, sec: 1.46, raw: true, make(out, r, _, __, version) {
    const old = version === 1, long = old ? 1.25 + r() * 0.15 : 0.8 + r() * 0.12, k = old ? 0.95 + r() * 0.1 : 0.96 + r() * 0.1;
    if (old) {
      voice(out[0], 0, long, 1, r, {
        pitch: [[0, 270 * k], [0.25, 430 * k], [0.55, 465 * k], [0.75, 400 * k], [1, 250 * k]], size: 0.82,
        one: [[0, 420], [0.1, 760], [0.3, 1450], [0.58, 1500], [0.8, 1000], [1, 560]], two: [[0, 1700], [0.1, 3000], [0.3, 3000], [0.58, 2700], [0.8, 1900], [1, 1200]],
        loud: [[0, 0], [0.06, 0.4], [0.28, 0.9], [0.55, 1], [0.78, 0.6], [0.93, 0.2], [1, 0]], trill: [[0, 0.5], [0.14, 0.3], [0.24, 0]], rough: [[0, 0.5], [0.25, 0.22], [0.6, 0.16], [1, 0.6]], breath: 0.14,
      });
    } else {
      voice(out[0], 0, long, 1, r, {
        pitch: [[0, 470 * k], [0.34, 720 * k], [0.55, 690 * k], [1, 400 * k]],
        one: [[0, 420], [0.13, 760], [0.42, 1500], [0.6, 1420], [1, 560]], two: [[0, 1900], [0.14, 3500], [0.45, 3000], [0.65, 2500], [1, 1300]],
        loud: [[0, 0], [0.07, 0.4], [0.18, 0.5], [0.4, 1], [0.62, 0.9], [0.86, 0.4], [1, 0]], rough: [[0, 0.25], [0.2, 0.05], [0.7, 0.04], [1, 0.3]], breath: 0.06,
      });
    }
    finish(out, { drive: old ? 1.4 : 1.2, end: 0.05, cut: old ? 110 : 120 });
  } },
  /** Her paw has caught somebody: two breaths of a purr as large as a house, and then she is only a small cat with a happy "mrrr?". */
  purr: { versions: 1, rate: DARK, sec: 3.45, drive: 1.7, end: 0.05, cut: 60, make([out], r) {
    const nose = (at: number, sec: number, from: number, to: number): void => hiss(out, at, sec, 0.12, r, 'bp', (t) => from + (to - from) * (t / sec), 1.6, (t) => hump(t, sec) ** 1.5);
    purring(out, 0, 1.45, 1, r, 20, [[165, 3, 1.5], [330, 3, 1.1], [760, 3, 0.7]], 0.05, 1000);
    purring(out, 1.5, 1.5, 0.85, r, 21.5, [[200, 3, 1.1], [500, 3, 1.1], [1250, 3, 0.8]], 0.09, 1500);
    nose(0.1, 1.3, 1500, 900); nose(1.5, 1.4, 1300, 2400);
    voice(out, 2.9, 0.52, 0.14, r, { pitch: [[0, 340], [0.5, 430], [1, 680]], one: [[0, 420], [0.7, 560], [1, 820]], two: [[0, 1700], [1, 2600]], loud: [[0, 0], [0.2, 0.6], [0.75, 0.9], [1, 0]], trill: [[0, 0.8], [0.65, 0.65], [1, 0]], beat: 26, breath: 0.08 });
  } },
  /** Do Not Disturb: a door slams. */
  shove: { versions: 2, rate: DARK, sec: 0.6, drive: 1.9, end: 0.05, make([out], r) {
    const box = bits(r);
    thump(out, 0.02, 0.5, 1, 55, 170, 0.02, 0.09);
    hiss(out, 0, 0.3, 1, r, 'lp', (t) => 300 + 3600 * fall(t, 0.03), 0.8, (t) => fall(t, 0.05));
    paste([out], box[3], 0.12, 0.3, 0, 0.7);
  } },
  /** Keep the Change: a handful of coins. */
  change: { versions: 2, rate: BRIGHT, sec: 0.5, end: 0.05, make([out], r) { for (let i = 0; i < 7; i++) { const k = 2100 + r() * 1900; ring(out, i * 0.03 + r() * 0.03, 0.5 + r() * 0.5, [[k, 0.04, 1], [k * 1.62, 0.03, 0.6], [k * 2.4, 0.015, 0.3]]); } } },
  /** Excuse Me: a shoulder in the belly, a full thud, and "oof". */
  ram: { versions: 2, rate: DARK, sec: 0.6, drive: 1.7, end: 0.08, make([out], r) {
    const z = saw(), f1 = new Filter(), f2 = new Filter(), f3 = new Filter(), p = 0.92 + r() * 0.16;
    thump(out, 0, 0.4, 1.1, 56, 140, 0.03, 0.09);
    hiss(out, 0, 0.16, 2, r, 'lp', (t) => 300 + 1700 * fall(t, 0.02), 0.9, (t) => fall(t, 0.03));
    layer(out, 0.055, 0.27, 2.6, (t) => { // the mouth closes from "o" to "oo"
      const x = z(p * (185 - 260 * t)) * 0.8 + (r() * 2 - 1) * 0.35, k = join(t, 0.02, 0.2);
      return (f1.run(x, 520 - 210 * k, 5).bp + 0.6 * f2.run(x, 960 - 210 * k, 6).bp + 0.15 * f3.run(x, 2300, 6).bp) * rise(t, 0.012) * (1 - join(t, 0.1, 0.27));
    });
    hiss(out, 0.25, 0.16, 0.3, r, 'bp', () => 2700, 0.7, (t) => hump(t, 0.15)); // f
  } },
  /** Vacuum Cleaner: it starts, runs, and swallows. The burst has its own sound. */
  vacuum: { versions: 1, rate: DARK, sec: 1.6, drive: 1.4, end: 0.05, make([out], r) {
    const z = saw(), f = new Filter(), o = sine(), up = (t: number): number => 110 + 230 * join(t, 0, 0.5) + 60 * join(t, 0.9, 1.5);
    layer(out, 0, 1.55, 0.7, (t) => f.run(z(up(t)) + 0.4 * o(up(t) * 2.01), 500 + 1600 * join(t, 0, 0.6), 2).bp * rise(t, 0.1));
    hiss(out, 0, 1.55, 1, r, 'bp', (t) => 500 + 2600 * join(t, 0, 1.4), 1.1, (t) => rise(t, 0.15) * (0.6 + 0.4 * join(t, 0.8, 1.5)));
    for (const at of [0.7, 1.0, 1.25]) drop(out, at, 0.09, 0.6, 300, 1100);
  } },
  /** Special Delivery swings above somebody, and its keys jingle to the left and to the right: "who, me?" It ends where the next one begins. */
  pianoHangs: { versions: 1, rate: DARK, sec: 0.65, drive: 1.3, end: 0.05, make([out], r) {
    for (const [m, at, g] of [[81, 0, 0.8], [87, 0.02, 0.7], [82, 0.16, 0.8], [88, 0.18, 0.7], [83, 0.32, 0.9], [89, 0.34, 0.8], [84, 0.48, 0.9], [90, 0.5, 0.8]]) { const f = hz(m); ring(out, at, g, [[f, 0.12, 1], [f * 1.004, 0.1, 0.6], [f * 2.006, 0.06, 0.5], [f * 3.02, 0.03, 0.3]]); hiss(out, at, 0.02, 0.4 * g, r, 'bp', () => 2100, 1, (t) => fall(t, 0.004)); }
  } },
  /** It falls: a hand that is not there runs down all the keys, with a whistle over it. The last keys still ring when it lands after 0.13 s. */
  pianoFalls: { versions: 1, rate: DARK, sec: 0.2, drive: 1.4, end: 0.05, make([out], r) {
    const w = sine();
    for (let i = 0; i < 7; i++) { const f = hz(93 - i * 6.5) * (1 + (r() - 0.5) * 0.01); ring(out, i * 0.018, 0.5 + i * 0.06, [[f, 0.025, 1], [f * 2.004, 0.018, 0.5], [f * 3.01, 0.01, 0.3]]); }
    layer(out, 0, 0.135, 0.35, (t) => w(2300 * 0.13 ** (t / 0.135)) * rise(t, 0.005));
  } },
  /** And its arrival: wood, and every key at once. */
  piano: { versions: 2, rate: DARK, sec: 1.8, drive: 1.8, end: 0.3, make([out], r) {
    const box = bits(r);
    thump(out, 0, 0.6, 1, 48, 150, 0.03, 0.12);
    hiss(out, 0, 0.4, 0.9, r, 'lp', (t) => 300 + 4000 * fall(t, 0.04), 0.8, (t) => fall(t, 0.06));
    for (const m of [29, 36, 41, 42, 47, 51, 54, 58, 61, 66, 67, 73, 78]) { const f = hz(m) * (1 + (r() - 0.5) * 0.02), l = 0.75 - m * 0.006; ring(out, r() * 0.03, 0.3, [[f, l, 1], [f * 2.003, l * 0.7, 0.5], [f * 3.01, l * 0.4, 0.25]]); }
    for (let i = 0; i < 5; i++) paste([out], box[i], 0.12 + r() * 0.5, 0.2, 0, 0.6 + r() * 0.5);
    for (const [at, m] of [[0.75, 78], [1.05, 73]]) ring(out, at, 0.25, [[hz(m), 0.16, 1], [hz(m) * 2, 0.08, 0.4]]); // two late keys
  } },
  /** Clearance Sale: the bell of a shop, and paper everywhere. */
  sale: { versions: 1, rate: BRIGHT, sec: 0.8, drive: 1.4, end: 0.1, make(out, r, play) {
    tune(out, play, 'bell', [[86, 0, 0.3], [81, 0.1, 0.6]], 0.5);
    for (let i = 0; i < 9; i++) hiss(out[0], 0.02 + i * 0.035, 0.06, 0.5, r, 'bp', () => 1800 + r() * 2600, 1.2, (t) => hump(t, 0.05) ** 2);
    thump(out[0], 0, 0.3, 0.7, 70, 160, 0.02, 0.06);
  } },
} satisfies Record<string, Recipe>;
