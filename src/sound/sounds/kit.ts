// What the sounds of all files here need: what a sound is, notes, drops and thumps.
import { fall, hump, layer, paste, rise, sat, sine, SR } from '../dsp.ts';
import type { Body, Random, Samples, Sides } from '../dsp.ts';
import type { DrumName, ToneName } from '../instruments.ts';

type Play = (name: ToneName, note: number) => Sides;
/** versions: so that a sound that comes often is not always the same. raw: left as make leaves it, without the finish. */
export interface Recipe extends Body { versions: number; raw?: boolean; make: (out: Sides, r: Random, play: Play, drum: (name: DrumName) => Sides, version: number) => void }

/** A finished note, cut to len seconds with a soft end. */
export const cut = (note: Sides, len: number, soft = 0.035): Sides => note.map((d) => {
  const e = d.slice(0, Math.round(len * SR)), n = Math.min(Math.round(soft * SR), e.length);
  for (let i = 0; i < n; i++) e[e.length - 1 - i] *= i / n;
  return e;
});
/** Notes one after the other. list: [note, when, how long]. */
export const tune = (out: Sides, play: Play, name: ToneName, list: number[][], gain: number, pan = 0, up = 0): void => {
  for (const [m, at, len] of list) paste(out, cut(play(name, m + up), len), at, gain, pan);
};
/** A drop of sound that slides from one pitch to another: "blub". */
export const drop = (out: Samples, at: number, sec: number, gain: number, from: number, to: number): void => {
  const o = sine();
  layer(out, at, sec, gain, (t) => o(from * (to / from) ** (t / sec)) * hump(t, sec) ** 0.7);
};
/** Something heavy: a deep tone that falls. */
export const thump = (out: Samples, at: number, sec: number, gain: number, low: number, high: number, quick: number, tau: number): void => {
  const o = sine();
  layer(out, at, sec, gain, (t) => sat(o(low + high * fall(t, quick)) * 1.5, 1.6) * fall(t, tau) * rise(t, 0.001));
};
