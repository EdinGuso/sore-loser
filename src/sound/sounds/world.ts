// Moving, the arena, the magazine, the card pick and the countdown.
import { fall, Filter, hiss, hump, hz, join, layer, paste, ring, rise, sat, saw, sine, SR } from '../dsp.ts';
import { bits, BRIGHT, DARK } from '../instruments.ts';
import { cut, thump } from './kit.ts';
import type { Recipe } from './kit.ts';

export const WORLD_SOUNDS = {
  jump: { versions: 3, rate: DARK, sec: 0.26, drive: 1.4, make([out], r) {
    const o = sine(), k = sine(), p = 1 + (r() - 0.5) * 0.08;
    layer(out, 0, 0.2, 0.7, (t) => { const f = p * (170 + 330 * join(t, 0, 0.09) - 60 * join(t, 0.09, 0.2)); return o(f, 0.9 * fall(t, 0.05) * k(f * 2)) * rise(t, 0.004) * fall(t, 0.07); });
    hiss(out, 0, 0.18, 0.6, r, 'bp', (t) => 500 + 1800 * join(t, 0, 0.1), 1.2, (t) => hump(t, 0.14) ** 1.5);
    hiss(out, 0, 0.02, 0.5, r, 'bp', () => 900, 1, (t) => fall(t, 0.005));
  } },
  /** In the air there is nothing to push against, so it flaps. */
  jumpAir: { versions: 3, rate: DARK, sec: 0.3, drive: 1.4, make([out], r) {
    const o = sine(), k = sine(), p = 1 + (r() - 0.5) * 0.06;
    layer(out, 0, 0.24, 0.6, (t) => o(p * (300 + 520 * join(t, 0, 0.13)), 1.2 * fall(t, 0.06) * k(600)) * rise(t, 0.004) * fall(t, 0.08));
    for (const at of [0, 0.055, 0.105]) hiss(out, at, 0.06, 0.8, r, 'bp', () => 1300 + at * 9000, 1.3, (t) => hump(t, 0.05) ** 2);
  } },
  /** The last jump of a Spring Chicken. */
  cluck: { versions: 2, rate: DARK, sec: 0.3, drive: 1.5, make([out], r) {
    const k = 0.93 + r() * 0.14;
    for (const [at, sec, from, to] of [[0, 0.05, 800, 1300], [0.08, 0.05, 850, 1250], [0.16, 0.12, 1500, 650]]) {
      const z = saw(), f = new Filter();
      layer(out, at, sec, 1, (t) => f.run(z(0.5 * k * from * (to / from) ** (t / sec)), 1500, 3).bp * hump(t, sec) ** 0.6);
    }
  } },
  land: { versions: 3, rate: DARK, sec: 0.2, drive: 1.4, make([out], r) {
    const o = sine();
    layer(out, 0, 0.2, 1, (t) => sat(o(58 + 120 * fall(t, 0.018)) * 1.3, 1.3) * fall(t, 0.045));
    hiss(out, 0, 0.1, 0.5, r, 'lp', (t) => 300 + 1500 * fall(t, 0.015), 0.8, (t) => fall(t, 0.025));
  } },
  /** Boing. A real one. */
  pad: { versions: 2, rate: DARK, sec: 0.8, drive: 1.5, end: 0.08, make([out], r) {
    const o = sine(), m = sine(), w = sine();
    layer(out, 0, 0.8, 1, (t) => { const k = (95 + 330 * join(t, 0, 0.3)) * (1 + 0.16 * fall(t, 0.22) * w(17 + 12 * t)); return sat(o(k, (3.2 * fall(t, 0.16) + 0.4) * m(k * 1.41)) * 1.3, 1.3) * rise(t, 0.002) * fall(t, 0.2); });
    hiss(out, 0, 0.3, 0.45, r, 'bp', (t) => 600 + 3000 * join(t, 0, 0.2), 1.5, (t) => fall(t, 0.09));
  } },
  glass: { versions: 2, sec: 1.2, wide: true, drive: 1.6, end: 0.15, cut: 300, make(sides, r) {
    for (const s of sides) {
      hiss(s, 0, 0.3, 0.9, r, 'hp', () => 3500, 0.8, (t) => fall(t, 0.006) + 0.35 * fall(t, 0.07));
      for (let i = 0; i < 26; i++) { const at = 0.004 + r() ** 2.2 * 0.7, k = 2100 + r() * 6200; ring(s, at, 0.28 * (1 - at) * (0.4 + r() * 0.6), [[k, 0.02 + r() * 0.06, 1], [k * 1.53, 0.015 + r() * 0.03, 0.5], [k * 2.31, 0.01, 0.3]]); }
    }
  } },
  glassTick: { versions: 3, sec: 0.2, make([out], r) {
    ring(out, 0, 1, [[2700, 0.03, 1], [4350, 0.02, 0.6], [6900, 0.01, 0.4]], r, 0.06);
    hiss(out, 0, 0.02, 0.6, r, 'hp', () => 4000, 0.8, (t) => fall(t, 0.003));
  } },
  /** The energy field throws somebody up: it fries, and then it spits. */
  field: { versions: 2, rate: BRIGHT, sec: 0.9, drive: 1.5, end: 0.1, make([out], r) {
    const o = sine(), m = sine(), z = saw(), f = new Filter();
    layer(out, 0, 0.35, 0.6, (t) => f.run(z(55 + 20 * Math.sin(t * 240)), 900 + 2600 * fall(t, 0.1), 1.5).bp * (r() < 0.6 ? 1 : 0.2) * fall(t, 0.12));
    hiss(out, 0, 0.6, 1, r, 'bp', (t) => 700 + 3600 * join(t, 0, 0.12), 0.9, (t) => rise(t, 0.02) * fall(t, 0.13));
    layer(out, 0.05, 0.8, 0.9, (t) => { const k = 90 + 420 * join(t, 0, 0.35); return sat(o(k, 2.4 * fall(t, 0.15) * m(k * 1.41)) * 1.3, 1.3) * rise(t, 0.01) * fall(t, 0.17); });
  } },
  /** The same with a block: short and clean. */
  fieldSaved: { versions: 1, rate: DARK, sec: 0.6, drive: 1.2, end: 0.1, make([out]) {
    const o = sine(), o2 = sine();
    layer(out, 0, 0.6, 1, (t) => { const k = 146.8 + 293.7 * join(t, 0, 0.18); return (o(k) + 0.5 * o2(k * 1.5)) * rise(t, 0.01) * fall(t, 0.14); });
  } },
  /** The shield is plugged in again: a click, and a hum that stays on its note, because it is not ready yet. */
  loads: { versions: 1, rate: DARK, sec: 0.34, drive: 1.2, end: 0.06, make([out], r) {
    const o = sine(), o2 = sine();
    hiss(out, 0, 0.03, 0.5, r, 'bp', () => 1800, 1.5, (t) => fall(t, 0.005));
    layer(out, 0.03, 0.3, 1, (t) => (o(220) + 0.35 * o2(440)) * rise(t, 0.02) * fall(t, 0.1) * (0.6 + 0.4 * Math.sin(t * 2 * Math.PI * 22)));
  } },
  /** A gate is about to move. */
  alarm: { versions: 1, rate: DARK, sec: 0.16, make([out], r) { ring(out, 0, 1, [[988, 0.03, 1], [1976, 0.015, 0.4], [2700, 0.008, 0.3]], r, 0.001); } },

  /** The magazine comes out, and a new one goes in. */
  magOut: { versions: 2, rate: BRIGHT, sec: 0.22, make([out], r) {
    const box = bits(r);
    hiss(out, 0, 0.05, 0.8, r, 'bp', () => 2600, 1.5, (t) => fall(t, 0.006));
    hiss(out, 0.03, 0.12, 0.5, r, 'bp', (t) => 1400 + 9000 * t, 1.5, (t) => hump(t, 0.1));
    paste([out], box[1], 0.01, 0.4, 0, 0.8);
  } },
  magIn: { versions: 2, rate: BRIGHT, sec: 0.3, drive: 1.4, make([out], r) {
    const box = bits(r);
    for (const [at, k] of [[0, 0.75], [0.075, 1.1]]) { hiss(out, at, 0.05, 1, r, 'bp', () => 1900 * k, 1.2, (t) => fall(t, 0.007)); paste([out], box[2], at, 0.35, 0, k); }
    thump(out, 0.075, 0.15, 0.6, 90, 160, 0.01, 0.03);
  } },

  /** Cards turn over: paper, not a computer. */
  flip: { versions: 3, rate: BRIGHT, sec: 0.3, drive: 1.4, make([out], r) {
    [0, 0.05, 0.1].forEach((at, i) => {
      const f = new Filter(), g = new Filter();
      layer(out, at + r() * 0.012, 0.09, 1 - 0.3 * (i % 2), (t) => f.run(r() * 2 - 1, 1500 + 3500 * join(t, 0, 0.04), 1).bp * hump(t, 0.045) ** 2 + 0.9 * g.run(r() * 2 - 1, 2300, 1.4).bp * fall(Math.abs(t - 0.045), 0.0025));
    });
  } },
  /** The chosen card is slapped on the table. */
  slap: { versions: 2, rate: BRIGHT, sec: 0.26, drive: 1.6, make([out], r) {
    hiss(out, 0, 0.06, 1, r, 'bp', () => 1900, 0.8, (t) => fall(t, 0.008));
    thump(out, 0, 0.25, 0.9, 88, 190, 0.014, 0.05);
    ring(out, 0, 0.35, [[520, 0.022, 1], [1240, 0.012, 0.5]], r);
  } },
  /** The countdown: a wooden block. */
  tick: { versions: 1, rate: DARK, sec: 0.25, drive: 1.4, make([out], r) { ring(out, 0, 1, [[hz(74), 0.03, 1], [hz(74) * 3.9, 0.012, 0.4]], r); thump(out, 0, 0.2, 0.7, 60, 130, 0.015, 0.05); } },
  go: { versions: 1, rate: BRIGHT, sec: 1, drive: 1.4, end: 0.2, make(out, _, play, drum) {
    for (const [m, g] of [[62, 0.4], [69, 0.4], [74, 0.6], [86, 0.3]]) paste(out, play('marimba', m > 87 ? m - 12 : m), 0, g);
    paste(out, play('bell', 86), 0, 0.2);
    paste(out, drum('kick'), 0, 0.7);
    paste(out, drum('snare'), 0, 0.3);
  } },
  /** Match point. */
  heart: { versions: 1, rate: DARK, sec: 0.6, drive: 1.6, end: 0.1, make([out]) { thump(out, 0, 0.3, 1, 42, 45, 0.04, 0.07); thump(out, 0.17, 0.3, 0.7, 40, 40, 0.04, 0.07); } },
  /** The energy field starts to rise: a horn far away. */
  siren: { versions: 1, rate: DARK, sec: 2.6, drive: 1.3, end: 0.3, make(out, _, play) {
    for (const [at, len] of [[0, 0.7], [0.9, 1.2]]) for (const [m, g] of [[45, 0.8], [51, 0.6], [57, 0.3]]) paste(out, cut(play('horn', m), len, 0.2), at, g);
  } },
  /** Runs all the time while machines are near. The end fits the start. */
  machines: { versions: 1, rate: DARK, sec: 2, raw: true, make([out], r) {
    const f = new Filter(), n = out.length, noise = Array.from({ length: n }, () => r() * 2 - 1);
    for (let i = -n; i < n; i++) { const y = f.run(noise[(i + n) % n], 170, 0.7).lp; if (i >= 0) { const t = i / n; out[i] = 0.9 * y + 0.3 * Math.sin(Math.PI * 2 * 104 * t) + 0.12 * Math.sin(Math.PI * 2 * 208 * t); } }
  } },
  /** The gust of Laundry Day: a breath that says "wooo", sheets that flap in it, and a line that squeaks. Runs all the time too, and gets higher with the wind. */
  gust: { versions: 1, rate: DARK, sec: 4, raw: true, make([out], r) {
    const n = out.length, noise = Array.from({ length: n }, () => r() * 2 - 1), low = new Filter(), one = new Filter(), two = new Filter(), flap = new Filter(), o = sine(), eek = sine();
    const flaps = Array.from({ length: 22 }, (_, i) => [((i + 0.5 * r()) * 4) / 22, 0.05 + 0.05 * r(), 0.4 + 0.6 * r()]), squeaks = [[0.7, 0.13, 1150, 1500], [0.92, 0.17, 1400, 1000], [2.9, 0.12, 1200, 1600]];
    // Whole waves only, and the filters hear the round before, so that the end fits the start.
    for (let i = -n; i < n; i++) {
      const t = ((i + n) % n) / SR, x = noise[(i + n) % n], w = (Math.PI * 2 * t) / 4, f = 420 * (1 + 0.2 * Math.sin(2 * w) + 0.06 * Math.sin(7 * w) + 0.02 * Math.sin(22 * w)), swell = 0.75 + 0.25 * Math.sin(3 * w + 1);
      let y = (one.run(x, f, 7).bp * 2 + two.run(x, f * 2.3, 5).bp * 0.5 + 0.13 * o(f)) * swell + low.run(x, 260, 0.7).lp * 0.35;
      const at = flaps.find(([from, sec]) => t >= from && t < from + sec), wet = flap.run(x, 950, 0.9).bp;
      if (at) y += wet * 0.7 * at[2] * hump(t - at[0], at[1]) ** 2;
      for (const [from, sec, a, b] of squeaks) if (t >= from && t < from + sec) y += 0.07 * eek(a + ((b - a) * (t - from)) / sec) * hump(t - from, sec);
      if (i >= 0) out[i] = 1.2 * y;
    }
  } },
} satisfies Record<string, Recipe>;
