// The list of all arenas in the order of the messages, and which of them, in which version, fit to a match. The arenas themselves are in the files beside it, by theme.
import { MOVE } from '../config.ts';
import type { Box } from '../math.ts';
import type { Pad, Arena, Layout } from './kit.ts';
import { PLAIN_ARENAS } from './plain.ts';
import { TRICKS_ARENAS } from './tricks.ts';
import { HOME_ARENAS } from './home.ts';
import { KITCHEN_ARENAS } from './kitchen.ts';
import { TOYS_ARENAS } from './toys.ts';
import { SHOWS_ARENAS } from './shows.ts';
import { TOWN_ARENAS } from './town.ts';
import { WATER_ARENAS } from './water.ts';
export type { Area, Pad, Belt, Zone, Sheet, Layout, Arena } from './kit.ts';

/** The same in every arena, so that everybody knows it at once. */
export const ICE = '#1b4264';
/** How high a pad throws, about. */
export const padHeight = (p: Pad): number => (p.up * p.up) / (2 * MOVE.gravity);

/** The place of each arena in ARENAS. It is in messages and recordings, so a new one gets the next number. The type-check names one that is missing here. */
export const PLACES: Record<ArenaName, number> = {
  Crossing: 0,
  Ring: 1,
  Lanes: 2,
  Shoebox: 3,
  Springs: 4,
  Ferry: 5,
  'Glass House': 6,
  'Night Shift': 7,
  'Moon Garden': 8,
  Gatehouse: 9,
  Pistons: 10,
  'Two Castles': 11,
  'Market Day': 12,
  'Lemon Jelly': 13,
  'Thin Ice': 14,
  Pinball: 15,
  'Ski Lift': 16,
  Treehouse: 17,
  Pyramid: 18,
  'Slap Shot': 19,
  Occupied: 20,
  'Doll Shop': 21,
  'Last Bus': 22,
  Chessboard: 23,
  'Dirty Dishes': 24,
  Baguette: 25,
  'The Archive': 26,
  Checkout: 27,
  Overpacked: 28,
  'Bad Neighbours': 29,
  'Say Aaah': 30,
  'Pop-up Book': 31,
  Plughole: 32,
  'Kitchen Scales': 33,
  Hourglass: 34,
  'Going Up': 35,
  Cheese: 36,
  'Big Numbers': 37,
  'The Cat': 38,
  Waffle: 39,
  'Under the Bed': 40,
  'Squeeze Box': 41,
  'Sock Drawer': 42,
  'Snack Machine': 43,
  'Laundry Day': 44,
  'The Carpet Is Lava': 45,
  'Flamingo Crossing': 46,
  'The Wave': 47,
  'Stuck Again': 48,
  'Who Ate the Middle?': 49,
  'Domino Effect': 50,
  'Flying Trapeze': 51,
  'Walk the Plank': 52,
  'Belly Flop': 53,
};
const ALL = [...PLAIN_ARENAS, ...TRICKS_ARENAS, ...HOME_ARENAS, ...KITCHEN_ARENAS, ...TOYS_ARENAS, ...SHOWS_ARENAS, ...TOWN_ARENAS, ...WATER_ARENAS];
export type ArenaName = (typeof ALL)[number]['name'];
/**
 * Every box with all of its fields in the same order, also those that it does not have. Then all of them are of one kind for the computer, and it finds
 * min and max at the same place. They are written in 12 ways in the lists, and with those a bullet took a quarter longer. The type-check names a field that is missing here.
 */
const even = ({ min, max, kind, move, ice, glass, bouncy, skin, seen, src }: Box): Box => ({ min, max, kind, move, ice, glass, bouncy, skin, seen, src } satisfies { [K in keyof Required<Box>]: Box[K] });
const evened = <T extends Layout>(a: T): T => ({ ...a, boxes: a.boxes.map(even) });
export const ARENAS: Arena[] = ALL.sort((a, b) => PLACES[a.name] - PLACES[b.name]).map((a: Arena) => ({ ...evened(a), ...(a.large && { large: evened(a.large) }) }));

/** Scores that stand for all others in the checks: the start, the least ground, usual ones, and what comes after 9. */
export const SCORES: [number, number][] = [[0, 0], [1, 1], [2, 1], [4, 7], [8, 8], [9, 9], [10, 12]];
/** The largest team that plays in the small version of an arena with two. */
export const SMALL = 2;
const versions = new WeakMap<Arena, Arena[]>();
const scored = new WeakMap<Arena, Map<number, Arena>>();
/** The version of an arena for this score. The same object for the same digits, because ways and pictures are kept by it. */
export function scoreOf(a: Arena, first: number, second: number): Arena {
  if (!a.score) return a;
  let all = scored.get(a);
  if (!all) scored.set(a, all = new Map());
  const x = Math.max(0, first) % 10, y = Math.max(0, second) % 10;
  let one = all.get(x * 10 + y);
  if (!one) { const { score, ...rest } = a; all.set(x * 10 + y, one = { ...rest, ...evened(score(x, y)) }); }
  return one;
}
/** The one or two versions of an arena, each with the teams it is made for, or those for SCORES. Always the same objects. */
export function layouts(a: Arena): Arena[] {
  let all = versions.get(a);
  if (!all) {
    const { large, ...small } = a, { name, text, fits: [least, most], palette } = a;
    all = large ? [{ ...small, fits: [least, SMALL] }, { name, text, palette, fits: [SMALL + 1, most], ...large }] : a.score ? SCORES.map(([x, y]) => scoreOf(a, x, y)) : [a];
    versions.set(a, all);
  }
  return all;
}
/** The version of an arena that teams of this size play in, at this score. The same object every time. */
export function layoutOf(a: Arena, size: number, score = [0, 0]): Arena {
  if (a.score) return scoreOf(a, score[0], score[1]);
  const all = layouts(a);
  return (size > SMALL && all[1]) || all[0];
}

export const fits = (a: Arena, size: number): boolean => size >= a.fits[0] && size <= a.fits[1];
/**
 * The arenas that teams of this size play in, as places in ARENAS: from the chosen ones those that are made for them.
 * If none is, all chosen ones, because every arena works with every size. chosen: names, empty for all.
 */
export function arenasFor(size: number, chosen: string[] = []): number[] {
  const from = ARENAS.flatMap(({ name }, i) => (!chosen.length || chosen.includes(name) ? [i] : [])), fit = from.filter((i) => fits(ARENAS[i], size));
  return fit.length ? fit : from;
}
