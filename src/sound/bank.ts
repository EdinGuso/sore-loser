import { atRate, clamp, dice, empty, finish, paste, SR } from './dsp.ts';
import type { Body, Sides } from './dsp.ts';
import { DRUMS, TONES } from './instruments.ts';
import type { DrumName, ToneName } from './instruments.ts';
import { SOUNDS } from './sounds/sounds.ts';
import type { Recipe, SoundName } from './sounds/sounds.ts';

/** A finished sound, as it goes from the worker to the page. */
export interface Made { id: string; rate: number; sides: Sides }

export const soundId = (name: SoundName, version: number): string => `sound:${name}:${version}`;
export const drumId = (name: DrumName, version: number): string => `drum:${name}:${version}`;
/** The nearest note that is made, and how fast to play it to get this one. */
export function toneId(name: ToneName, note: number): { id: string; speed: number } {
  const [low, high] = TONES[name].notes, k = clamp(Math.round(note / 3) * 3, low, high);
  return { id: `tone:${name}:${k}`, speed: 2 ** ((note - k) / 12) };
}
const versions = (name: SoundName): string[] => Array.from({ length: SOUNDS[name].versions }, (_, i) => soundId(name, i));
const tones = (name: ToneName, low = 0, high = 999): string[] => {
  const [from, to] = TONES[name].notes, all: string[] = [];
  for (let m = Math.max(from, low); m <= Math.min(to, high); m += 3) all.push(`tone:${name}:${m}`);
  return all;
};
const drums = (name: DrumName): string[] => Array.from({ length: DRUMS[name].versions }, (_, i) => drumId(name, i));

/** Every fight has these, or would have a silent gun without them. */
const FIRST: SoundName[] = ['shot', 'crack', 'hit', 'clink', 'strike', 'blow', 'impact', 'jump', 'jumpAir', 'land', 'block', 'reflect', 'boom', 'ko', 'gotEm', 'tick', 'go', 'magOut', 'magIn', 'bitsFew', 'bounce', 'flip', 'slap'];
/** Instruments of the menu: the first music. */
const MENU = [...tones('pizz'), ...tones('marimba'), ...drums('snap'), ...drums('shaker'), ...tones('choir', 60, 72)];
/** Everything that is made, the most important things first: one version of each sound of a fight, then the menu music. */
export const JOBS: string[] = [...new Set([
  ...FIRST.map((name) => soundId(name, 0)), ...MENU, ...FIRST.flatMap(versions),
  ...(['kick', 'snare', 'hat'] as const).flatMap(drums), ...tones('whistle'), ...tones('kazoo'), ...tones('clav'),
  ...(Object.keys(SOUNDS) as SoundName[]).flatMap(versions),
  ...(Object.keys(DRUMS) as DrumName[]).flatMap(drums), ...(Object.keys(TONES) as ToneName[]).flatMap((name) => tones(name)),
])];

/** Without the silence at the end, which takes memory and one of the few voices. */
function trim(sides: Sides): Sides {
  let n = sides[0].length;
  while (n > 1 && sides.every((d) => Math.abs(d[n - 1]) < 4e-4)) n--;
  return sides.map((d) => d.slice(0, n));
}

/** Works out one sound after the other. Keeps instruments, because the big sounds are built from them. */
export class Workshop {
  private kept = new Map<string, Made>();

  make(id: string): Made {
    const known = this.kept.get(id);
    if (known) return known;
    const [kind, name, n] = id.split(':'), i = Number(n);
    const of = (body: Body & { raw?: boolean }, fill: (out: Sides) => void): Made => {
      const { rate = 44100, sec, wide, raw } = body;
      return { id, rate, sides: atRate(rate, () => { const out = wide ? [empty(sec), empty(sec)] : [empty(sec)]; fill(out); return raw ? out : finish(out, body); }) };
    };
    if (kind === 'sound') {
      const sound: Recipe = SOUNDS[name as SoundName];
      const made = of(sound, (out) => sound.make(out, dice(1 + i * 97 + name.length * 13), (tone, note) => { const { id: t, speed } = toneId(tone, note); return this.played(t, speed); }, (drum) => this.played(drumId(drum, 0), 1), i));
      return { ...made, sides: trim(made.sides) };
    }
    const made = kind === 'tone' ? of(TONES[name as ToneName], (out) => TONES[name as ToneName].make(out, i)) : of(DRUMS[name as DrumName], (out) => DRUMS[name as DrumName].make(out, dice(100 + i * 31 + name.length * 7)));
    this.kept.set(id, made);
    return made;
  }

  /** An instrument for the sound that is being made. */
  private played(id: string, speed: number): Sides {
    const { sides, rate } = this.make(id), step = (speed * rate) / SR;
    if (step === 1) return sides;
    const out = sides.map((d) => new Float32Array(Math.floor(d.length / step)));
    paste(out, sides, 0, 1, 0, step);
    return out;
  }
}
