// Shots, also those that cards change, hits, blocks and knock-outs.
import { empty, fall, Filter, hiss, hump, hz, join, layer, paste, ring, rise, sat, saw, sine, SR, tumble } from '../dsp.ts';
import { bits, BRIGHT, DARK } from '../instruments.ts';
import { drop, thump } from './kit.ts';
import type { Recipe } from './kit.ts';

/** What the loser wore falls to the ground. More cards, more mess. */
const clatter = (count: number): Omit<Recipe, 'versions'> => ({ rate: BRIGHT, sec: 1.7, wide: true, drive: 1.4, end: 0.1, make(sides, r) {
  const box = bits(r);
  for (let i = 0; i < count; i++) tumble(sides, box[i % box.length], r, 0.02 + r() * 0.65, 0.3 + r() * 0.5, r() * 2 - 1, 0.75 + r() * 0.7);
} });
const blast = (size: number, sec = 0.9 + size * 0.7): Omit<Recipe, 'versions'> => ({ sec, wide: true, drive: 1.8, end: 0.2, make(sides, r) {
  const low = empty(sec), o = sine(), o2 = sine(), box = bits(r);
  layer(low, 0, sec, 0.8, (t) => sat(o(43 + (95 - size * 12) * fall(t, 0.05 + size * 0.03) + 500 * fall(t, 0.004)) * 1.5, 1.8) * fall(t, 0.13 + size * 0.14) * rise(t, 0.001));
  layer(low, 0, 0.3, 0.9, (t) => sat(o2(118 + 300 * fall(t, 0.03)) * 2, 2) * fall(t, 0.05) * rise(t, 0.001));
  for (const s of sides) {
    paste([s], [low], 0, 1);
    hiss(s, 0, 0.02, 0.9, r, 'bp', () => 2200, 0.7, (t) => fall(t, 0.004)); // the crack
    const f = new Filter(), f2 = new Filter(), f3 = new Filter(), g = new Filter();
    layer(s, 0, sec, 2.4, (t) => { // the fire ball, in several pushes
      const push = fall(t, 0.05) + (t > 0.035 ? 0.7 * fall(t - 0.035, 0.09) : 0) + (t > 0.09 ? 0.4 * fall(t - 0.09, 0.13 + size * 0.12) : 0);
      const x = sat(f.run(r() * 2 - 1, 180 + 3400 * fall(t, 0.055 + size * 0.03) + 600 * fall(t, 0.3), 0.8).lp * 2.2, 1.6);
      return f3.run(f2.run(x, 4600, 0.7).lp, 4600, 0.7).lp * push * 0.62 * rise(t, 0.001); // cut after the distortion, because that makes new high tones, and they scratch the ear
    });
    let spark = 0;
    layer(s, 0.08, sec - 0.1, 0.4, (t) => { if (r() < 0.0016 * fall(t, 0.25 + size * 0.2)) spark = 0.5 + r(); spark *= 0.982; return g.run((r() * 2 - 1) * spark, 2100, 1).bp; }); // crackle
  }
  for (let i = 0; i < 3 + size * 5; i++) tumble(sides, box[[0, 1, 3, 4][i % 4]], r, 0.16 + r() * 0.4, 0.05 + r() * 0.06, r() * 2 - 1, 0.55 + r() * 0.7); // wood and plastic, no tin
} });

export const FIGHT_SOUNDS = {
  /** Snap, a clear "pyoo" with a short thump under it, and a small clack of the gun. */
  shot: { versions: 5, sec: 0.26, drive: 1.3, make([out], r) {
    const p = 1 + (r() - 0.5) * 0.07, o = sine(), m = sine(), s = sine();
    hiss(out, 0, 0.02, 0.6, r, 'bp', () => 3800, 0.6, (t) => fall(t, 0.003));
    hiss(out, 0, 0.2, 1.5, r, 'bp', (t) => 2100 + 1700 * fall(t, 0.03), 0.8, (t) => 0.6 * fall(t, 0.012) + 0.5 * fall(t, 0.042));
    layer(out, 0, 0.24, 0.62, (t) => { const f = p * (300 + 1900 * fall(t, 0.011) + 1000 * fall(t, 0.045)); return o(f, 1.3 * fall(t, 0.03) * m(f * 2)) * fall(t, 0.036) * rise(t, 0.0006); });
    layer(out, 0, 0.2, 0.55, (t) => s(p * (74 + 190 * fall(t, 0.016))) * fall(t, 0.036) * rise(t, 0.001));
    ring(out, 0.05 + r() * 0.008, 0.1, [[1850, 0.014, 1], [3120, 0.011, 0.7]], r, 0.04);
  } },
  /** What many cards add: the shot sings, in the key of the music. */
  shotWild: { versions: 2, rate: BRIGHT, sec: 0.4, wide: true, drive: 1.6, cut: 200, end: 0.05, make(sides, r) {
    sides.forEach((s, side) => [62, 69, 74, 81].forEach((m, i) => {
      const o = saw(r()), f = new Filter(), k = hz(m) * (1 + (side ? 1 : -1) * 0.004);
      layer(s, i * 0.004, 0.38, 0.4, (t) => f.run(o(k * (1 + 0.6 * fall(t, 0.012))), 700 + 7000 * fall(t, 0.05), 3).bp * fall(t, 0.075));
    }));
  } },
  /** With very many cards: a short choir and brass under the first shot. Not reasonable. */
  shotGlory: { versions: 2, rate: DARK, sec: 0.6, drive: 1.8, end: 0.1, make(out, r, play) {
    for (const [m, g] of [[50, 0.5], [57, 0.4], [62, 0.5], [69, 0.3]]) paste(out, play('brass', m), 0, g);
    for (const m of [62, 69, 74]) paste(out, play('choir', m), 0, 0.3);
    for (let i = 0; i < out[0].length; i++) out[0][i] *= fall(i / SR, 0.13);
    thump(out[0], 0, 0.6, 0.8, 55, 90, 0.05 + r() * 0.01, 0.16);
  } },
  /** One and Done, and other huge bullets. */
  cannon: { versions: 2, sec: 1.2, wide: true, drive: 2.2, end: 0.15, make(sides, r) {
    const low = empty(1.2), z = saw(), v = new Filter(), box = bits(r);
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
  } },
  /** Heads or Tails, only with luck: two tiny quick notes. They wait until the snap of the shot is over. */
  lucky: { versions: 1, rate: BRIGHT, sec: 0.26, cut: 500, end: 0.04, make([out]) {
    ring(out, 0.03, 0.7, [[hz(93), 0.022, 1], [hz(93) * 2.76, 0.008, 0.3]]);
    ring(out, 0.08, 1, [[hz(98), 0.045, 1], [hz(98) * 2.76, 0.012, 0.25]]);
  } },
  /** Last Word: the biggest bell of the church. It says "end of discussion". */
  last: { versions: 1, rate: DARK, sec: 2.2, drive: 2, end: 0.5, make([out], r) {
    for (const [w, h] of [[0.998, 0.65], [1.003, 0.35]]) ring(out, 0, h, [[146.8, 0.6, 1], [293.7, 0.5, 1], [352, 0.34, 0.7], [440, 0.3, 0.45], [587.3, 0.3, 0.9], [880, 0.16, 0.6], [1175, 0.1, 0.5], [1640, 0.06, 0.4], [2350, 0.035, 0.35]].map(([f, t, g]) => [f * w, t, g])); // two of each, so it beats like a real one
    hiss(out, 0, 0.05, 1.6, r, 'bp', () => 1700, 0.8, (t) => fall(t, 0.007));
    thump(out, 0, 0.6, 1.7, 49, 170, 0.028, 0.14);
  } },
  /** Blank Cheque: a till opens. */
  paid: { versions: 2, rate: BRIGHT, sec: 0.4, make([out], r) {
    hiss(out, 0, 0.05, 0.7, r, 'bp', () => 4200, 1.5, (t) => fall(t, 0.008));
    ring(out, 0.05, 0.8, [[2637, 0.07, 1], [3520, 0.08, 0.8], [5274, 0.03, 0.4]], r, 0.004);
  } },
  /** Straight Answer: a big rifle. The bullet is faster than sound, so it cracks first, then comes the bang, then the hills answer. */
  crack: { versions: 2, sec: 1.1, wide: true, drive: 1.8, end: 0.2, make(sides, r) {
    const low = empty(1.1), o = sine();
    layer(low, 0.003, 0.5, 0.8, (t) => sat(o(56 + 260 * fall(t, 0.016)) * 1.5, 1.6) * fall(t, 0.085) * rise(t, 0.001));
    for (const [i, s] of sides.entries()) {
      paste([s], [low], 0, 1);
      hiss(s, 0, 0.02, 1.5, r, 'bp', () => 3600, 0.5, (t) => fall(t, 0.0028));
      const f = new Filter();
      layer(s, 0.003, 0.5, 2, (t) => sat(f.run(r() * 2 - 1, 350 + 5200 * fall(t, 0.045), 0.7).lp * 2, 1.4) * (0.75 * fall(t, 0.02) + 0.35 * fall(t, 0.075)));
      for (const [at, g] of [[0.13, 0.6], [0.22, 0.42], [0.36, 0.27], [0.52, 0.16]]) hiss(s, at + i * 0.011, 0.55, g, r, 'bp', (t) => 480 + 1700 * fall(t, 0.07), 0.6, (t) => fall(t, 0.11) * rise(t, 0.012));
    }
  } },
  /** Slow, growing bullets. */
  bubble: { versions: 3, rate: DARK, sec: 0.3, make([out], r) { const k = 0.9 + r() * 0.2; drop(out, 0, 0.16, 1, 170 * k, 420 * k); drop(out, 0.13, 0.1, 0.5, 420 * k, 900 * k); } },

  /** Slap and coconut: it hurts, but it is funny. */
  hit: { versions: 5, sec: 0.26, drive: 1.9, make([out], r) {
    const f = new Filter(), o = sine(), p = 1 + (r() - 0.5) * 0.12;
    layer(out, 0, 0.07, 1.6, (t) => sat(f.run(r() * 2 - 1, 700 + 3600 * fall(t, 0.01), 0.8).lp * 2.5, 1.5) * fall(t, 0.012));
    layer(out, 0, 0.2, 1, (t) => sat(o(p * (105 + 330 * fall(t, 0.014))) * 1.6, 1.6) * fall(t, 0.035) * rise(t, 0.0008));
    ring(out, 0.001, 0.5, [[430 * p, 0.03, 1], [1060 * p, 0.018, 0.7], [1790 * p, 0.012, 0.5]], r);
  } },
  /** On top of the hit when it was a really hard one. A sledgehammer: a dry crack and a deep, hard thud. */
  heavy: { versions: 2, sec: 0.5, drive: 2.2, end: 0.06, make([out], r) {
    const p = 0.95 + r() * 0.1;
    thump(out, 0, 0.45, 0.8, 50 * p, 190, 0.022, 0.085);
    thump(out, 0.004, 0.4, 1.2, 148 * p, 420, 0.016, 0.085);
    hiss(out, 0, 0.3, 2.4, r, 'lp', (t) => 500 + 3400 * fall(t, 0.014), 0.9, (t) => fall(t, 0.022) + 0.22 * fall(t, 0.07));
    ring(out, 0.002, 0.5, [[236 * p, 0.09, 1], [571 * p, 0.06, 0.8], [1010 * p, 0.03, 0.6]], r);
  } },
  /** Only for the shooter, when one bullet hits: one hard, thin tick of metal, like a fingernail on a blade. */
  clink: { versions: 1, sec: 0.12, drive: 2.6, cut: 700, make([out], r) {
    ring(out, 0, 1, [[3520, 0.018, 1], [4699, 0.014, 0.9], [2093, 0.012, 0.6], [6272, 0.007, 0.3]]);
    hiss(out, 0, 0.012, 1.1, r, 'bp', () => 4200, 0.9, (t) => fall(t, 0.0018));
  } },
  /** Only for the shooter, when many bullets of a shot hit: a sledgehammer on a steel door. */
  blow: { versions: 3, sec: 0.6, drive: 2.2, cut: 32, end: 0.08, make([out], r) {
    const p = 0.94 + r() * 0.12;
    hiss(out, 0, 0.012, 1.8, r, 'bp', () => 3000, 0.8, (t) => fall(t, 0.0018));
    thump(out, 0, 0.35, 1.4, 92 * p, 380, 0.012, 0.06);
    ring(out, 0.001, 0.8, [[164 * p, 0.13, 1], [287 * p, 0.1, 0.9], [452 * p, 0.08, 0.7], [713 * p, 0.05, 0.6], [1180 * p, 0.025, 0.4]], r, 0.02);
    hiss(out, 0, 0.1, 1.5, r, 'lp', (t) => 500 + 3800 * fall(t, 0.01), 0.9, (t) => fall(t, 0.016));
  } },
  /** After the blow, many times: a bolt falls on concrete. */
  strike: { versions: 6, sec: 0.18, drive: 2, cut: 60, make([out], r) {
    const p = 0.85 + r() * 0.3;
    hiss(out, 0, 0.012, 1, r, 'bp', () => 2900, 0.8, (t) => fall(t, 0.0018));
    ring(out, 0, 0.7, [[540 * p, 0.022, 1], [905 * p, 0.02, 0.9], [1480 * p, 0.014, 0.6], [2210 * p, 0.008, 0.35]], r, 0.06);
    thump(out, 0, 0.06, 0.8, 150 * p, 260, 0.008, 0.016);
  } },
  /** Only for whoever knocked somebody out: two short plucked notes, a fourth up, in the key of the music. */
  gotEm: { versions: 1, rate: BRIGHT, sec: 0.55, drive: 1.5, cut: 250, end: 0.06, make([out], r) {
    for (const [at, f, tau, g] of [[0.03, 880, 0.05, 0.8], [0.13, 1174.7, 0.12, 1]]) {
      const o = sine(), m = sine(), up = sine();
      hiss(out, at, 0.02, 0.5 * g, r, 'bp', () => 4500, 1, (t) => fall(t, 0.003));
      // Bright at first, round after that: a toy piano with a bite.
      layer(out, at, tau * 4.2, g, (t) => (sat(o(f, 2.4 * fall(t, 0.035) * m(f * 2)) * 1.4, 1.4) + 0.3 * up(f * 4) * fall(t, 0.03)) * fall(t, tau) * rise(t, 0.001));
    }
  } },
  /** A bubble of energy opens: "vwomm". */
  block: { versions: 2, rate: DARK, sec: 0.55, drive: 1.5, end: 0.06, make([out], r) {
    [50, 57, 62, 66].forEach((m, i) => { const o = sine(r()), k = sine(r()), h = hz(m); layer(out, i * 0.012, 0.5, 0.4, (t) => o(h * (1 - 0.35 * fall(t, 0.035)), (2.6 * fall(t, 0.09) + 0.5) * k(h * 2)) * rise(t, 0.008) * fall(t, 0.13)); });
    hiss(out, 0, 0.3, 0.55, r, 'bp', (t) => 400 + 5200 * join(t, 0, 0.12), 1.6, (t) => hump(t, 0.2));
  } },
  /** The bullet goes back: a frying pan. */
  reflect: { versions: 3, sec: 0.9, drive: 1.7, end: 0.1, make([out], r) {
    const o = sine();
    ring(out, 0, 0.5, [[587, 0.1, 0.8], [1423, 0.24, 1], [2210, 0.2, 0.7], [3140, 0.15, 0.55], [4405, 0.09, 0.4], [6120, 0.05, 0.3]], r, 0.008);
    hiss(out, 0, 0.02, 1, r, 'bp', () => 4200, 0.8, (t) => fall(t, 0.004));
    layer(out, 0, 0.14, 0.8, (t) => sat(o(95 + 300 * fall(t, 0.012)) * 1.5, 1.5) * fall(t, 0.035));
  } },
  impact: { versions: 4, sec: 0.13, drive: 1.5, make([out], r) {
    const f = new Filter(), o = sine();
    layer(out, 0, 0.12, 1, (t) => sat(f.run(r() * 2 - 1, 400 + 3200 * fall(t, 0.01), 0.9).lp * 2, 1.4) * fall(t, 0.018));
    layer(out, 0, 0.1, 0.6, (t) => o(110 + 200 * fall(t, 0.01)) * fall(t, 0.022));
    ring(out, 0.004, 0.12, [[900 + r() * 700, 0.012, 1]]);
  } },
  /** Rubber on rubber. */
  bounce: { versions: 2, rate: DARK, sec: 0.22, make([out], r) {
    const o = sine(), k = sine(), f = hz(74);
    layer(out, 0, 0.2, 1, (t) => o(f * (1 + 0.5 * fall(t, 0.012) + 0.05 * Math.sin(t * 190) * fall(t, 0.06)), 0.7 * fall(t, 0.03) * k(f * 2)) * fall(t, 0.05));
    hiss(out, 0, 0.01, 0.4, r, 'bp', () => 2400, 1, (t) => fall(t, 0.002));
  } },
  boom: { versions: 3, ...blast(0.35) },
  boomBig: { versions: 2, ...blast(1) },
  /** A bonk on the head, and little birds fly round it. */
  ko: { versions: 2, rate: BRIGHT, sec: 1.6, wide: true, drive: 1.6, end: 0.15, make(sides, r) {
    const low = empty(1.6), o = sine(), o2 = sine(), p = 0.96 + r() * 0.08;
    layer(low, 0, 0.5, 1.1, (t) => (o(p * (365 + 260 * fall(t, 0.012))) + 0.55 * o2(p * (931 + 300 * fall(t, 0.01))) * fall(t, 0.05)) * fall(t, 0.085) * rise(t, 0.0008)); // a hollow head
    thump(low, 0, 0.4, 0.9, 58, 190, 0.02, 0.09);
    hiss(low, 0, 0.05, 1.5, r, 'bp', () => 1500, 0.9, (t) => fall(t, 0.007));
    for (const s of sides) paste([s], [low], 0, 1);
    for (let i = 0, at = 0.36; i < 6; i++, at += 0.165) { // once round the head
      const bird = empty(0.14), side = Math.sin((i / 6) * Math.PI * 2 + 0.6), f = [2500, 2900, 2350, 2750, 2450, 2850][i] * (0.98 + r() * 0.04), v = sine(), c = sine();
      layer(bird, 0, 0.055, 1, (t) => c(f * (1 + 6 * t + 0.03 * v(38))) * hump(t, 0.055));
      const d = sine();
      layer(bird, 0.06, 0.07, 0.9, (t) => d(f * (1.36 - 5 * t)) * hump(t, 0.07));
      paste(sides, [bird], at, 0.32 * (1 - i * 0.12), side * 0.75);
    }
  } },
  /** Only for the knock-out that decides a round: a slide whistle all the way down, and the landing. */
  slide: { versions: 2, rate: DARK, sec: 1.4, drive: 1.2, end: 0.1, make([out], r) {
    const w = sine(), v = sine(), w2 = sine(), n = new Filter(), high = 1500 + r() * 300;
    layer(out, 0, 0.85, 0.5, (t) => {
      const k = t / 0.85, f = high * 0.19 ** (k ** 1.15) * (1 + 0.035 * k * v(9));
      return (w(f) + 0.12 * w2(f * 2) + n.run(r() * 2 - 1, f, 8).bp * 0.4) * hump(k ** 0.5, 1) * (1 - 0.3 * k);
    });
    thump(out, 0.87, 0.3, 0.8, 62, 90, 0.02, 0.06);
  } },
  bitsFew: { versions: 2, ...clatter(4) },
  bitsMany: { versions: 2, ...clatter(10) },
  bitsAll: { versions: 1, ...clatter(24) },
} satisfies Record<string, Recipe>;
