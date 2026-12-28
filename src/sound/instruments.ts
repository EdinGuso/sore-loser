import { dice, empty, fall, Filter, finish, hiss, hump, hz, join, layer, ring, rise, sat, saw, sine } from './dsp.ts';
import type { Random, Samples, Sides } from './dsp.ts';

/** notes: lowest and highest. One note in three is made, the ones between are played a little faster or slower. */
interface Tone { rate: number; notes: [number, number]; make: (note: number) => Sides }
interface Drum { rate: number; versions: number; make: (r: Random) => Sides }
/** Dark sounds have nothing above 11 kHz, so half the samples are enough. */
const DARK = 22050, BRIGHT = 32000, FULL = 44100;

/** Instruments of the music. The big effects use them too, so that everything belongs together. */
export const TONES = {
  /** A plucked bass string. Sneaky. */
  pizz: { rate: DARK, notes: [33, 57], make(m) {
    const f = hz(m), out = empty(0.9), r = dice(m);
    for (let n = 1; n <= 14; n++) {
      const o = sine(), a = Math.sin(n * Math.PI * 0.17) / n ** 0.9, tau = 0.42 / (1 + 0.42 * (n - 1)), k = f * n * (1 + 0.0002 * n * n);
      layer(out, 0, 0.9, a, (t) => o(k) * fall(t, tau) * rise(t, 0.003));
    }
    hiss(out, 0, 0.03, 0.8, r, 'bp', () => 900, 1, (t) => fall(t, 0.007));
    return finish([out], { drive: 1.4, end: 0.05 });
  } },
  /** The dirty bass for later. */
  growl: { rate: DARK, notes: [30, 51], make(m) {
    const f = hz(m), out = empty(0.6), a = saw(), b = saw(0.3), s = sine(), lp = new Filter(), lp2 = new Filter();
    layer(out, 0, 0.6, 1, (t) => {
      const x = sat((a(f) + b(f * 1.006)) * 0.6, 1.5), c = 160 + f * 2 + 2600 * fall(t, 0.07);
      return (sat(lp2.run(lp.run(x, c, 1.6).lp, c * 1.3, 0.8).lp * 1.6, 1.8) * 0.8 + s(f) * 0.45) * rise(t, 0.003) * (t > 0.34 ? fall(t - 0.34, 0.06) : 1);
    });
    return finish([out], { drive: 1.3, end: 0.05 });
  } },
  /** Short and scratchy, plays between the beats. */
  clav: { rate: BRIGHT, notes: [57, 78], make(m) {
    const f = hz(m), raw = empty(0.32), out = empty(0.32), bp = new Filter(), r = dice(m + 7);
    for (let n = 1; n <= 18 && n * f < 12000; n++) {
      const o = sine(r()), a = Math.sin(n * Math.PI * 0.09) / n ** 0.55, tau = 0.16 / (1 + 0.1 * n);
      layer(raw, 0, 0.32, a, (t) => o(f * n) * fall(t, tau) * rise(t, 0.001));
    }
    let i = 0;
    layer(out, 0, 0.32, 1, (t) => { const x = raw[i++]; return x * 0.45 + bp.run(x, 700 + 2200 * fall(t, 0.05), 2.2).bp; });
    return finish([out], { drive: 1.6, end: 0.04 });
  } },
  /** Wooden bars. For calm parts and cards. */
  marimba: { rate: DARK, notes: [60, 87], make(m) {
    const f = hz(m), out = empty(1.1), r = dice(m + 3);
    ring(out, 0, 1, [[f, 0.34, 1], [f * 3.98, 0.07, 0.35], [Math.min(f * 9.9, 9500), 0.025, 0.16], [f * 1.003, 0.4, 0.25]]);
    hiss(out, 0, 0.02, 0.4, r, 'bp', () => 1600, 1, (t) => fall(t, 0.004));
    return finish([out], { end: 0.1 });
  } },
  bell: { rate: BRIGHT, notes: [66, 93], make(m) {
    const f = hz(m), out = empty(1.8), a = sine(), b = sine(), c = sine(), d = sine();
    layer(out, 0, 1.8, 1, (t) => a(f, 1.8 * fall(t, 0.18) * b(f * 3.5)) * fall(t, 0.42) + 0.35 * c(f * 2.003, 1.2 * fall(t, 0.09) * d(f * 7)) * fall(t, 0.28));
    return finish([out], { end: 0.2 });
  } },
  whistle: { rate: DARK, notes: [75, 93], make(m) {
    const f = hz(m), out = empty(1), o = sine(), o2 = sine(), v = sine(), n = new Filter(), r = dice(m + 11);
    layer(out, 0, 1, 1, (t) => {
      const k = f * (1 - 0.06 * fall(t, 0.022) + 0.011 * v(5.6) * join(t, 0.12, 0.35));
      return (o(k) + 0.05 * o2(k * 2) + n.run(r() * 2 - 1, k, 9).bp * 0.5) * rise(t, 0.018);
    });
    return finish([out], { end: 0.05, peak: 0.8 });
  } },
  /** Nobody can be angry on a kazoo. */
  kazoo: { rate: DARK, notes: [66, 93], make(m) {
    const f = hz(m), out = empty(1), a = saw(), b = saw(0.5), v = sine(), f1 = new Filter(), f2 = new Filter(), f3 = new Filter(), r = dice(m + 13);
    let shake = 0;
    layer(out, 0, 1, 1, (t) => {
      shake += (r() - 0.5 - shake) * 0.02;
      const k = f * (1 - 0.09 * fall(t, 0.03) + 0.012 * v(6) * join(t, 0.1, 0.3) + shake * 0.03), x = sat(a(k) + 0.6 * b(k * 1.002), 3);
      return (f1.run(x, 850, 1.6).bp + 0.7 * f2.run(x, 1900, 3).bp + 0.45 * f3.run(x, 3300, 3).bp) * rise(t, 0.015);
    });
    return finish([out], { drive: 1.2, end: 0.05, cut: 160 });
  } },
  /** Several players, slightly apart. The sound opens like real brass when it gets louder. */
  brass: { rate: DARK, notes: [36, 84], make(m) {
    const f = hz(m), r = dice(m + 17), out = empty(1.5), lp = new Filter(), lp2 = new Filter(), lfo = sine(r());
    const players = [0, 1, 2, 3].map(() => ({ o: saw(r()), d: 2 ** (((r() - 0.5) * 22) / 1200), late: r() * 0.012 }));
    layer(out, 0, 1.5, 1, (t) => {
      const scoop = 1 - 0.035 * fall(t, 0.028) + 0.004 * lfo(5.3) * join(t, 0.25, 0.6);
      let x = 0;
      for (const s of players) x += s.o(f * s.d * scoop) * rise(Math.max(0, t - s.late), 0.012);
      const open = 0.35 + 0.65 * rise(t, 0.035) * (0.5 + 0.5 * fall(t, 0.25)), c = Math.min(9000, 300 + f * 1.5 + 5200 * open * open);
      return sat(lp2.run(lp.run(x * 0.36, c, 0.9).lp, c, 0.6).lp, 1.6);
    });
    return finish([out], { drive: 1.2, end: 0.12, cut: 70 });
  } },
  /** Short bows. */
  strings: { rate: DARK, notes: [57, 96], make(m) {
    const f = hz(m), r = dice(m + 19), out = empty(0.5), lp = new Filter(), body = new Filter(), n = new Filter();
    const players = [0, 1, 2, 3, 4].map(() => ({ o: saw(r()), d: 2 ** (((r() - 0.5) * 26) / 1200) }));
    layer(out, 0, 0.5, 1, (t) => {
      let x = 0;
      for (const s of players) x += s.o(f * s.d);
      x = x * 0.26 + n.run(r() * 2 - 1, 3500, 0.8).bp * 0.5 * fall(t, 0.02);
      return (lp.run(x, 1200 + f + 3800 * fall(t, 0.09), 0.7).lp + 0.35 * body.run(x, 480, 1.5).bp) * rise(t, 0.012) * fall(t, 0.14);
    });
    return finish([out], { drive: 1.2, end: 0.06, cut: 120 });
  } },
  /** People who sing "aah" at a shooting star. */
  choir: { rate: DARK, notes: [54, 84], make(m) {
    const f = hz(m), r = dice(m + 23), out = empty(2.6);
    const vowel = [[680, 9, 1], [1120, 11, 0.55], [2650, 20, 0.35], [2950, 20, 0.28], [3400, 22, 0.12]].map(([at, q, g]) => ({ at, q, g, f: new Filter() }));
    const singers = [0, 1, 2, 3, 4, 5].map(() => ({ o: saw(r()), l: sine(r()), d: 2 ** (((r() - 0.5) * 30) / 1200), w: 4.7 + r() * 1.3 }));
    layer(out, 0, 2.6, 1, (t) => {
      let x = 0;
      for (const s of singers) x += s.o(f * s.d * (1 + 0.009 * s.l(s.w) * join(t, 0.1, 0.5) - 0.02 * fall(t, 0.05)));
      x = x * 0.27 + (r() * 2 - 1) * 0.12;
      let y = x * 0.03;
      for (const v of vowel) y += v.f.run(x, v.at, v.q).bp * v.g;
      return y * rise(t, 0.07);
    });
    return finish([out], { drive: 1.3, end: 0.3, cut: 110 });
  } },
  /** The sad horn of the loser. */
  horn: { rate: DARK, notes: [45, 63], make(m) {
    const f = hz(m), out = empty(1.3), a = saw(), b = saw(0.4), v = sine(), w = new Filter(), lp = new Filter();
    layer(out, 0, 1.3, 1, (t) => {
      const k = f * (1 - 0.05 * fall(t, 0.03) + 0.018 * v(5.2) * join(t, 0.18, 0.4)), x = sat((a(k) + b(k * 1.003)) * 0.6, 1.8);
      const c = 420 + 950 * hump(t, 0.36) + (t > 0.36 ? 260 * (1 + v(0)) : 0);
      return (w.run(x, c, 2.6).bp * 1.3 + lp.run(x, 700, 0.7).lp * 0.35) * rise(t, 0.02);
    });
    return finish([out], { drive: 1.4, end: 0.12, cut: 90 });
  } },
} satisfies Record<string, Tone>;
export type ToneName = keyof typeof TONES;

/** Six squeaky squares that do not fit together: the core of every cymbal. */
function metal(r: Random, sec: number, tau: number, cut = 6800): Samples {
  const out = empty(sec), h = new Filter(), h2 = new Filter();
  const parts = [205.3, 304.4, 369.6, 522.7, 540, 800].map((f) => ({ o: sine(r()), f: f * 1.63 * (1 + (r() - 0.5) * 0.02) }));
  layer(out, 0, sec, 1, (t) => {
    let x = (r() * 2 - 1) * 0.35;
    for (const s of parts) x += s.o(s.f) > 0 ? 0.17 : -0.17;
    return h2.run(h.run(x, cut, 0.8).hp, cut * 0.8, 0.7).hp * fall(t, tau);
  });
  return out;
}

export const DRUMS = {
  kick: { rate: DARK, versions: 1, make(r) {
    const out = empty(0.42), o = sine();
    layer(out, 0, 0.42, 1, (t) => sat(o(54 + 120 * fall(t, 0.024) + 1100 * fall(t, 0.0035)) * 1.5, 1.8) * fall(Math.max(0, t - 0.025), 0.085));
    hiss(out, 0, 0.02, 1.3, r, 'bp', () => 3600, 0.8, (t) => fall(t, 0.004));
    return finish([out], { drive: 1.5 });
  } },
  snare: { rate: FULL, versions: 3, make(r) {
    const out = empty(0.34), a = sine(), b = sine(), h = new Filter(), l = new Filter();
    layer(out, 0, 0.3, 0.75, (t) => (a(188 + 110 * fall(t, 0.012)) + 0.6 * b(331 + 60 * fall(t, 0.01))) * fall(t, 0.055));
    layer(out, 0, 0.34, 0.9, (t) => l.run(h.run(r() * 2 - 1, 1500, 0.7).hp, 9500, 0.7).lp * (0.7 * fall(t, 0.07) + 0.9 * fall(t, 0.008)));
    return finish([out], { drive: 2 });
  } },
  clap: { rate: FULL, versions: 2, make(r) {
    const out = empty(0.34);
    for (const [at, g, tau] of [[0, 0.8, 0.006], [0.011, 0.8, 0.006], [0.021 + r() * 0.004, 1, 0.06]]) {
      const f = new Filter(), h = new Filter();
      layer(out, at, 0.3, g, (t) => h.run(f.run(r() * 2 - 1, 1500, 1.1).bp, 700, 0.7).hp * fall(t, tau));
    }
    return finish([out], { drive: 1.8 });
  } },
  snap: { rate: BRIGHT, versions: 3, make(r) {
    const out = empty(0.22);
    for (const [at, g] of [[0, 0.35], [0.012, 1]]) {
      const f = new Filter(), k = new Filter();
      layer(out, at, 0.2, g, (t) => { const n = r() * 2 - 1; return (f.run(n, 2100, 5).bp * 2 + k.run(n, 3900, 3).bp) * fall(t, 0.022); });
    }
    return finish([out], { drive: 1.4 });
  } },
  hat: { rate: FULL, versions: 4, make: (r) => finish([metal(r, 0.09, 0.018)]) },
  open: { rate: FULL, versions: 2, make: (r) => finish([metal(r, 0.36, 0.11)]) },
  shaker: { rate: FULL, versions: 3, make(r) { const out = empty(0.11); hiss(out, 0, 0.11, 1, r, 'bp', () => 6200, 1.1, (t) => hump(t, 0.09) ** 2); return finish([out]); } },
  crash: { rate: FULL, versions: 1, make(r) {
    return finish([0, 1].map(() => {
      const out = metal(r, 2.2, 0.55, 3200);
      hiss(out, 0, 2.2, 0.6, r, 'bp', (t) => 2600 + 5000 * fall(t, 0.3), 0.6, (t) => 0.7 * fall(t, 0.45) + 0.8 * fall(t, 0.05));
      return out;
    }), { drive: 1.2, end: 0.4 });
  } },
  /** A big drum. */
  tom: { rate: DARK, versions: 3, make(r) {
    const out = empty(0.9), o = sine(), o2 = sine();
    layer(out, 0, 0.9, 1, (t) => sat((o(82 + 60 * fall(t, 0.035)) + 0.4 * o2(139 + 60 * fall(t, 0.03)) * fall(t, 0.07)) * 1.3, 1.5) * fall(t, 0.19));
    hiss(out, 0, 0.4, 0.5, r, 'lp', (t) => 300 + 2400 * fall(t, 0.02), 0.8, (t) => fall(t, 0.012) + 0.25 * fall(t, 0.09));
    return finish([out], { drive: 1.5, end: 0.1 });
  } },
  /** Air that is sucked in before something big. Two seconds. */
  riser: { rate: DARK, versions: 1, make(r) {
    return finish([0, 1].map(() => {
      const out = empty(2), f = new Filter(), s = [0, 1, 2].map(() => saw(r())), l = new Filter();
      layer(out, 0, 2, 1, (t) => {
        const k = t / 2, tone = s[0](147 * 4 ** k) + s[1](148.3 * 4 ** k) + s[2](220 * 4 ** k);
        return f.run(r() * 2 - 1, 400 * 18 ** k, 2.2).bp * k * k * 1.6 + l.run(tone, 500 + 5000 * k * k, 0.8).lp * k * k * 0.22;
      });
      return out;
    }), { end: 0.01, cut: 150 });
  } },
} satisfies Record<string, Drum>;
export type DrumName = keyof typeof DRUMS;

/** Little things that fall off people: wood, plastic, tin, rubber. */
export const bits = (r: Random): Sides[] => [
  [[430, 0.03, 1], [1090, 0.018, 0.6], [1820, 0.01, 0.4]], [[620, 0.026, 1], [1650, 0.014, 0.5]], [[1240, 0.07, 0.6], [2310, 0.09, 0.5], [3370, 0.06, 0.4], [5120, 0.03, 0.2]],
  [[880, 0.022, 1], [2100, 0.012, 0.5]], [[310, 0.045, 1], [690, 0.02, 0.4]], [[1760, 0.12, 0.35], [2790, 0.1, 0.3], [4410, 0.07, 0.25]],
].map((modes) => {
  const out = empty(0.4);
  ring(out, 0, 1, modes, r, 0.03);
  hiss(out, 0, 0.01, 0.5, r, 'bp', () => 2500, 0.8, (t) => fall(t, 0.002));
  return finish([out]);
});
