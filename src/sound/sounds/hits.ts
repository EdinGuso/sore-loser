// How one's own hits sound when many bullets arrive at once. CHOICE says which of these is in the game.
import { empty, fall, Filter, hiss, layer, paste, ring, rise, sat } from '../dsp.ts';
import type { Random, Samples } from '../dsp.ts';
import { thump } from './kit.ts';
import type { Recipe } from './kit.ts';

/**
 * strikes: how many single ones one hears, times the root of how many bullets hit. gaps: seconds between them, at the start and at
 * the end of a row. strike, blow: how loud a small one and the first big one are, for one bullet. lead: seconds from the big one to the small ones.
 * deep: how much deeper a large shot is than a small one.
 */
export interface HitStyle { strikes: number; gaps: [number, number]; strike: number; blow: number; lead: number; deep: number; sounds: { strike: Recipe; blow: Recipe } }

const many = (make: (out: Samples, r: Random, p: number) => void, sec = 0.16, drive = 2): Recipe => ({ versions: 6, sec, drive, cut: 60, make([out], r) { make(out, r, 0.85 + r() * 0.3); } });
const click = (out: Samples, r: Random, gain: number, pitch: number): void => hiss(out, 0, 0.012, gain, r, 'bp', () => pitch, 0.8, (t) => fall(t, 0.0018));

/** A big hailstone on the roof of a truck. */
const tin = many((out, r, p) => {
  click(out, r, 1.1, 2600);
  thump(out, 0, 0.1, 0.9, 125 * p, 260, 0.01, 0.022);
  ring(out, 0.0005, 0.6, [[232 * p, 0.03, 1], [498 * p, 0.024, 0.9], [811 * p, 0.018, 0.7], [1390 * p, 0.01, 0.45]], r, 0.05);
}, 0.2);
/** A stone falls on a plank: dry and short. */
const wood = many((out, r, p) => {
  click(out, r, 1.5, 1900);
  ring(out, 0, 0.9, [[390 * p, 0.013, 1], [870 * p, 0.009, 0.9], [1530 * p, 0.005, 0.6]], r, 0.06);
  hiss(out, 0, 0.05, 1.2, r, 'lp', (t) => 400 + 2200 * fall(t, 0.006), 0.8, (t) => fall(t, 0.009));
}, 0.12, 2.4);
/** A fist in a sack: deep, soft and heavy. */
const fist = many((out, r, p) => {
  hiss(out, 0, 0.06, 2, r, 'lp', (t) => 350 + 2600 * fall(t, 0.008), 0.8, (t) => fall(t, 0.012));
  thump(out, 0, 0.2, 1.3, 78 * p, 210, 0.018, 0.045);
  thump(out, 0.002, 0.1, 0.5, 190 * p, 320, 0.012, 0.02);
}, 0.24, 2);
/** A bolt falls on concrete. */
const bolt = many((out, r, p) => {
  click(out, r, 1, 2900);
  ring(out, 0, 0.7, [[540 * p, 0.022, 1], [905 * p, 0.02, 0.9], [1480 * p, 0.014, 0.6], [2210 * p, 0.008, 0.35]], r, 0.06);
  thump(out, 0, 0.06, 0.8, 150 * p, 260, 0.008, 0.016);
}, 0.18);

const big = (sec: number, drive: number, make: (out: Samples, r: Random, p: number) => void): Recipe => ({ versions: 3, sec, drive, cut: 32, end: 0.08, make([out], r) { make(out, r, 0.94 + r() * 0.12); } });
/** A truck: the thud below, and the front that gives way. */
const truck = big(0.6, 2.6, (out, r, p) => {
  click(out, r, 1.6, 2200);
  thump(out, 0, 0.55, 1.5, 47 * p, 150, 0.03, 0.12);
  thump(out, 0.002, 0.3, 1, 112 * p, 330, 0.014, 0.05);
  const f = new Filter();
  let crush = 1;
  layer(out, 0, 0.4, 2, (t) => { if (r() < 0.006) crush = 0.3 + r(); return sat(f.run(r() * 2 - 1, 260 + 2400 * fall(t, 0.05), 0.8).lp * 2, 1.5) * crush * fall(t, 0.06); });
});
/** A sledgehammer on a steel door. */
const hammer = big(0.6, 2.2, (out, r, p) => {
  click(out, r, 1.8, 3000);
  thump(out, 0, 0.35, 1.4, 92 * p, 380, 0.012, 0.06);
  ring(out, 0.001, 0.8, [[164 * p, 0.13, 1], [287 * p, 0.1, 0.9], [452 * p, 0.08, 0.7], [713 * p, 0.05, 0.6], [1180 * p, 0.025, 0.4]], r, 0.02);
  hiss(out, 0, 0.1, 1.5, r, 'lp', (t) => 500 + 3800 * fall(t, 0.01), 0.9, (t) => fall(t, 0.016));
});
/** A wardrobe falls over: a deep box, and boards that crack twice. */
const wardrobe = big(0.55, 2.4, (out, r, p) => {
  thump(out, 0, 0.45, 1.4, 66 * p, 170, 0.02, 0.085);
  ring(out, 0, 0.7, [[128 * p, 0.05, 1], [243 * p, 0.035, 0.9], [391 * p, 0.022, 0.7]], r, 0.04);
  for (const [at, g] of [[0, 1], [0.034 + r() * 0.01, 0.6]]) {
    const crack = empty(0.1);
    hiss(crack, 0, 0.09, 2.2, r, 'bp', (t) => 700 + 1500 * fall(t, 0.012), 0.7, (t) => fall(t, 0.014) * rise(t, 0.0005));
    paste([out], [crack], at, g);
  }
});

/** Without a big one, or with one. */
export const HIT_STYLES = {
  hail: { strikes: 2.2, gaps: [0.028, 0.06], strike: 1.5, blow: 0, lead: 0, deep: 0.1, sounds: { strike: tin, blow: truck } },
  stones: { strikes: 2.4, gaps: [0.025, 0.055], strike: 1.9, blow: 0, lead: 0, deep: 0.07, sounds: { strike: wood, blow: truck } },
  fists: { strikes: 1.8, gaps: [0.04, 0.066], strike: 1.5, blow: 0, lead: 0, deep: 0.07, sounds: { strike: fist, blow: truck } },
  truck: { strikes: 2, gaps: [0.028, 0.06], strike: 1, blow: 1.3, lead: 0.05, deep: 0.08, sounds: { strike: tin, blow: truck } },
  hammer: { strikes: 1.8, gaps: [0.032, 0.068], strike: 1, blow: 1.3, lead: 0.06, deep: 0.08, sounds: { strike: bolt, blow: hammer } },
  wardrobe: { strikes: 2, gaps: [0.027, 0.058], strike: 1.25, blow: 1.3, lead: 0.07, deep: 0.08, sounds: { strike: wood, blow: wardrobe } },
} satisfies Record<string, HitStyle>;
/** THE SWITCH: one of the names above. */
const CHOICE: keyof typeof HIT_STYLES = 'truck';
export const HIT: HitStyle = HIT_STYLES[CHOICE];
export const HIT_SOUNDS = HIT.sounds;
