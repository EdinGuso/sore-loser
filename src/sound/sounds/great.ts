// The great moments, over the music: epic and legendary cards, and the end of a round or a match.
import { empty, paste, SR } from '../dsp.ts';
import { BRIGHT, DARK } from '../instruments.ts';
import { cut, tune, thump } from './kit.ts';
import type { Recipe } from './kit.ts';

/** "Na-na na-na boo boo", as a fanfare: [note, when, how long]. */
const TEASE = [[72, 0, 0.13], [72, 0.15, 0.13], [69, 0.3, 0.25], [74, 0.52, 0.09], [72, 0.6, 0.26], [77, 0.9, 0.7]];

export const GREAT_SOUNDS = {
  // Over the music.
  /** An epic card is on the table. */
  epic: { versions: 1, rate: DARK, sec: 1.8, end: 0.3, make(out, _, play) {
    for (const [i, m] of [62, 65, 69, 74].entries()) { paste(out, cut(play('choir', m), 1.4, 0.8), i * 0.05, 0.3); paste(out, play('marimba', m + 12), i * 0.05, 0.3); }
  } },
  /** 0.6 s of silence being sucked in, then the sky opens. The hit is at 0.6 s. */
  legendary: { versions: 1, rate: BRIGHT, sec: 3.4, wide: true, drive: 1.1, end: 0.8, make(sides, r, play, drum) {
    const at = 0.6, low = empty(3.4);
    paste(sides, drum('riser').map((d) => d.subarray(d.length - Math.round(0.58 * SR))), 0, 0.25);
    thump(low, at, 1.2, 0.48, 40, 95, 0.11, 0.3);
    paste(sides, [low], 0, 0.75);
    // Three chords, each one step up. Every hero in every game got something this way.
    const chords: [number[], number, number][] = [[[37, 49, 56, 61, 65], at, 0.23], [[39, 51, 58, 63, 67], at + 0.25, 0.23], [[41, 53, 60, 65, 69, 72, 77], at + 0.5, 1.25]];
    chords.forEach(([notes, t, len], k) => {
      const last = k === 2;
      if (last) paste(sides, drum('crash'), t, 0.2);
      paste(sides, drum('tom'), t, 0.36, 0, 0.9 + k * 0.1);
      paste(sides, drum('kick'), t, 0.3);
      notes.forEach((m, i) => { paste(sides, cut(play('brass', m), len, last ? 0.4 : 0.035), t, 0.24, i % 2 ? 0.5 : -0.5); if (m > 50) paste(sides, cut(play('choir', m), last ? 2.1 : len, last ? 1 : 0.035), t, 0.22, i % 2 ? -0.5 : 0.5); });
    });
    for (let i = 0; i < 16; i++) paste(sides, play('bell', 65 + [0, 4, 7, 9][i % 4] + 12 * (i >> 2)), at + 0.5 + i * 0.045, 0.12 - i * 0.004, Math.sin(i));
    for (let i = 0; i < 8; i++) paste(sides, play('bell', 81 + [0, 3, 8, 12, 15][Math.floor(r() * 5)]), at + 1.2 + r() * 0.9, 0.04 * r(), r() * 2 - 1);
  } },
  /** Won a round: the teasing tune, only this time it is yours. */
  roundWon: { versions: 1, rate: DARK, sec: 1.7, drive: 1.3, end: 0.2, make(out, _, play, drum) {
    TEASE.forEach(([m, t, len], i) => { for (const [d, g] of [[0, 0.5], [-12, 0.3]]) paste(out, cut(play('brass', m + d), len), t, g); paste(out, play('marimba', m + 12 > 87 ? m : m + 12), t, 0.3); paste(out, drum(i % 2 ? 'snare' : 'kick'), t, 0.25); });
  } },
  /** Lost a round: "wah, wahh". */
  roundLost: { versions: 1, rate: DARK, sec: 1.4, drive: 1.2, end: 0.15, make(out, _, play) { tune(out, play, 'horn', [[60, 0, 0.3], [57, 0.34, 0.95]], 0.7); tune(out, play, 'horn', [[60, 0, 0.3], [57, 0.34, 0.95]], 0.4, 0, -12); } },
  won: { versions: 1, rate: BRIGHT, sec: 3, wide: true, drive: 1.6, end: 0.4, make(sides, _, play, drum) {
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
  } },
  /** The horn of shame, and then somebody whistles. */
  lost: { versions: 1, rate: DARK, sec: 3.6, drive: 1.3, end: 0.05, make(out, _, play) {
    const sad = [[62, 0, 0.3], [61, 0.34, 0.3], [60, 0.68, 0.3], [59, 1.02, 1.05]];
    tune(out, play, 'horn', sad, 0.75);
    tune(out, play, 'horn', sad, 0.4, 0, -12);
    tune(out, play, 'whistle', [[84, 2.1, 0.13], [84, 2.27, 0.13], [81, 2.44, 0.22], [86, 2.7, 0.1], [84, 2.82, 0.28], [81, 3.15, 0.36]], 0.13);
  } },
} satisfies Record<string, Recipe>;
