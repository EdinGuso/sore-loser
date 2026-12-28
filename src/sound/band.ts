import { drumId, toneId } from './bank.ts';
import { clamp, dice, join } from './dsp.ts';
import { DRUMS } from './instruments.ts';
import type { DrumName, ToneName } from './instruments.ts';

/** calm: menu and card pick. point: somebody can win the match with this fight. */
export type Mood = 'calm' | 'fight' | 'point';
/** One note of the music, planned a little ahead. sec: cut after so many seconds. skip: starts so far into the sound. */
export interface Note { id: string; layer: Layer; t: number; gain: number; speed: number; pan: number; sec?: number; skip?: number }
/** Who plays the notes: the browser, or a test. */
export interface Stage {
  note: (n: Note) => void;
  /** A new bar: how loud every layer is from now on, and whether a wall is between us and the band. */
  bar: (t: number, layers: Record<Layer, number>, muffled: boolean) => void;
  /** Everything but the drums makes room for the big drum. */
  pump: (t: number, depth: number) => void;
}
type Chord = { bass: number; mid: number[]; kind: 'minor' | 'major' | 'seven' };
type Part = 'sneak' | 'cheeky' | 'hero' | 'rest';

const CHORDS: Record<string, Chord> = {
  Dm: { bass: 38, mid: [62, 65, 69], kind: 'minor' }, Gm: { bass: 43, mid: [62, 67, 70], kind: 'minor' }, A7: { bass: 33, mid: [61, 64, 67], kind: 'seven' },
  Bb: { bass: 34, mid: [62, 65, 70], kind: 'major' }, C: { bass: 36, mid: [60, 64, 67], kind: 'major' }, F: { bass: 41, mid: [60, 65, 69], kind: 'major' },
};
const PARTS: Record<Part, string[]> = {
  sneak: ['Dm', 'Dm', 'Dm', 'Dm', 'Gm', 'Gm', 'Dm', 'A7'],
  cheeky: ['Bb', 'C', 'Dm', 'Dm', 'Bb', 'C', 'A7', 'A7'],
  hero: ['Dm', 'Bb', 'F', 'C', 'Gm', 'Bb', 'A7', 'A7'],
  rest: ['Dm'],
};
/** [step of 16, note above the bass note]. */
const RIFFS: Record<Chord['kind'], number[][][]> = {
  minor: [[[0, 0], [3, 0], [6, 3], [8, 5], [10, 6], [11, 5], [14, 3]], [[0, 0], [3, 12], [6, 10], [8, 7], [11, 5], [14, 6], [15, 5]], [[0, 0], [3, 0], [6, -2], [8, -5], [10, -2], [12, -1]]],
  major: [[[0, 0], [3, 0], [6, 7], [8, 12], [11, 7], [14, 4]], [[0, 0], [3, 4], [6, 7], [8, 9], [11, 7], [14, 2]]],
  seven: [[[0, 0], [3, 0], [6, 4], [8, 7], [10, 10], [12, 7], [14, 4]], [[0, 12], [2, 11], [4, 10], [6, 9], [8, 7], [11, 4], [14, 2]]],
};
/** The tune children tease each other with, [step, note, steps long]. That is Sore Loser in six notes. */
const TEASE = [[0, 72, 1.6], [2, 72, 1.6], [4, 69, 2.6], [7, 74, 1], [8, 72, 3], [12, 69, 3]];
const TUNES: Partial<Record<Part, number[][][]>> = {
  cheeky: [[[0, 74, 2.5], [3, 77, 2.5], [6, 74, 1.7], [8, 70, 4]], [[0, 76, 2.5], [3, 79, 2.5], [6, 76, 1.7], [8, 72, 4]], TEASE, [], [[0, 74, 2.5], [3, 77, 2.5], [6, 74, 1.7], [8, 70, 4]],
    [[0, 76, 2.5], [3, 79, 2.5], [6, 82, 1.7], [8, 79, 5]], [[0, 81, 3.5], [4, 79, 1.7], [6, 76, 1.7], [8, 73, 3.5], [12, 76, 3.5]], [[0, 81, 1.6], [2, 80, 1.6], [4, 79, 1.6], [6, 78, 1.6], [8, 77, 1.6], [10, 76, 1.6], [12, 73, 3.5]]],
  hero: [[[0, 74, 5.5], [6, 76, 1.7], [8, 77, 7.5]], [[0, 77, 5.5], [6, 76, 1.7], [8, 74, 7.5]], [[0, 72, 5.5], [6, 74, 1.7], [8, 69, 7.5]], [[0, 67, 3.7], [4, 72, 3.7], [8, 76, 7.5]],
    [[0, 70, 3.7], [4, 74, 3.7], [8, 79, 7.5]], [[0, 77, 5.5], [6, 79, 1.7], [8, 77, 3.7], [12, 74, 3.7]], [[0, 76, 3.7], [4, 73, 3.7], [8, 69, 3.7], [12, 73, 3.7]], [[0, 76, 15]]],
};
/** How loud each layer is when it plays with everything it has. */
const LEVEL = { pizz: 0.5, snaps: 0.5, shaker: 0.26, beat: 0.5, hats: 0.45, clav: 0.45, growl: 0.36, brass: 0.36, strings: 0.4, choir: 0.45, war: 0.3, lead: 0.33, marimba: 0.36, pad: 0.16, fill: 0.3 };
export type Layer = keyof typeof LEVEL;
export const LAYERS = Object.keys(LEVEL) as Layer[];
/** Who plays at which heat, from 0 to 1. */
const BAND: Partial<Record<Layer, (h: number) => number>> = {
  pizz: (h) => 1 - 0.75 * join(h, 0.42, 0.62), snaps: (h) => 1 - join(h, 0.4, 0.6), shaker: () => 1, lead: () => 1, fill: () => 1,
  beat: (h) => join(h, 0.1, 0.22), hats: (h) => join(h, 0.2, 0.36), clav: (h) => join(h, 0.26, 0.4) * (1 - 0.4 * join(h, 0.75, 0.95)),
  growl: (h) => join(h, 0.42, 0.56), brass: (h) => join(h, 0.52, 0.66), strings: (h) => join(h, 0.6, 0.76), choir: (h) => join(h, 0.7, 0.86), war: (h) => join(h, 0.78, 0.94),
};
/** For the menu and the card pick: only soft wood, the plucked bass and a little air. */
const CALM: Partial<Record<Layer, number>> = { pizz: 0.8, snaps: 0.55, shaker: 0.4, marimba: 1, pad: 1 };
/** Which parts follow each other, and how many bars a pause lasts. The wilder, the fewer and shorter the pauses. */
const FORMS: { upTo: number; parts: Part[]; rest: number }[] = [
  { upTo: 0.35, parts: ['sneak', 'rest', 'cheeky', 'rest', 'sneak', 'rest'], rest: 4 },
  { upTo: 0.72, parts: ['sneak', 'cheeky', 'rest', 'sneak', 'hero', 'rest'], rest: 4 },
  { upTo: 9, parts: ['hero', 'cheeky', 'hero', 'rest'], rest: 2 },
];
const CALM_FORM = { parts: ['cheeky', 'cheeky', 'rest'] as Part[], rest: 4 };

/**
 * A small band that looks at the heat of the match at every bar line and decides who plays. It only plans notes, so it also
 * runs in Node.
 */
export class Band {
  /** What the game wants. Counts from the next bar on. */
  mood: Mood = 'calm';
  want = 0;
  /** Half tones that everything is higher, also the effects that have a pitch. */
  key = 0;
  heat = 0;
  part: Part = 'rest';
  bar = 0; // of this part
  /** Seconds of one step, 16 are a bar. */
  len = 0.13;
  next = 0;
  private step = 0;
  private playing: Mood | null = null;
  private rising = false; // the bar before match point
  private left = 0; // bars until the next part
  private count = 0;
  private swing = 0;
  private chord = CHORDS.Dm;
  private riff = 0;
  private beatKind = 0;
  private amount = {} as Record<Layer, number>;
  private r = dice(42);
  private stage: Stage;
  constructor(stage: Stage) { this.stage = stage; }

  /** Plans everything until then. When the page was asleep or stuck, it goes on now and does not catch up. */
  run(now: number, until: number): void {
    if (this.next < now) {
      if (now - this.next > 16 * this.len) { this.next = now; this.step = 0; }
      else { const missed = Math.ceil((now - this.next) / this.len); for (let i = 0; i < missed; i++) this.advance(false); }
    }
    while (this.next < until) this.advance(true);
  }
  /** The next beat line at or after this time. */
  beat(t: number): number {
    const beat = this.len * 4, line = this.next - (this.step % 4) * this.len;
    return line + Math.ceil((t - line) / beat) * beat;
  }

  private advance(play: boolean): void {
    if (this.step === 0) this.newBar(this.next);
    if (play && this.part !== 'rest') this.plan(this.step, this.next + (this.step % 2 ? this.swing * this.len : 0));
    this.next += this.len;
    this.step = (this.step + 1) % 16;
  }

  private newBar(t: number): void {
    const before = this.heat, was = this.playing, calm = this.mood === 'calm', h = this.heat = clamp(this.mood === 'point' ? Math.max(this.want, 0.85) : this.want, 0, 1);
    this.bar++;
    let lift = false;
    if (this.mood === 'point' && was !== 'point' && !this.rising) {
      // One bar of warning, then everything goes up a whole tone. An old trick, so it is funny and works.
      this.rising = true;
      if (was !== 'fight') { this.part = 'rest'; this.bar = 0; }
      this.left = 1;
    } else if (this.mood !== was || this.left <= 0) {
      lift = this.rising && this.mood === 'point';
      this.rising = false;
      this.playing = this.mood;
      this.key = this.mood === 'point' ? 2 : 0;
      const form = calm ? CALM_FORM : FORMS.find((f) => h < f.upTo)!;
      do this.part = form.parts[this.count++ % form.parts.length]; while (this.mood !== was && this.part === 'rest'); // never starts with a pause
      if (lift) this.part = 'hero';
      this.left = this.part === 'rest' ? form.rest : 8;
      this.bar = 0;
    }
    this.left--;
    this.len = 60 / (calm ? 104 : 108 + 34 * h) / 4;
    this.swing = calm ? 0.24 : 0.26 * (1 - join(h, 0.45, 0.8));
    this.chord = CHORDS[PARTS[this.part][this.bar % PARTS[this.part].length]];
    this.riff = Math.floor(this.r() * 3);
    this.beatKind = Math.floor(this.r() * 3);
    const layers = {} as Record<Layer, number>;
    for (const name of LAYERS) {
      this.amount[name] = this.part === 'rest' && name !== 'fill' ? 0 : calm ? CALM[name] ?? 0 : BAND[name]?.(h) ?? 0;
      layers[name] = this.amount[name] * LEVEL[name] * (calm ? 1 : 0.8 - 0.15 * h); // fights are loud enough by themselves
    }
    this.stage.bar(t, layers, calm);
    if (!calm && this.part !== 'rest' && (lift || (this.bar === 0 && h > 0.4) || h - before > 0.25)) this.drum('crash', t, 0.4 + 0.3 * h, 0.25, 1, 'fill');
    if (this.rising) { const end = t + 16 * this.len, from = Math.max(t, end - 2); this.drum('riser', from, 0.8, 0, 1, 'fill', 2 - (end - from)); }
  }

  private drum(name: DrumName, t: number, gain: number, pan = 0, speed = 1, layer: Layer = 'beat', skip = 0): void {
    this.stage.note({ id: drumId(name, Math.floor(this.r() * DRUMS[name].versions)), layer, t, gain, speed, pan, skip });
  }
  private tone(layer: Layer, name: ToneName, note: number, t: number, steps: number, gain: number, pan = 0): void {
    if (this.amount[layer] < 0.02) return;
    this.stage.note({ ...toneId(name, note + this.key), layer, t, gain: gain * (0.92 + this.r() * 0.16), pan, sec: steps * this.len });
  }

  private plan(s: number, t: number): void {
    const { chord, amount: a, r, heat: h, bar: b, part } = this, calm = this.playing === 'calm', last = b === 7, tease = part === 'sneak' && b === 3;
    // Bass
    const riffs = RIFFS[chord.kind], riff = riffs[this.riff % riffs.length];
    if (!(tease && s > 0 && h < 0.4)) for (const [at, n] of riff) if (at === s) this.tone('pizz', 'pizz', chord.bass + n, t, 2.4, at ? 0.85 : 1);
    if (a.growl > 0.02) {
      const fast = h > 0.8, low = chord.bass > 40 ? chord.bass - 12 : chord.bass, up = fast ? s % 4 === 3 : s === 3 || s === 11;
      if (fast ? s % 4 !== 1 : [0, 2, 3, 6, 8, 10, 11, 14].includes(s)) this.tone('growl', 'growl', low + (up ? 12 : 0), t, fast ? 0.9 : 1.3, s % 4 ? 0.75 : 1);
    }
    // Wood and air
    if (s % 8 === 4 && a.snaps) this.drum('snap', t, 1, 0.15, 1, 'snaps');
    if (s % 2 === 0 || r() < 0.15) this.drum('shaker', t, s % 4 === 2 ? 1 : 0.5, -0.4, 1, 'shaker');
    // Drums
    if (a.beat > 0.02) {
      const war = h > 0.84, fill = last && s >= (h > 0.6 ? 8 : 12);
      const kicks = war ? [0, 2, 4, 6, 8, 10, 11, 12, 14, 15] : h > 0.55 ? [0, 4, 8, 12, 14] : [[0, 7, 10], [0, 6, 10], [0, 3, 10]][this.beatKind];
      if (kicks.includes(s) && !(fill && s % 4)) { this.drum('kick', t, s % 4 === 0 ? 0.85 : war ? 0.4 : 0.7); if (s % 4 === 0) this.stage.pump(t, 0.12 + 0.3 * h); }
      if (s === 4 || s === 12) { this.drum('snare', t, 1, 0.05); if (h > 0.35) this.drum('clap', t, 0.6, -0.1); }
      else if (fill) { if (h > 0.6 || s !== 13) this.drum(h > 0.6 && s % 4 > 1 ? 'tom' : 'snare', t, 0.3 + 0.03 * s, (s - 11) / 8, 1.25 - (s - 8) * 0.05); }
      else if ((s === 9 || s === 15) && r() < 0.4) this.drum('snare', t, 0.14, 0.1);
      if (a.hats > 0.02) { if (h > 0.8 || s % 2 === 0) this.drum('hat', t, s % 4 === 0 ? 0.8 : s % 2 ? 0.35 : 1, 0.3, 1, 'hats'); if (h > 0.58 && s % 4 === 2) this.drum('open', t, 0.5, 0.3, 1, 'hats'); }
      if (a.war > 0.02 && [0, 6, 10, 12].includes(s)) this.drum('tom', t, s ? 0.6 : 1, s % 4 ? 0.3 : -0.3, s === 10 ? 1.2 : 0.85, 'war');
    }
    // Between the beats
    const off = this.beatKind === 0 ? [2, 6, 10, 14] : this.beatKind === 1 ? [3, 6, 11, 14] : [2, 5, 10, 13];
    if (off.includes(s)) chord.mid.forEach((m, i) => this.tone('clav', 'clav', m + (s > 8 && i === 0 ? 12 : 0), t + i * 0.004, 1.1, 0.6, -0.35));
    const wide = (m: number): number => (m % 3) - 1;
    if (a.brass > 0.02) {
      if (part === 'hero') { if (s === 0) for (const m of [chord.bass, chord.bass + 12, ...chord.mid]) this.tone('brass', 'brass', m < 36 ? m + 12 : m, t, 13, 0.4, wide(m) * 0.5); }
      else if (part === 'cheeky' ? s === 0 || s === 6 : (b % 2 === 1 && (s === 10 || s === 13)) || (b === 0 && s === 0)) for (const m of [chord.bass + 12, ...chord.mid]) this.tone('brass', 'brass', m, t, s === 13 ? 2.4 : 1.4, 0.55, wide(m) * 0.5);
    }
    if (a.strings > 0.02) { const up = [0, 1, 2, 1, 0, 2, 1, 2][s % 8]; this.tone('strings', 'strings', chord.mid[up] + 12 + (s % 8 > 4 ? 12 : 0), t, 1.4, s % 4 ? 0.7 : 1, 0.35); }
    if (s === 0) for (const m of chord.mid) this.tone('choir', 'choir', m, t, 15, 0.42, wide(m) * 0.6);
    // The tune. Rests are part of it: below half heat it only comes once in eight bars of sneaking.
    const tune = calm ? [] : tease || (part === 'sneak' && b === 6 && h > 0.5) ? TEASE : TUNES[part]?.[b] ?? [];
    const who: [ToneName, number, number][] = h < 0.3 ? [['whistle', 12, 0.45]] : h < 0.55 ? [['kazoo', 0, 1]] : h < 0.78 ? [['brass', 0, 0.95], ['kazoo', 12, 0.35]] : [['brass', 0, 0.9], ['brass', -12, 0.55], ['choir', 0, 0.85], ['strings', 12, 0.4]];
    for (const [at, m, long] of tune) if (at === s) for (const [name, up, g] of who) if (m + up < 95) this.tone('lead', name, m + up, t, long, g, name === 'kazoo' ? 0.15 : name === 'choir' ? -0.2 : 0);
    if (calm) {
      if ([0, 3, 6, 10, 12].includes(s) && r() < 0.8) this.tone('marimba', 'marimba', chord.mid[Math.floor(r() * 3)] + (r() < 0.5 ? 12 : 0), t, 6, 0.6 + r() * 0.3, r() - 0.5);
      if (s === 0) for (const m of chord.mid) this.tone('pad', 'choir', m, t, 15, 0.6, wide(m) * 0.6);
    }
  }
}
