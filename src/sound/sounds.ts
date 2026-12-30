import { empty, fall, Filter, finish, hiss, hump, hz, join, layer, paste, ring, rise, sat, saw, sine, SR, tumble } from './dsp.ts';
import type { Random, Samples, Sides } from './dsp.ts';
import { bits } from './instruments.ts';
import type { DrumName, ToneName } from './instruments.ts';

type Play = (name: ToneName, note: number) => Sides;
/** versions: so that a sound that comes often is not always the same. rate: samples per second, 44100 when not given. */
interface Recipe { versions: number; rate?: number; make: (r: Random, play: Play, drum: (name: DrumName) => Sides) => Sides }

const HALF = 22050, MOST = 32000;
const stereo = (sec: number): Sides => [empty(sec), empty(sec)];
/** A finished note, cut to len seconds with a soft end. */
const cut = (note: Sides, len: number, soft = 0.035): Sides => note.map((d) => {
  const e = d.slice(0, Math.round(len * SR)), n = Math.min(Math.round(soft * SR), e.length);
  for (let i = 0; i < n; i++) e[e.length - 1 - i] *= i / n;
  return e;
});
/** Notes one after the other. list: [note, when, how long]. */
const tune = (out: Sides, play: Play, name: ToneName, list: number[][], gain: number, pan = 0, up = 0): void => {
  for (const [m, at, len] of list) paste(out, cut(play(name, m + up), len), at, gain, pan);
};
/** A drop of sound that slides from one pitch to another: "blub". */
const drop = (out: Samples, at: number, sec: number, gain: number, from: number, to: number): void => {
  const o = sine();
  layer(out, at, sec, gain, (t) => o(from * (to / from) ** (t / sec)) * hump(t, sec) ** 0.7);
};
/** Something heavy: a deep tone that falls. */
const thump = (out: Samples, at: number, sec: number, gain: number, low: number, high: number, quick: number, tau: number): void => {
  const o = sine();
  layer(out, at, sec, gain, (t) => sat(o(low + high * fall(t, quick)) * 1.5, 1.6) * fall(t, tau) * rise(t, 0.001));
};

const clatter = (count: number) => (r: Random): Sides => {
  const sides = stereo(1.7), box = bits(r);
  for (let i = 0; i < count; i++) tumble(sides, box[i % box.length], r, 0.02 + r() * 0.65, 0.3 + r() * 0.5, r() * 2 - 1, 0.75 + r() * 0.7);
  return finish(sides, { drive: 1.4, end: 0.1 });
};
const blast = (size: number) => (r: Random): Sides => {
  const sec = 0.9 + size * 0.7, sides = stereo(sec), low = empty(sec), o = sine(), o2 = sine(), box = bits(r);
  layer(low, 0, sec, 0.75, (t) => sat(o(43 + (95 - size * 12) * fall(t, 0.05 + size * 0.03) + 700 * fall(t, 0.004)) * 1.5, 1.8) * fall(t, 0.13 + size * 0.14) * rise(t, 0.001));
  layer(low, 0, 0.3, 0.9, (t) => sat(o2(118 + 300 * fall(t, 0.03)) * 2, 2) * fall(t, 0.05));
  for (const s of sides) {
    paste([s], [low], 0, 1);
    hiss(s, 0, 0.02, 2, r, 'hp', () => 2800, 0.6, (t) => fall(t, 0.003)); // the crack
    const f = new Filter(), f2 = new Filter(), g = new Filter();
    layer(s, 0, sec, 2.4, (t) => { // the fire ball, in several pushes
      const push = fall(t, 0.05) + (t > 0.035 ? 0.7 * fall(t - 0.035, 0.09) : 0) + (t > 0.09 ? 0.4 * fall(t - 0.09, 0.13 + size * 0.12) : 0);
      const x = f2.run(f.run(r() * 2 - 1, 180 + 5200 * fall(t, 0.055 + size * 0.03) + 700 * fall(t, 0.3), 0.8).lp, 9000, 0.7).lp;
      return sat(x * 2.2, 1.6) * push * 0.62;
    });
    let spark = 0;
    layer(s, 0.08, sec - 0.1, 0.5, (t) => { if (r() < 0.0016 * fall(t, 0.25 + size * 0.2)) spark = 0.5 + r(); spark *= 0.982; return g.run((r() * 2 - 1) * spark, 3400, 1).bp; }); // crackle
  }
  for (let i = 0; i < 3 + size * 5; i++) tumble(sides, box[i % 6], r, 0.16 + r() * 0.4, 0.05 + r() * 0.07, r() * 2 - 1, 0.7 + r());
  return finish(sides, { drive: 2.1, end: 0.2 });
};

/** "Na-na na-na boo boo", as a fanfare: [note, when, how long]. */
const TEASE = [[72, 0, 0.13], [72, 0.15, 0.13], [69, 0.3, 0.25], [74, 0.52, 0.09], [72, 0.6, 0.26], [77, 0.9, 0.7]];

/** Each one is built from layers: click, body, weight below, noise, and what makes it silly. */
export const SOUNDS = {
  /** Snap, "pyoo" with a thump under it, and a small clack of the gun. */
  shot: { versions: 5, make(r) {
    const out = empty(0.3), p = 1 + (r() - 0.5) * 0.07, o = sine(), m = sine(), s = sine(), z = saw(), v = new Filter(), n = new Filter();
    hiss(out, 0, 0.012, 1.2, r, 'hp', () => 3400, 0.7, (t) => fall(t, 0.0022));
    layer(out, 0, 0.16, 1.25, (t) => sat(n.run(r() * 2 - 1, 600 + 6500 * fall(t, 0.02), 0.9).lp * 2.4, 1.4) * fall(t, 0.026));
    layer(out, 0, 0.26, 0.8, (t) => { const f = p * (150 + 1700 * fall(t, 0.008) + 420 * fall(t, 0.04)); return sat(o(f, 2.4 * fall(t, 0.03) * m(f * 1.5)) * 1.5, 1.5) * fall(t, 0.05) * rise(t, 0.0006); });
    layer(out, 0, 0.2, 0.4, (t) => v.run(z(p * (105 + 240 * fall(t, 0.03))), p * (500 + 2300 * fall(t, 0.035)), 5).bp * 2 * fall(t, 0.055));
    layer(out, 0, 0.28, 0.6, (t) => s(p * (74 + 170 * fall(t, 0.022))) * fall(t, 0.055) * rise(t, 0.001));
    ring(out, 0.045 + r() * 0.008, 0.09, [[1850, 0.012, 1], [3120, 0.009, 0.7], [4700, 0.006, 0.5]], r, 0.04);
    return finish([out], { drive: 2.2 });
  } },
  /** What many cards add: the shot sings, in the key of the music. */
  shotWild: { versions: 2, rate: MOST, make(r) {
    const sides = stereo(0.4);
    sides.forEach((s, side) => [62, 69, 74, 81].forEach((m, i) => {
      const o = saw(r()), f = new Filter(), k = hz(m) * (1 + (side ? 1 : -1) * 0.004);
      layer(s, i * 0.004, 0.38, 0.4, (t) => f.run(o(k * (1 + 0.6 * fall(t, 0.012))), 700 + 7000 * fall(t, 0.05), 3).bp * fall(t, 0.075));
    }));
    return finish(sides, { drive: 1.6, cut: 200, end: 0.05 });
  } },
  /** With very many cards: a short choir and brass under the first shot. Not reasonable. */
  shotGlory: { versions: 2, rate: HALF, make(r, play) {
    const out = [empty(0.6)];
    for (const [m, g] of [[50, 0.5], [57, 0.4], [62, 0.5], [69, 0.3]]) paste(out, play('brass', m), 0, g);
    for (const m of [62, 69, 74]) paste(out, play('choir', m), 0, 0.3);
    for (let i = 0; i < out[0].length; i++) out[0][i] *= fall(i / SR, 0.13);
    thump(out[0], 0, 0.6, 0.8, 55, 90, 0.05 + r() * 0.01, 0.16);
    return finish(out, { drive: 1.8, end: 0.1 });
  } },
  /** One and Done, and other huge bullets. */
  cannon: { versions: 2, make(r) {
    const sides = stereo(1.2), low = empty(1.2), z = saw(), v = new Filter(), box = bits(r);
    const o = sine();
    layer(low, 0, 1.2, 0.85, (t) => sat(o(44 + 130 * fall(t, 0.05) + 1200 * fall(t, 0.005)) * 1.6, 2) * fall(t, 0.24) * rise(t, 0.0008));
    layer(low, 0, 0.5, 1.3, (t) => sat(v.run(z(58 + 190 * fall(t, 0.07)), 260 + 1500 * hump(t, 0.22), 3.5).bp * 2, 1.4) * fall(t, 0.12) * rise(t, 0.004)); // "bwomp"
    for (const s of sides) {
      paste([s], [low], 0, 1);
      hiss(s, 0, 0.016, 1.8, r, 'hp', () => 3000, 0.7, (t) => fall(t, 0.003));
      const f = new Filter();
      layer(s, 0, 1.1, 2, (t) => sat(f.run(r() * 2 - 1, 150 + 7000 * fall(t, 0.04) + 600 * fall(t, 0.25), 0.8).lp * 2, 1.5) * (0.7 * fall(t, 0.06) + 0.35 * fall(t, 0.22)));
    }
    paste(sides, box[2], 0.16, 0.12, 0.2, 0.6);
    paste(sides, box[5], 0.3, 0.07, -0.2, 0.7); // the empty shell lands
    return finish(sides, { drive: 2.2, end: 0.15 });
  } },
  /** Special bullets, together with the shot. Two bells. */
  lucky: { versions: 1, rate: MOST, make: (_, play) => { const out = [empty(0.8)]; tune(out, play, 'bell', [[81, 0, 0.3], [86, 0.07, 0.7]], 0.6); return finish(out, { end: 0.2 }); } },
  /** The coin fell on the wrong side: a damp thud and a sour note. */
  unlucky: { versions: 2, rate: HALF, make(r) {
    const out = empty(0.4), o = sine();
    hiss(out, 0, 0.3, 1, r, 'lp', (t) => 180 + 700 * fall(t, 0.04), 1, (t) => fall(t, 0.06));
    layer(out, 0.02, 0.36, 0.5, (t) => sat(o(196 * (1 - 0.35 * t / 0.36)) * 2, 1.5) * fall(t, 0.1));
    return finish([out]);
  } },
  /** Last Word: a church bell for the last bullet. */
  last: { versions: 1, rate: HALF, make(r) {
    const out = empty(2);
    ring(out, 0, 1, [[196, 0.5, 0.7], [392, 0.42, 1], [466, 0.3, 0.6], [587, 0.26, 0.5], [784, 0.24, 0.6], [1180, 0.12, 0.35], [1980, 0.06, 0.25]], r, 0.003);
    return finish([out], { drive: 1.3, end: 0.4 });
  } },
  /** Blank Cheque: a till opens. */
  paid: { versions: 2, rate: MOST, make(r) {
    const out = empty(0.4);
    hiss(out, 0, 0.05, 0.7, r, 'bp', () => 4200, 1.5, (t) => fall(t, 0.008));
    ring(out, 0.05, 0.8, [[2637, 0.07, 1], [3520, 0.08, 0.8], [5274, 0.03, 0.4]], r, 0.004);
    return finish([out]);
  } },
  /** Straight Answer: a whip, and its echo from far away. */
  crack: { versions: 2, make(r) {
    const out = empty(0.7), o = sine();
    hiss(out, 0, 0.05, 2, r, 'hp', () => 2600, 0.7, (t) => fall(t, 0.006));
    layer(out, 0, 0.12, 0.6, (t) => o(600 + 3800 * fall(t, 0.01)) * fall(t, 0.02));
    for (const [at, g] of [[0.12, 0.3], [0.21, 0.18], [0.34, 0.1]]) hiss(out, at, 0.3, g, r, 'bp', (t) => 700 + 1500 * fall(t, 0.05), 0.8, (t) => fall(t, 0.07) * rise(t, 0.01));
    return finish([out], { drive: 1.6, end: 0.1 });
  } },
  /** Slow, growing bullets. */
  bubble: { versions: 3, rate: HALF, make(r) { const out = empty(0.3), k = 0.9 + r() * 0.2; drop(out, 0, 0.16, 1, 170 * k, 420 * k); drop(out, 0.13, 0.1, 0.5, 420 * k, 900 * k); return finish([out]); } },

  /** Slap and coconut: it hurts, but it is funny. */
  hit: { versions: 5, make(r) {
    const out = empty(0.26), f = new Filter(), o = sine(), p = 1 + (r() - 0.5) * 0.12;
    layer(out, 0, 0.07, 1.6, (t) => sat(f.run(r() * 2 - 1, 700 + 3600 * fall(t, 0.01), 0.8).lp * 2.5, 1.5) * fall(t, 0.012));
    layer(out, 0, 0.2, 1, (t) => sat(o(p * (105 + 330 * fall(t, 0.014))) * 1.6, 1.6) * fall(t, 0.035) * rise(t, 0.0008));
    ring(out, 0.001, 0.5, [[430 * p, 0.03, 1], [1060 * p, 0.018, 0.7], [1790 * p, 0.012, 0.5]], r);
    return finish([out], { drive: 1.9 });
  } },
  /** Only for a really hard hit: somebody stepped on a rubber duck. */
  squeak: { versions: 2, rate: HALF, make(r) { const out = empty(0.28), k = 0.92 + r() * 0.16; drop(out, 0.02, 0.12, 1, 700 * k, 1350 * k); drop(out, 0.13, 0.13, 0.8, 1300 * k, 620 * k); return finish([out], { drive: 1.6 }); } },
  /** Only for the shooter: "you got them". */
  confirm: { versions: 1, make(r) {
    const out = empty(0.24);
    ring(out, 0, 1, [[hz(86), 0.035, 1], [hz(86) * 2.76, 0.014, 0.4], [hz(98), 0.02, 0.35]], r, 0.002);
    hiss(out, 0, 0.006, 0.5, r, 'bp', () => 5000, 0.8, (t) => fall(t, 0.0015));
    return finish([out]);
  } },
  /** A bubble of energy opens: "vwomm". */
  block: { versions: 2, rate: HALF, make(r) {
    const out = empty(0.55);
    [50, 57, 62, 66].forEach((m, i) => { const o = sine(r()), k = sine(r()), h = hz(m); layer(out, i * 0.012, 0.5, 0.4, (t) => o(h * (1 - 0.35 * fall(t, 0.035)), (2.6 * fall(t, 0.09) + 0.5) * k(h * 2)) * rise(t, 0.008) * fall(t, 0.13)); });
    hiss(out, 0, 0.3, 0.55, r, 'bp', (t) => 400 + 5200 * join(t, 0, 0.12), 1.6, (t) => hump(t, 0.2));
    return finish([out], { drive: 1.5, end: 0.06 });
  } },
  /** The bullet goes back: a frying pan. */
  reflect: { versions: 3, make(r) {
    const out = empty(0.9), o = sine();
    ring(out, 0, 0.5, [[587, 0.1, 0.8], [1423, 0.24, 1], [2210, 0.2, 0.7], [3140, 0.15, 0.55], [4405, 0.09, 0.4], [6120, 0.05, 0.3]], r, 0.008);
    hiss(out, 0, 0.02, 1, r, 'bp', () => 4200, 0.8, (t) => fall(t, 0.004));
    layer(out, 0, 0.14, 0.8, (t) => sat(o(95 + 300 * fall(t, 0.012)) * 1.5, 1.5) * fall(t, 0.035));
    return finish([out], { drive: 1.7, end: 0.1 });
  } },
  impact: { versions: 4, make(r) {
    const out = empty(0.13), f = new Filter(), o = sine();
    layer(out, 0, 0.12, 1, (t) => sat(f.run(r() * 2 - 1, 400 + 3200 * fall(t, 0.01), 0.9).lp * 2, 1.4) * fall(t, 0.018));
    layer(out, 0, 0.1, 0.6, (t) => o(110 + 200 * fall(t, 0.01)) * fall(t, 0.022));
    ring(out, 0.004, 0.12, [[900 + r() * 700, 0.012, 1]]);
    return finish([out], { drive: 1.5 });
  } },
  /** Rubber on rubber. */
  bounce: { versions: 2, rate: HALF, make(r) {
    const out = empty(0.22), o = sine(), k = sine(), f = hz(74);
    layer(out, 0, 0.2, 1, (t) => o(f * (1 + 0.5 * fall(t, 0.012) + 0.05 * Math.sin(t * 190) * fall(t, 0.06)), 0.7 * fall(t, 0.03) * k(f * 2)) * fall(t, 0.05));
    hiss(out, 0, 0.01, 0.4, r, 'bp', () => 2400, 1, (t) => fall(t, 0.002));
    return finish([out]);
  } },
  boom: { versions: 3, make: blast(0.35) },
  boomBig: { versions: 2, make: blast(1) },
  /** Smack, and a hole in the ground. */
  ko: { versions: 2, make(r) {
    const sides = stereo(1.4), low = empty(1.4), o = sine();
    layer(low, 0, 1.4, 0.85, (t) => sat(o(42 + 120 * fall(t, 0.09) + 1000 * fall(t, 0.005)) * 1.6, 2) * fall(t, 0.28) * rise(t, 0.0008));
    ring(low, 0, 0.8, [[392, 0.04, 1], [980, 0.024, 0.8], [1690, 0.016, 0.6]], r);
    for (const s of sides) {
      paste([s], [low], 0, 1);
      hiss(s, 0, 0.02, 2, r, 'hp', () => 2600, 0.7, (t) => fall(t, 0.004));
      const f = new Filter();
      layer(s, 0, 0.9, 2, (t) => sat(f.run(r() * 2 - 1, 160 + 6500 * fall(t, 0.03) + 900 * fall(t, 0.16), 0.8).lp * 2.4, 1.6) * (0.8 * fall(t, 0.04) + 0.3 * fall(t, 0.2)));
    }
    return finish(sides, { drive: 2, end: 0.2 });
  } },
  /** Only for the knock-out that decides a round: a slide whistle all the way down, and the landing. */
  slide: { versions: 2, rate: HALF, make(r) {
    const out = empty(1.4), w = sine(), v = sine(), w2 = sine(), n = new Filter(), high = 1500 + r() * 300;
    layer(out, 0, 0.85, 0.5, (t) => {
      const k = t / 0.85, f = high * 0.19 ** (k ** 1.15) * (1 + 0.035 * k * v(9));
      return (w(f) + 0.12 * w2(f * 2) + n.run(r() * 2 - 1, f, 8).bp * 0.4) * hump(k ** 0.5, 1) * (1 - 0.3 * k);
    });
    thump(out, 0.87, 0.3, 0.8, 62, 90, 0.02, 0.06);
    return finish([out], { drive: 1.2, end: 0.1 });
  } },
  /** What the loser wore falls to the ground. More cards, more mess. */
  bitsFew: { versions: 2, rate: MOST, make: clatter(4) },
  bitsMany: { versions: 2, rate: MOST, make: clatter(10) },
  bitsAll: { versions: 1, rate: MOST, make: clatter(24) },

  jump: { versions: 3, rate: HALF, make(r) {
    const out = empty(0.26), o = sine(), k = sine(), p = 1 + (r() - 0.5) * 0.08;
    layer(out, 0, 0.2, 0.7, (t) => { const f = p * (170 + 330 * join(t, 0, 0.09) - 60 * join(t, 0.09, 0.2)); return o(f, 0.9 * fall(t, 0.05) * k(f * 2)) * rise(t, 0.004) * fall(t, 0.07); });
    hiss(out, 0, 0.18, 0.6, r, 'bp', (t) => 500 + 1800 * join(t, 0, 0.1), 1.2, (t) => hump(t, 0.14) ** 1.5);
    hiss(out, 0, 0.02, 0.5, r, 'bp', () => 900, 1, (t) => fall(t, 0.005));
    return finish([out], { drive: 1.4 });
  } },
  /** In the air there is nothing to push against, so it flaps. */
  jumpAir: { versions: 3, rate: HALF, make(r) {
    const out = empty(0.3), o = sine(), k = sine(), p = 1 + (r() - 0.5) * 0.06;
    layer(out, 0, 0.24, 0.6, (t) => o(p * (300 + 520 * join(t, 0, 0.13)), 1.2 * fall(t, 0.06) * k(600)) * rise(t, 0.004) * fall(t, 0.08));
    for (const at of [0, 0.055, 0.105]) hiss(out, at, 0.06, 0.8, r, 'bp', () => 1300 + at * 9000, 1.3, (t) => hump(t, 0.05) ** 2);
    return finish([out], { drive: 1.4 });
  } },
  /** The last jump of a Spring Chicken. */
  cluck: { versions: 2, rate: HALF, make(r) {
    const out = empty(0.3), k = 0.93 + r() * 0.14;
    for (const [at, sec, from, to] of [[0, 0.05, 800, 1300], [0.08, 0.05, 850, 1250], [0.16, 0.12, 1500, 650]]) {
      const z = saw(), f = new Filter();
      layer(out, at, sec, 1, (t) => f.run(z(0.5 * k * from * (to / from) ** (t / sec)), 1500, 3).bp * hump(t, sec) ** 0.6);
    }
    return finish([out], { drive: 1.5 });
  } },
  land: { versions: 3, rate: HALF, make(r) {
    const out = empty(0.2), o = sine();
    layer(out, 0, 0.2, 1, (t) => sat(o(58 + 120 * fall(t, 0.018)) * 1.3, 1.3) * fall(t, 0.045));
    hiss(out, 0, 0.1, 0.5, r, 'lp', (t) => 300 + 1500 * fall(t, 0.015), 0.8, (t) => fall(t, 0.025));
    return finish([out], { drive: 1.4 });
  } },
  /** Boing. A real one. */
  pad: { versions: 2, rate: HALF, make(r) {
    const out = empty(0.8), o = sine(), m = sine(), w = sine();
    layer(out, 0, 0.8, 1, (t) => { const k = (95 + 330 * join(t, 0, 0.3)) * (1 + 0.16 * fall(t, 0.22) * w(17 + 12 * t)); return sat(o(k, (3.2 * fall(t, 0.16) + 0.4) * m(k * 1.41)) * 1.3, 1.3) * rise(t, 0.002) * fall(t, 0.2); });
    hiss(out, 0, 0.3, 0.45, r, 'bp', (t) => 600 + 3000 * join(t, 0, 0.2), 1.5, (t) => fall(t, 0.09));
    return finish([out], { drive: 1.5, end: 0.08 });
  } },
  glass: { versions: 2, make(r) {
    const sides = stereo(1.2);
    for (const s of sides) {
      hiss(s, 0, 0.3, 0.9, r, 'hp', () => 3500, 0.8, (t) => fall(t, 0.006) + 0.35 * fall(t, 0.07));
      for (let i = 0; i < 26; i++) { const at = 0.004 + r() ** 2.2 * 0.7, k = 2100 + r() * 6200; ring(s, at, 0.28 * (1 - at) * (0.4 + r() * 0.6), [[k, 0.02 + r() * 0.06, 1], [k * 1.53, 0.015 + r() * 0.03, 0.5], [k * 2.31, 0.01, 0.3]]); }
    }
    return finish(sides, { drive: 1.6, end: 0.15, cut: 300 });
  } },
  glassTick: { versions: 3, make(r) {
    const out = empty(0.2);
    ring(out, 0, 1, [[2700, 0.03, 1], [4350, 0.02, 0.6], [6900, 0.01, 0.4]], r, 0.06);
    hiss(out, 0, 0.02, 0.6, r, 'hp', () => 4000, 0.8, (t) => fall(t, 0.003));
    return finish([out]);
  } },
  /** The energy field throws somebody up: it fries, and then it spits. */
  field: { versions: 2, rate: MOST, make(r) {
    const out = empty(0.9), o = sine(), m = sine(), z = saw(), f = new Filter();
    layer(out, 0, 0.35, 0.6, (t) => f.run(z(55 + 20 * Math.sin(t * 240)), 900 + 2600 * fall(t, 0.1), 1.5).bp * (r() < 0.6 ? 1 : 0.2) * fall(t, 0.12));
    hiss(out, 0, 0.6, 1, r, 'bp', (t) => 700 + 3600 * join(t, 0, 0.12), 0.9, (t) => rise(t, 0.02) * fall(t, 0.13));
    layer(out, 0.05, 0.8, 0.9, (t) => { const k = 90 + 420 * join(t, 0, 0.35); return sat(o(k, 2.4 * fall(t, 0.15) * m(k * 1.41)) * 1.3, 1.3) * rise(t, 0.01) * fall(t, 0.17); });
    return finish([out], { drive: 1.5, end: 0.1 });
  } },
  /** The same with a block: short and clean. */
  fieldSaved: { versions: 1, rate: HALF, make() {
    const out = empty(0.6), o = sine(), o2 = sine();
    layer(out, 0, 0.6, 1, (t) => { const k = 146.8 + 293.7 * join(t, 0, 0.18); return (o(k) + 0.5 * o2(k * 1.5)) * rise(t, 0.01) * fall(t, 0.14); });
    return finish([out], { drive: 1.2, end: 0.1 });
  } },
  /** A gate is about to move. */
  alarm: { versions: 1, rate: HALF, make(r) { const out = empty(0.16); ring(out, 0, 1, [[988, 0.03, 1], [1976, 0.015, 0.4], [2700, 0.008, 0.3]], r, 0.001); return finish([out]); } },

  /** The magazine comes out, and a new one goes in. */
  magOut: { versions: 2, rate: MOST, make(r) {
    const out = empty(0.22), box = bits(r);
    hiss(out, 0, 0.05, 0.8, r, 'bp', () => 2600, 1.5, (t) => fall(t, 0.006));
    hiss(out, 0.03, 0.12, 0.5, r, 'bp', (t) => 1400 + 9000 * t, 1.5, (t) => hump(t, 0.1));
    paste([out], box[1], 0.01, 0.4, 0, 0.8);
    return finish([out]);
  } },
  magIn: { versions: 2, rate: MOST, make(r) {
    const out = empty(0.3), box = bits(r);
    for (const [at, k] of [[0, 0.75], [0.075, 1.1]]) { hiss(out, at, 0.05, 1, r, 'bp', () => 1900 * k, 1.2, (t) => fall(t, 0.007)); paste([out], box[2], at, 0.35, 0, k); }
    thump(out, 0.075, 0.15, 0.6, 90, 160, 0.01, 0.03);
    return finish([out], { drive: 1.4 });
  } },

  /** Cards turn over: paper, not a computer. */
  flip: { versions: 3, rate: MOST, make(r) {
    const out = empty(0.3);
    [0, 0.05, 0.1].forEach((at, i) => {
      const f = new Filter(), g = new Filter();
      layer(out, at + r() * 0.012, 0.09, 1 - 0.3 * (i % 2), (t) => f.run(r() * 2 - 1, 1500 + 3500 * join(t, 0, 0.04), 1).bp * hump(t, 0.045) ** 2 + 0.9 * g.run(r() * 2 - 1, 2300, 1.4).bp * fall(Math.abs(t - 0.045), 0.0025));
    });
    return finish([out], { drive: 1.4 });
  } },
  /** The chosen card is slapped on the table. */
  slap: { versions: 2, rate: MOST, make(r) {
    const out = empty(0.26);
    hiss(out, 0, 0.06, 1, r, 'bp', () => 1900, 0.8, (t) => fall(t, 0.008));
    thump(out, 0, 0.25, 0.9, 88, 190, 0.014, 0.05);
    ring(out, 0, 0.35, [[520, 0.022, 1], [1240, 0.012, 0.5]], r);
    return finish([out], { drive: 1.6 });
  } },
  /** The countdown: a wooden block. */
  tick: { versions: 1, rate: HALF, make(r) { const out = empty(0.25); ring(out, 0, 1, [[hz(74), 0.03, 1], [hz(74) * 3.9, 0.012, 0.4]], r); thump(out, 0, 0.2, 0.7, 60, 130, 0.015, 0.05); return finish([out], { drive: 1.4 }); } },
  go: { versions: 1, rate: MOST, make(r, play, drum) {
    const out = [empty(1)];
    for (const [m, g] of [[62, 0.4], [69, 0.4], [74, 0.6], [86, 0.3]]) paste(out, play('marimba', m > 87 ? m - 12 : m), 0, g);
    paste(out, play('bell', 86), 0, 0.2);
    paste(out, drum('kick'), 0, 0.7);
    paste(out, drum('snare'), 0, 0.3);
    return finish(out, { drive: 1.4, end: 0.2 });
  } },
  /** Match point. */
  heart: { versions: 1, rate: HALF, make() { const out = empty(0.6); thump(out, 0, 0.3, 1, 42, 45, 0.04, 0.07); thump(out, 0.17, 0.3, 0.7, 40, 40, 0.04, 0.07); return finish([out], { drive: 1.6, end: 0.1 }); } },
  /** The energy field starts to rise: a horn far away. */
  siren: { versions: 1, rate: HALF, make(_, play) {
    const out = [empty(2.6)];
    for (const [at, len] of [[0, 0.7], [0.9, 1.2]]) for (const [m, g] of [[45, 0.8], [51, 0.6], [57, 0.3]]) paste(out, cut(play('horn', m), len, 0.2), at, g);
    return finish(out, { drive: 1.3, end: 0.3 });
  } },
  /** Runs all the time while machines are near. The end fits the start. */
  machines: { versions: 1, rate: HALF, make(r) {
    const out = empty(2), f = new Filter(), n = out.length, noise = Array.from({ length: n }, () => r() * 2 - 1);
    for (let i = -n; i < n; i++) { const y = f.run(noise[(i + n) % n], 170, 0.7).lp; if (i >= 0) { const t = i / n; out[i] = 0.9 * y + 0.3 * Math.sin(Math.PI * 2 * 104 * t) + 0.12 * Math.sin(Math.PI * 2 * 208 * t); } }
    return [out];
  } },

  // What the special cards do.
  /** Perfect Timing: a clear bell on top of the frying pan. */
  parry: { versions: 1, rate: MOST, make: (_, play) => { const out = [empty(1.1)]; tune(out, play, 'bell', [[93, 0, 1], [86, 0.03, 1], [81, 0.06, 1]], 0.5); return finish(out, { end: 0.3 }); } },
  /** Free Lunch: three bites. */
  snack: { versions: 2, rate: MOST, make(r) {
    const out = empty(0.5);
    [0, 0.13, 0.27].forEach((at, i) => { for (let k = 0; k < 5; k++) hiss(out, at + k * 0.011 + r() * 0.006, 0.05, 0.6 + r() * 0.5, r, 'bp', () => 900 + r() * 900 - i * 150, 1.4, (t) => fall(t, 0.007)); });
    return finish([out], { drive: 1.7 });
  } },
  /** Switcheroo: up on one side, down on the other. */
  swap: { versions: 1, rate: HALF, make() { const out = empty(0.42); drop(out, 0, 0.2, 1, 420, 1700); drop(out, 0.18, 0.2, 1, 1700, 420); return finish([out], { drive: 1.3 }); } },
  /** Pep Talk: a cheer on the kazoo. */
  pep: { versions: 1, rate: HALF, make: (_, play) => { const out = [empty(0.8)]; tune(out, play, 'kazoo', [[69, 0, 0.1], [74, 0.1, 0.1], [77, 0.2, 0.1], [81, 0.3, 0.4]], 0.5); tune(out, play, 'marimba', [[69, 0, 0.3], [74, 0.1, 0.3], [77, 0.2, 0.3], [81, 0.3, 0.45]], 0.5); return finish(out, { end: 0.1 }); } },
  /** Guardian Angle: heaven opens for a moment. */
  angle: { versions: 1, rate: MOST, make(_, play) {
    const out = [empty(1.6)];
    for (const m of [65, 69, 72, 77]) paste(out, cut(play('choir', m), 1.3, 0.7), 0, 0.3);
    for (const [i, m] of [77, 81, 84, 89].entries()) paste(out, play('bell', m), i * 0.03, 0.25);
    return finish(out, { end: 0.3 });
  } },
  /** Cold Feet: ice forms. */
  chill: { versions: 2, make(r) {
    const out = empty(0.4);
    for (let i = 0; i < 7; i++) ring(out, i * 0.028 + r() * 0.015, 0.4 + r() * 0.4, [[2600 + r() * 2600, 0.03, 1], [6000 + r() * 2000, 0.012, 0.4]]);
    return finish([out], { cut: 500 });
  } },
  /** Highlighter: two strokes with a felt pen. */
  mark: { versions: 1, rate: MOST, make(r) { const out = empty(0.25); hiss(out, 0, 0.06, 1, r, 'bp', (t) => 2200 + 20000 * t, 3, (t) => hump(t, 0.05)); hiss(out, 0.07, 0.09, 1, r, 'bp', (t) => 3600 - 14000 * t, 3, (t) => hump(t, 0.08)); ring(out, 0.15, 0.5, [[1760, 0.02, 1]]); return finish([out]); } },
  /** One and Done is loaded again: a heavy lock closes. */
  one: { versions: 1, rate: MOST, make(r, play) {
    const out = empty(0.7), box = bits(r);
    hiss(out, 0, 0.06, 1, r, 'bp', () => 1500, 1, (t) => fall(t, 0.01));
    thump(out, 0, 0.3, 0.9, 70, 150, 0.012, 0.06);
    paste([out], box[2], 0, 0.6, 0, 0.55);
    tune([out], play, 'marimba', [[74, 0.09, 0.3], [81, 0.17, 0.5]], 0.6);
    return finish([out], { drive: 1.5, end: 0.1 });
  } },
  /** Bubble Wrap. */
  wrap: { versions: 3, rate: HALF, make(r) { const out = empty(0.3); for (let i = 0; i < 6; i++) { const k = 500 + r() * 700; drop(out, i * 0.035 + r() * 0.02, 0.025, 1, k, k * 2); } return finish([out], { drive: 1.4 }); } },
  /** Heavy Landing. */
  stomp: { versions: 2, rate: MOST, make(r) {
    const out = empty(1), box = bits(r);
    thump(out, 0, 0.9, 1, 38, 120, 0.05, 0.2);
    hiss(out, 0, 0.6, 1.2, r, 'lp', (t) => 150 + 1800 * fall(t, 0.05), 0.8, (t) => fall(t, 0.09));
    for (let i = 0; i < 4; i++) paste([out], box[i], 0.1 + r() * 0.25, 0.2, 0, 0.6 + r() * 0.4);
    return finish([out], { drive: 1.9, end: 0.15 });
  } },
  /** Sore Loser: a ghost gets up, and its heart beats faster and faster. */
  sore: { versions: 1, rate: HALF, make(r, play) {
    const out = empty(3.9), v = sine();
    const ghosts = [1, 1.19, 1.5].map(() => sine(r()));
    layer(out, 0, 1, 0.5, (t) => { const f = (180 + 420 * join(t, 0, 0.6)) * (1 + 0.03 * v(7)); return (ghosts[0](f) + 0.6 * ghosts[1](f * 1.19) + 0.4 * ghosts[2](f * 1.5)) * hump(t, 1); });
    hiss(out, 0, 0.8, 0.8, r, 'bp', (t) => 400 + 4000 * join(t, 0, 0.6), 2, (t) => hump(t, 0.8) ** 2);
    paste([out], cut(play('choir', 62), 1, 0.6), 0.1, 0.25);
    for (let i = 0; i < 10; i++) thump(out, 0.6 + i * (0.5 - i * 0.02), 0.2, 0.9, 45, 40, 0.03, 0.05);
    return finish([out], { drive: 1.3, end: 0.3 });
  } },
  /** Unpaid Intern: a typewriter. */
  moon: { versions: 3, rate: MOST, make(r) { const out = empty(0.09); hiss(out, 0, 0.04, 1, r, 'bp', () => 2900 + r() * 200, 1.5, (t) => fall(t, 0.005)); ring(out, 0.002, 0.5, [[1250 + r() * 200, 0.012, 1]]); return finish([out]); } },
  /** Victory Lap. */
  lap: { versions: 1, rate: HALF, make: (_, play) => { const out = [empty(0.9)]; tune(out, play, 'marimba', [[74, 0, 0.3], [77, 0.07, 0.3], [81, 0.14, 0.3], [86, 0.21, 0.65]], 0.6); tune(out, play, 'whistle', [[86, 0.21, 0.25]], 0.25); return finish(out, { end: 0.1 }); } },
  /** Boomerang Tax: caught. */
  back: { versions: 1, rate: HALF, make(r) { const out = empty(0.36); for (let i = 0; i < 3; i++) hiss(out, i * 0.08, 0.08, 0.5 + i * 0.25, r, 'bp', () => 700 + i * 350, 2, (t) => hump(t, 0.07) ** 2); ring(out, 0.24, 0.8, [[620, 0.02, 1], [1500, 0.01, 0.5]]); return finish([out]); } },

  /** Loyalty Card: a stamp. */
  loyal: { versions: 2, rate: HALF, make(r) { const out = empty(0.16); thump(out, 0, 0.12, 0.8, 120, 160, 0.01, 0.02); ring(out, 0.05, 0.4, [[1320 + r() * 60, 0.02, 1], [2640, 0.01, 0.4]]); return finish([out], { drive: 1.4 }); } },
  /** Spicy Rounds: a drop on a hot plate. */
  spicy: { versions: 2, rate: HALF, make(r) { const out = empty(0.4); hiss(out, 0, 0.4, 1, r, 'bp', (t) => 4200 - 2600 * t, 1, (t) => rise(t, 0.01) * fall(t, 0.09) * (0.6 + 0.4 * r())); drop(out, 0, 0.07, 0.4, 500, 1100); return finish([out], { drive: 1.4 }); } },
  /** Power Nap: one snore, and the whistle at its end. */
  nap: { versions: 1, rate: HALF, make(r) {
    const out = empty(1.7), z = saw(), f = new Filter(), w = sine(), v = sine();
    layer(out, 0, 0.75, 1, (t) => f.run(z(62 + 14 * hump(t, 0.75)) * (0.5 + 0.5 * Math.sin(t * 170)) + (r() - 0.5) * 0.5, 320 + 260 * hump(t, 0.75), 3).bp * hump(t, 0.75));
    layer(out, 0.85, 0.75, 0.3, (t) => w(1250 - 520 * join(t, 0, 0.75) + 25 * v(6)) * hump(t, 0.75));
    return finish([out], { drive: 1.4, end: 0.1 });
  } },
  /** The Cat wants to play: "mrrau", from a throat as big as a barrel. */
  meow: { versions: 2, rate: HALF, make(r) {
    const long = 0.75 + r() * 0.2, out = empty(long + 0.1), z = saw(), z2 = saw(), v = sine(), f1 = new Filter(), f2 = new Filter(), k = 0.94 + r() * 0.12;
    layer(out, 0, long, 1, (t) => {
      const u = t / long, trill = u < 0.22 ? 0.55 + 0.45 * Math.sin(t * 190) : 1, f = k * (215 + 175 * join(u, 0.05, 0.38) - 150 * join(u, 0.5, 1)) * (1 + 0.018 * v(6.5) * u);
      const x = z(f) + 0.5 * z2(f * 1.006), mouth = join(u, 0.15, 0.45) * (1 - join(u, 0.6, 0.98)); // it opens and closes: m-ee-ow
      return (f1.run(x, 380 + 650 * mouth, 5).bp + 0.6 * f2.run(x, 1150 + 1100 * mouth - 300 * u, 7).bp) * trill * hump(u, 1) ** 0.5;
    });
    return finish([out], { drive: 1.6, end: 0.08 });
  } },
  /** Her paw has caught somebody, and that makes her happy: two breaths of a purr. */
  purr: { versions: 1, rate: HALF, make(r) {
    const out = empty(2.6), f = new Filter(), g = new Filter(), o = sine();
    for (const [at, sec, beat, deep] of [[0, 1.15, 24, 1], [1.25, 1.2, 21, 0.75]]) layer(out, at, sec, deep, (t) => {
      const p = fall((t * beat) % 1, 0.3), x = r() * 2 - 1;
      return (f.run(x, 210, 2).bp * 2.2 + g.run(x, 620, 1.5).bp * 0.5 + 0.35 * o(54)) * p * hump(t, sec) ** 0.6;
    });
    return finish([out], { drive: 1.7, end: 0.1 });
  } },
  /** Do Not Disturb: a door slams. */
  shove: { versions: 2, rate: HALF, make(r) {
    const out = empty(0.6), box = bits(r);
    thump(out, 0.02, 0.5, 1, 55, 170, 0.02, 0.09);
    hiss(out, 0, 0.3, 1, r, 'lp', (t) => 300 + 3600 * fall(t, 0.03), 0.8, (t) => fall(t, 0.05));
    paste([out], box[3], 0.12, 0.3, 0, 0.7);
    return finish([out], { drive: 1.9, end: 0.05 });
  } },
  /** Keep the Change: a handful of coins. */
  change: { versions: 2, rate: MOST, make(r) { const out = empty(0.5); for (let i = 0; i < 7; i++) { const k = 2100 + r() * 1900; ring(out, i * 0.03 + r() * 0.03, 0.5 + r() * 0.5, [[k, 0.04, 1], [k * 1.62, 0.03, 0.6], [k * 2.4, 0.015, 0.3]]); } return finish([out], { end: 0.05 }); } },
  /** Excuse Me: a bicycle bell, too late. */
  ram: { versions: 1, rate: MOST, make(r) {
    const out = empty(0.75);
    for (const at of [0, 0.045, 0.09, 0.22, 0.265, 0.31]) ring(out, at, 0.5, [[2350, 0.09, 1], [3140, 0.07, 0.6], [5600, 0.03, 0.3]], r, 0.004);
    thump(out, 0, 0.3, 0.9, 62, 220, 0.015, 0.06);
    return finish([out], { drive: 1.6, end: 0.1 });
  } },
  /** Vacuum Cleaner: it starts, runs, and swallows. The burst has its own sound. */
  vacuum: { versions: 1, rate: HALF, make(r) {
    const out = empty(1.6), z = saw(), f = new Filter(), o = sine(), up = (t: number): number => 110 + 230 * join(t, 0, 0.5) + 60 * join(t, 0.9, 1.5);
    layer(out, 0, 1.55, 0.7, (t) => f.run(z(up(t)) + 0.4 * o(up(t) * 2.01), 500 + 1600 * join(t, 0, 0.6), 2).bp * rise(t, 0.1));
    hiss(out, 0, 1.55, 1, r, 'bp', (t) => 500 + 2600 * join(t, 0, 1.4), 1.1, (t) => rise(t, 0.15) * (0.6 + 0.4 * join(t, 0.8, 1.5)));
    for (const at of [0.7, 1.0, 1.25]) drop(out, at, 0.09, 0.6, 300, 1100);
    return finish([out], { drive: 1.4, end: 0.05 });
  } },
  /** Special Delivery hangs above somebody: a rope creaks, and a slide whistle asks "up there?". It ends where the next one begins. */
  pianoHangs: { versions: 1, rate: HALF, make() {
    const out = empty(0.65), w = sine(), v = sine(), z = saw(), f = new Filter(), g = new Filter();
    for (const [at, sec, low] of [[0, 0.2, 34], [0.33, 0.24, 42]]) layer(out, at, sec, 0.9, (t) => { const x = z(low + 90 * t); return (f.run(x, 760 + 1500 * t, 9).bp + 0.6 * g.run(x, 1900 + 1200 * t, 9).bp) * hump(t, sec); });
    layer(out, 0.07, 0.58, 0.42, (t) => w((950 + 1150 * join(t, 0, 0.56)) * (1 + 0.02 * v(8))) * rise(t, 0.05) * (0.5 + 0.8 * t) * (1 - join(t, 0.54, 0.58)));
    return finish([out], { end: 0.03 });
  } },
  /** It falls: the slide whistle goes down. */
  pianoFalls: { versions: 1, rate: HALF, make() { const out = empty(0.16), w = sine(), v = sine(); layer(out, 0, 0.16, 1, (t) => w((2100 - 9000 * t) * (1 + 0.02 * v(8))) * rise(t, 0.01) * (0.7 + 1.7 * t) * (1 - join(t, 0.13, 0.16))); return finish([out], { end: 0.04 }); } },
  /** And its arrival: wood, and every key at once. */
  piano: { versions: 2, rate: HALF, make(r) {
    const out = empty(1.8), box = bits(r);
    thump(out, 0, 0.6, 1, 48, 150, 0.03, 0.12);
    hiss(out, 0, 0.4, 0.9, r, 'lp', (t) => 300 + 4000 * fall(t, 0.04), 0.8, (t) => fall(t, 0.06));
    for (const m of [29, 36, 41, 42, 47, 51, 54, 58, 61, 66, 67, 73, 78]) { const f = hz(m) * (1 + (r() - 0.5) * 0.02), l = 0.75 - m * 0.006; ring(out, r() * 0.03, 0.3, [[f, l, 1], [f * 2.003, l * 0.7, 0.5], [f * 3.01, l * 0.4, 0.25]]); }
    for (let i = 0; i < 5; i++) paste([out], box[i], 0.12 + r() * 0.5, 0.2, 0, 0.6 + r() * 0.5);
    for (const [at, m] of [[0.75, 78], [1.05, 73]]) ring(out, at, 0.25, [[hz(m), 0.16, 1], [hz(m) * 2, 0.08, 0.4]]); // two late keys
    return finish([out], { drive: 1.8, end: 0.3 });
  } },
  /** Clearance Sale: the bell of a shop, and paper everywhere. */
  sale: { versions: 1, rate: MOST, make(r, play) {
    const out = [empty(0.8)];
    tune(out, play, 'bell', [[86, 0, 0.3], [81, 0.1, 0.6]], 0.5);
    for (let i = 0; i < 9; i++) hiss(out[0], 0.02 + i * 0.035, 0.06, 0.5, r, 'bp', () => 1800 + r() * 2600, 1.2, (t) => hump(t, 0.05) ** 2);
    thump(out[0], 0, 0.3, 0.7, 70, 160, 0.02, 0.06);
    return finish(out, { drive: 1.4, end: 0.1 });
  } },

  // Over the music.
  /** An epic card is on the table. */
  epic: { versions: 1, rate: HALF, make(_, play) {
    const out = [empty(1.8)];
    for (const [i, m] of [62, 65, 69, 74].entries()) { paste(out, cut(play('choir', m), 1.4, 0.8), i * 0.05, 0.3); paste(out, play('marimba', m + 12), i * 0.05, 0.3); }
    return finish(out, { end: 0.3 });
  } },
  /** 0.75 s of silence being sucked in, then the sky opens. The hit is at 0.75 s, when the card turns. */
  legendary: { versions: 1, rate: MOST, make(r, play, drum) {
    const sides = stereo(4), at = 0.75, low = empty(4);
    paste(sides, drum('riser').map((d) => d.subarray(d.length - Math.round(0.72 * SR))), 0, 0.42);
    for (let i = 0; i < 11; i++) paste(sides, drum('tom'), (0.72 * (1 - 0.8 ** i)) / (1 - 0.8 ** 11), 0.03 + 0.022 * i, 0, 1 + i * 0.03);
    thump(low, at, 2, 0.8, 40, 95, 0.11, 0.45);
    paste(sides, [low], 0, 0.75);
    // Three chords, each one step up. Every hero in every game got something this way.
    const chords: [number[], number, number][] = [[[37, 49, 56, 61, 65], at, 0.23], [[39, 51, 58, 63, 67], at + 0.25, 0.23], [[41, 53, 60, 65, 69, 72, 77], at + 0.5, 1.5]];
    chords.forEach(([notes, t, len], k) => {
      paste(sides, drum('crash'), t, k === 2 ? 0.34 : 0.14);
      paste(sides, drum('tom'), t, 0.6, 0, 0.9 + k * 0.1);
      paste(sides, drum('kick'), t, 0.5);
      notes.forEach((m, i) => { paste(sides, cut(play('brass', m), len), t, 0.26, i % 2 ? 0.5 : -0.5); if (m > 50) paste(sides, cut(play('choir', m), k === 2 ? 2.5 : len), t, 0.2, i % 2 ? -0.5 : 0.5); });
    });
    for (let i = 0; i < 16; i++) paste(sides, play('bell', 65 + [0, 4, 7, 9][i % 4] + 12 * (i >> 2)), at + 0.5 + i * 0.045, 0.13 - i * 0.004, Math.sin(i));
    for (let i = 0; i < 14; i++) paste(sides, play('bell', 81 + [0, 3, 8, 12, 15][Math.floor(r() * 5)]), at + 1.3 + r() * 1.3, 0.045 * r(), r() * 2 - 1);
    return finish(sides, { drive: 1.7, end: 0.8 });
  } },
  /** Won a round: the teasing tune, only this time it is yours. */
  roundWon: { versions: 1, rate: HALF, make(_, play, drum) {
    const out = [empty(1.7)];
    TEASE.forEach(([m, t, len], i) => { for (const [d, g] of [[0, 0.5], [-12, 0.3]]) paste(out, cut(play('brass', m + d), len), t, g); paste(out, play('marimba', m + 12 > 87 ? m : m + 12), t, 0.3); paste(out, drum(i % 2 ? 'snare' : 'kick'), t, 0.25); });
    return finish(out, { drive: 1.3, end: 0.2 });
  } },
  /** Lost a round: "wah, wahh". */
  roundLost: { versions: 1, rate: HALF, make(_, play) { const out = [empty(1.4)]; tune(out, play, 'horn', [[60, 0, 0.3], [57, 0.34, 0.95]], 0.7); tune(out, play, 'horn', [[60, 0, 0.3], [57, 0.34, 0.95]], 0.4, 0, -12); return finish(out, { drive: 1.2, end: 0.15 }); } },
  won: { versions: 1, rate: MOST, make(_, play, drum) {
    const sides = stereo(3);
    TEASE.forEach(([m, t, len], i) => {
      const long = i === TEASE.length - 1 ? 1.4 : len;
      for (const [d, g] of [[0, 0.5], [-12, 0.35], [-5, 0.22]]) paste(sides, cut(play('brass', m + d), long), t, g, d ? 0.35 : -0.25);
      paste(sides, cut(play('choir', m), long + 0.2), t, 0.2);
      paste(sides, drum(i % 2 ? 'snare' : 'kick'), t, 0.35);
    });
    for (const m of [41, 53, 60, 65, 69]) { paste(sides, cut(play('brass', m), 1.4), 0.9, 0.3, m % 2 ? 0.4 : -0.4); paste(sides, cut(play('choir', m + 12), 2), 0.9, 0.2, m % 2 ? -0.4 : 0.4); }
    paste(sides, drum('crash'), 0.9, 0.45);
    paste(sides, drum('tom'), 0.9, 0.6);
    for (let i = 0; i < 10; i++) paste(sides, play('bell', 77 + [0, 4, 7][i % 3] + 12 * Math.floor(i / 6)), 0.95 + i * 0.05, 0.1, Math.sin(i * 2));
    return finish(sides, { drive: 1.6, end: 0.4 });
  } },
  /** The horn of shame, and then somebody whistles. */
  lost: { versions: 1, rate: HALF, make(_, play) {
    const out = [empty(3.6)], sad = [[62, 0, 0.3], [61, 0.34, 0.3], [60, 0.68, 0.3], [59, 1.02, 1.05]];
    tune(out, play, 'horn', sad, 0.75);
    tune(out, play, 'horn', sad, 0.4, 0, -12);
    tune(out, play, 'whistle', [[84, 2.1, 0.13], [84, 2.27, 0.13], [81, 2.44, 0.22], [86, 2.7, 0.1], [84, 2.82, 0.28], [81, 3.15, 0.36]], 0.13);
    return finish(out, { drive: 1.3, end: 0.05 });
  } },
} satisfies Record<string, Recipe>;
export type SoundName = keyof typeof SOUNDS;
