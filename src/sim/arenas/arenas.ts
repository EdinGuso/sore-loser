import { MOVE } from '../config.ts';
import { cos, sin, v3 } from '../math.ts';
import type { Box, V3 } from '../math.ts';

/** glow, accent and field should be three clearly different colours. None may be close to the players' orange or blue. */
interface Palette {
  sky: string; low: string; body: string; top: string; cover: string; glow: string; accent: string; field: string;
  /** For arenas with blocks in several colours, which take turns. */
  covers?: string[];
  /** A low sun of this colour instead of the planet. It also lights everything. */
  sun?: string;
  /** The energy field looks like a carpet of lava. */
  lava?: true;
}
/** The same in every arena, so that everybody knows it at once. */
export const ICE = '#1b4264';
/** A rectangle on the ground at height y, given by its centre and size. */
export interface Area { x: number; y: number; z: number; w: number; d: number }
/** Throws everyone who steps on it straight up with this speed. */
export interface Pad extends Area { up: number }
/** Carries everyone who stands on it along with this speed. All belts of an arena are equally fast. */
export interface Belt extends Area { vx: number; vz: number }
/** A space in which players, not bullets, fall more slowly. It ends well above the energy field, or its bounce would throw them out of sight. */
export interface Zone { min: V3; max: V3; gravity: number }
/** How high a pad throws, about. */
export const padHeight = (p: Pad): number => (p.up * p.up) / (2 * MOVE.gravity);

/** A sheet that hangs from a line along x or z, given by its middle and its width. It stops eyes, but neither bullets nor bodies. */
export interface Sheet { x: number; z: number; w: number; along: 'x' | 'z' }

/** Everything in an arena that the rules need. */
export interface Layout {
  boxes: Box[];
  /** Four places for each team, also when it is made for fewer. */
  spawns: [V3[], V3[]];
  pads?: Pad[]; belts?: Belt[]; zones?: Zone[]; sheets?: Sheet[];
}

/** All arenas but Ring are the same after half a turn, so both sides are equal. */
export interface Arena extends Layout {
  name: string;
  /** For people who choose an arena. Shorter than 45 letters when nothing special happens there, because then the introduction shows it. */
  text: string;
  /** The smallest and the largest team it is made for. */
  fits: [number, number];
  palette: Palette;
  /** What stands there instead for teams with more than SMALL players. fits is for both versions together. */
  large?: Layout;
  /** What stands there instead when the teams have won so many rounds before the fight. Only the last digits count. */
  score?: (first: number, second: number) => Layout;
}

/** Platform given by its centre, the height of its top and its size. */
const floor = (x: number, top: number, z: number, w: number, d: number, h = 1.4): Box => ({
  min: v3(x - w / 2, top - h, z - d / 2), max: v3(x + w / 2, top, z + d / 2), kind: 'floor',
});
/** Block standing on a surface at height base. */
const cover = (x: number, base: number, z: number, w: number, h: number, d: number): Box => ({
  min: v3(x - w / 2, base, z - d / 2), max: v3(x + w / 2, base + h, z + d / 2), kind: 'cover',
});

/** 50 health are two normal bullets. */
const glass = (b: Box): Box => ({ ...b, glass: 50 });

const ice = (b: Box): Box => ({ ...b, ice: true });
const bouncy = (b: Box): Box => ({ ...b, bouncy: true });
const skin = (name: string, b: Box): Box => ({ ...b, skin: name });
/** Around a closed room. So high that nothing throws anybody over it, see MOVE.ceiling and roomNear in match.ts. */
const wall = (x: number, z: number, w: number, d: number): Box => ({ ...cover(x, -1.4, z, w, 120, d), skin: 'wall' });

/** The roof of a closed room, above its walls. So thick that nobody gets on top of it. */
const roof = (y: number, w: number, d: number): Box => cover(0, y, 0, w, 118.6 - y, d);

const move = (b: Box, x: number, y: number, z: number, period: number, phase = 0, rest = 0.1): Box => ({ ...b, move: { x, y, z, period, phase, rest } });

/** The box and the same after half a turn. */
const pair = (b: Box): Box[] => [b, {
  ...b, min: v3(-b.max.x, b.min.y, -b.max.z), max: v3(-b.min.x, b.max.y, -b.min.z),
  ...(b.move && { move: { ...b.move, x: 0 - b.move.x, z: 0 - b.move.z } }),
}];

const pads = (x: number, y: number, z: number, up: number, w = 2): Pad[] => [{ x, y, z, w, d: w, up }, { x: -x, y, z: -z, w, d: w, up }];

const belts = (x: number, y: number, z: number, w: number, d: number, vx: number, vz: number): Belt[] => [{ x, y, z, w, d, vx, vz }, { x: -x, y, z: -z, w, d, vx: -vx, vz: -vz }];

/** Places to start for up to four players of one team, and the same turned by 180 degrees for the other team. */
const spawns = (...p: [number, number, number][]): [V3[], V3[]] => [p.map(([x, y, z]) => v3(x, y, z)), p.map(([x, y, z]) => v3(0 - x, y, 0 - z))];

/**
 * The Cat: a hole in the table w wide and d deep, a plate that fills it, and a paw above. When the paw comes down, the plate goes down with it, so that there
 * are never less than 4.6 m between them, enough for the largest: whoever stands there is pushed below the table and not crushed. Two jumps lead out. The paw is 1.6 m smaller than the hole on every side,
 * so it touches nobody of normal size on the table, and beside the cake there is room for the largest. The plate lies deeper than the table, or it could not go up again past somebody who stands on both.
 */
const paw = (x: number, z: number, w: number, d: number): Box[] => {
  const down = (b: Box, y: number): Box[] => pair(move(b, 0, y, 0, 10, 0, 0.34));
  return [...down(skin('paw', cover(x, 5.5, z, w - 3.2, 2.8, d - 3.2)), -4.7), ...down(skin('paw', cover(x, 8.3, z, 2.4, 4.4, 2.4)), -4.7), ...down(skin('dish', floor(x, -0.4, z, w - 0.1, d - 0.1, 0.6)), -3.4)];
};
/** The table is thick, because its sides are the walls of the holes. */
const table = (x: number, z: number, w: number, d: number): Box => skin('cloth', floor(x, 0, z, w, d, 4.2));
const mug = (x: number, z: number): Box[] => pair(skin('mug', cover(x, 0, z, 2.4, 2.3, 2.4)));
const shaker = (x: number, z: number): Box[] => pair(skin('shaker', cover(x, 0, z, 1.5, 1.9, 1.5)));
const carton = (x: number, z: number, w = 1.6, d = 4): Box[] => pair(skin('carton', cover(x, 0, z, w, 2.6, d)));
const napkin = (x: number, top: number, z: number, w: number, d: number): Box[] => pair(skin('napkin', floor(x, top, z, w, d, top)));

/**
 * Big Numbers: three columns and five rows for each digit. Every digit has the right column in the rows 0, 2 and 4: there are the cover and the places to start.
 * X, Z: edges of the columns and rows. AT: the middle of a digit.
 */
const DIGITS = ['111101101101111', '001001001001001', '111001111100111', '111001111001111', '101101111001001', '111100111001111', '111100111101111', '111001001001001', '111101111101111', '111101111001111'];
const X = [-6, -2.2, 2.2, 6], Z = [1.6, 5.4, 9.7, 13.5, 17.8, 21.6], AT = 12.6;
function digit(n: number, at: number, name: string): Box[] {
  const row = (r: number): string => DIGITS[n].slice(r * 3, r * 3 + 3), out: Box[] = [];
  for (let r = 0; r < 5;) {
    let end = r + 1;
    while (end < 5 && row(end) === row(r)) end++; // the same bars again: one long one
    for (const run of row(r).matchAll(/1+/g)) {
      const [x0, x1] = [X[run.index], X[run.index + run[0].length]];
      out.push(skin(name, floor(at + (x0 + x1) / 2, 0, (Z[r] + Z[end]) / 2, x1 - x0, Z[end] - Z[r], 1.8)));
    }
    r = end;
  }
  // Like the dark parts of a scoreboard: what is missing in the rows 0, 2 and 4 is there, but lower. So there is always a way.
  for (const r of [0, 2, 4]) for (const run of row(r).matchAll(/0+/g)) {
    const [x0, x1] = [X[run.index], X[run.index + run[0].length]];
    out.push(floor(at + (x0 + x1) / 2, -0.8, (Z[r] + Z[r + 1]) / 2, x1 - x0 - 0.6, 3.2, 1));
  }
  return out;
}
/** The score, once for each side. */
const numbers = (first: number, second: number): Layout => ({
  boxes: [
    ...[
      ...digit(first, -AT, 'first'), ...digit(second, AT, 'second'),
      ...[-AT, AT].flatMap((at) => [cover(at + 4.1, 0, 18.4, 2.9, 1.5, 0.9), cover(at + 3.2, 0, 10.9, 1.4, 1.5, 1.6), cover(at + 5, 0, 2.7, 1.4, 2.2, 1.6)]),
      skin('dot', floor(0, 1, 7.6, 4, 4, 1.8)), skin('dot', floor(0, 1, 15.6, 4, 4, 1.8)), cover(0, 1, 15.6, 1.6, 1.5, 1.6),
    ].flatMap(pair),
    floor(0, 2.4, 0, 6, 4.4, 2.6), skin('trophy', cover(0, 2.4, 0, 1.5, 2.2, 1.5)),
  ],
  pads: pads(0, 1, 7.6, 15),
  spawns: spawns(...[-AT, AT].flatMap((at): [number, number, number][] => [[at + 4.1, 0, 20.4], [at + 3.2, 0, 12.7]])),
});

/** The Carpet Is Lava: furniture that stands in the energy field, given by its top. Nobody gets below it. */
const stand = (name: string, x: number, top: number, z: number, w: number, d: number): Box => skin(name, floor(x, top, z, w, d, top + 9.2));
/** Its back is towards the middle and hides the places to start: nobody on the seat sees over it. */
const couch = (x: number, long: number): Box[] => [stand('couch', x, -2.2, 0, 5.6, long), stand('backrest', x + 3.4, -0.6, 0, 1.2, long), ...[-1, 1].map((s) => stand('armrest', x + 0.6, -1, s * (long / 2 + 0.7), 6.8, 1.4))].flatMap(pair);
const easy = (x: number, z: number, s: number): Box[] => [stand('easy', x, -2.4, z, s, s), stand('easy', x, -0.2, z - s / 2 - 0.6, s, 1.2)].flatMap(pair);
const pillows = (x: number, z: number, w: number, d: number): Box[] => pair(stand('pillows', x, -4.4, z, w, d));
/** Nothing is nearer to its way than 3 m, the width of the largest player, but along its side. Or it would press somebody against that. */
const robot = (x: number, z: number, far: number, period: number): Box[] => pair(move(stand('robot', x, -4.6, z, 3, 3), far, 0, 0, period));

/** Who Ate the Middle?: the heights of the plate and of the four layers, one jump apart, and the top of the tall candles and of the last piece. */
const LAYERS = [-3, -1.1, 0.8, 2.7, 4.6], TALL = 6.5;
/** How many layers are left of each piece of 4 by 4 m, seen from above. Rows up to the one in the middle, the rest is the same after half a turn. The last piece is a box of its own. */
const cake = (...rows: string[]): Box[] => {
  const many = rows[0].length, half = (many - 1) / 2, last = rows.length - 1, at = (r: number, c: number): string => (r < last || (r === last && c < half) ? rows[r][c] : '0'), done = new Set<number>(), out: Box[] = [];
  rows.forEach((row, r) => [...row].forEach((_, c) => {
    const n = at(r, c), same = (y: number, x: number): boolean => at(y, x) === n && !done.has(y * many + x);
    if (n === '0' || !same(r, c)) return;
    let x = c + 1, z = r + 1;
    while (x < many && same(r, x)) x++;
    while (z <= last && Array.from({ length: x - c }, (_, i) => c + i).every((i) => same(z, i))) z++;
    for (let i = r; i < z; i++) for (let k = c; k < x; k++) done.add(i * many + k);
    out.push(...pair(skin('layers', floor(((c + x - 1) / 2 - half) * 4, LAYERS[+n], ((r + z - 1) / 2 - last) * 4, (x - c) * 4, (z - r) * 4, LAYERS[+n] - LAYERS[0]))));
  }));
  return [skin('cakeplate', floor(0, LAYERS[0], 0, many * 4, (2 * last + 1) * 4, 1.2)), ...out];
};
const lastPiece = (w: number): Box => skin('lastpiece', floor(0, TALL, 0, w, w, TALL - LAYERS[0]));
/** It stands on this layer and still reaches so high. */
const candle = (x: number, z: number, top: number, on = 0): Box[] => pair(skin('candle', floor(x, top, z, 2.4, 2.4, top - LAYERS[on])));
const wafer = (x: number, z: number, d: number): Box[] => pair(skin('wafer', cover(x, LAYERS[4], z, 0.8, 2.6, d)));
const chocolate = (x: number, z: number, on: number, w: number, d: number, h = 1.4): Box[] => pair(skin('chocolate', cover(x, LAYERS[on], z, w, h, d)));
const cherry = (x: number, z: number, on: number): Box[] => pair(skin('cherry', cover(x, LAYERS[on], z, 1.8, 1.6, 1.8)));

const ring = Array.from({ length: 6 }, (_, i) => {
  const a = (i / 6) * Math.PI * 2;
  return { x: cos(a) * 13, z: sin(a) * 13, top: i % 2 ? 2 : 0 };
});

/**
 * Occupied: stalls side by side with their backs to z = back, open towards positive z, and the same for the other side. shut: which ones have a door.
 * The toilets are lift pads. The doors are glass and end above the floor, so that feet show below and can be shot.
 */
function stalls(left: number, back: number, n: number, shut: number[]): { boxes: Box[]; pads: Pad[] } {
  const wide = 3.2, deep = 4.6, all = Array.from({ length: n }, (_, i) => left + (i + 0.5) * wide);
  return {
    boxes: all.flatMap((x, i) => [
      ...pair(skin('cistern', cover(x, 0, back + 0.3, 1.8, 1.5, 0.6))), ...pair(cover(x + wide / 2, 0, back + deep / 2, 0.4, 2.8, deep)),
      ...(shut.includes(i) ? pair(skin('door', glass(cover(x, 0.7, back + deep - 0.2, wide - 0.5, 1.9, 0.4)))) : []),
    ]),
    pads: all.flatMap((x) => pads(x, 0, back + 1.45, 15, 1.3)),
  };
}
/** A wash basin for both sides, with a mirror that stands on it. */
const basin = (x: number, z: number, w: number): Box[] => [...pair(skin('basin', cover(x, 0, z, w, 1.2, 1.3))), ...pair(skin('mirror', cover(x, 1.2, z, w, 1.3, 0.4)))];
/** Caution, wet floor. */
const sign = (x: number, z: number): Box[] => pair(skin('sign', glass(cover(x, 0, z, 0.8, 1.3, 0.5))));
const [NEAR, FAR, MIDDLE] = [stalls(-13, -8.5, 4, [0, 2]), stalls(-18, -12.5, 5, [1, 3]), stalls(-4.8, 0.2, 3, [1])];

/** Doll Shop: for the rules a doll is glass of the size of a player. The two sides get dolls of different teams, see dolls.ts. */
const dolls = (...at: [number, number, number][]): Box[] => at.flatMap(([x, y, z]) => pair(skin('doll', glass(cover(x, y, z, 1, 1.5, 1)))));
const gift = (x: number, y: number, z: number, s: number, h: number): Box => skin('gift', cover(x, y, z, s, h, s));

/** A bus that drives far metres along z and back, with a roof to ride on. tall: a higher one, with a step at its back that leads up. */
const bus = (x: number, z: number, long: number, far: number, period: number, tall = false): Box[] => {
  const top = tall ? 4.8 : 3.1;
  return [skin('bus', cover(x, 0, z, 3, top - 0.7, long)), floor(x, top, z, 3, long, 0.7), ...(tall ? [floor(x, 2.4, z - (long / 2 + 1.25) * Math.sign(far), 3, 2.5, 0.6)] : [])]
    .flatMap((b) => pair(move(b, 0, 0, far, period, 0, 0.11)));
};

/** Squares of the chessboard. They are wider than their column, so that neighbours in the next row touch: nobody has to jump. */
const SQUARE = { w: 4.4, d: 5.4, more: 1 };
/** The middle of a square of a board with so many columns and rows, both counted from 0. */
const square = (cols: number, rows: number) => (i: number, k: number): [number, number] => [(i - (cols - 1) / 2) * SQUARE.w, (k - (rows - 1) / 2) * SQUARE.d];
/** The dark squares. high: the top of one in the first half of the rows. */
function board(cols: number, rows: number, high: (i: number, k: number) => number = () => 0): Box[] {
  const at = square(cols, rows), all: Box[] = [];
  for (let k = 0; k < rows / 2; k++) for (let i = 0; i < cols; i++) if ((i + k) % 2) { const [x, z] = at(i, k), top = high(i, k); all.push(...pair(floor(x, top, z, SQUARE.w + SQUARE.more, SQUARE.d, 1.4 + top))); }
  return all;
}
const pawn = ([x, z]: [number, number], y = 0): Box[] => pair(skin('pawn', cover(x, y, z, 1.7, 2.1, 1.7)));
const queen = ([x, z]: [number, number], y = 0): Box[] => pair(skin('queen', cover(x, y, z, 2.2, 3.2, 2.2)));
/** A rook slides straight on, as rooks do, over squares and holes. */
const rook = ([x, z]: [number, number], wayX: number, wayZ: number, period: number): Box[] => pair(move(skin('rook', cover(x, 0.05, z, 2.6, 2.7, 2.6)), wayX, 0, wayZ, period, 0, 0.15));
const at8 = square(8, 6), at10 = square(10, 8);

/** A layer of plates that break: x for a plate, . for none. The rows have to read the same after half a turn. x: its middle. */
const plates = (top: number, size: number, rows: string[], x = 0): Box[] => rows.flatMap((row, k) => [...row].flatMap((c, i) => (c === 'x'
  ? [skin('plate', glass(floor(x + (i - (row.length - 1) / 2) * size, top, (k - (rows.length - 1) / 2) * size, size - 0.2, size - 0.2, 0.4)))] : [])));
/** What does not break and reaches through all layers: a pile of cups and a bottle. */
const cups = (x: number, z: number): Box[] => { const b = skin('cups', cover(x, 0, z, 2.8, 14.6, 2.8)); return x || z ? pair(b) : [b]; };
const bottle = (x: number, z: number): Box[] => pair(skin('bottle', cover(x, 0, z, 2, 14.6, 2)));
/** High ground that is left when the plates are gone. */
const pot = (x: number, z: number): Box[] => pair(skin('pot', floor(x, 5, z, 4.6, 4.6, 5)));

/** A piece of a baguette along x, or along z when it lies across. at: how far its middle is to the side. */
const loaf = (from: number, to: number, top: number, wide: number, at = 0, across = false): Box =>
  (across ? floor(at, top, (from + to) / 2, wide, to - from, 2.2) : floor((from + to) / 2, top, at, to - from, wide, 2.2));
const cheese = (...b: Parameters<typeof cover>): Box => skin('cheese', cover(...b));
const leaf = (...b: Parameters<typeof cover>): Box => skin('leaf', cover(...b));
const tomato = (x: number, y: number, z: number): Box => skin('tomato', cover(x, y, z, 2, 1.4, 2));

/** A tall shelf that slides sideways and back, along x or along z. x, z: the middle of its way. Even its narrowest aisle has room for the largest player. */
const shelf = (x: number, z: number, long: number, along: 'x' | 'z', phase: number): Box[] => {
  const thick = 1.4, high = 3.5, far = 2.3;
  return pair(along === 'x' ? move(skin('shelf', cover(x - far / 2, 0, z, thick, high, long)), far, 0, 0, 8, phase, 0.16) : move(skin('shelf', cover(x, 0, z - far / 2, long, high, thick)), 0, 0, far, 8, phase, 0.16));
};
const globe = (x: number, z: number): Box[] => pair(skin('globe', cover(x, 0, z, 1.8, 2.3, 1.8)));
const desk = (x: number, z: number, w = 3.4): Box[] => { const b = skin('desk', cover(x, 0, z, w, 1.4, 1.8)); return x || z ? pair(b) : [b]; };
/** A pile of old books. */
const pile = (x: number, z: number, h: number): Box[] => pair(skin('pile', cover(x, 0, z, 2, h, 1.6)));

/** One of the goods at the checkout, always on something that stands still: on a belt it would look wrong. */
const goods = (name: 'milk' | 'flakes' | 'tin' | 'pineapple', x: number, z: number): Box[] => {
  const [w, h, d] = { milk: [1.7, 2.7, 1.7], flakes: [2.6, 2.6, 0.9], tin: [1.8, 1.4, 1.8], pineapple: [1.9, 3, 1.9] }[name], b = skin(name, cover(x, 0, z, w, h, d));
  return x || z ? pair(b) : [b];
};
const till = (x: number, z: number): Box[] => [...pair(skin('counter', cover(x, 0, z, 3, 1.2, 1.4))), ...pair(skin('screen', cover(x + 0.6, 1.2, z, 1.2, 1.2, 0.5)))];
/** Sweets for those who wait. */
const sweets = (x: number, z: number): Box[] => pair(skin('sweets', cover(x, 0, z, 0.9, 2.5, 2.2)));
/**
 * A lane of belts along x, with plates that stand still from a to b. The other side gets one that runs the other way.
 * Its end goes on for 1.6 m beyond the floor, or it would let go of people as soon as their middle is over the edge, and they would stand there.
 */
const lane = (from: number, to: number, plates: [number, number][], z: number, wide: number, speed: number): Belt[] => [from, ...plates.map((p) => p[1])].flatMap((start, i) => {
  const end = plates[i]?.[0] ?? to, l = speed < 0 && start === from ? start - 1.6 : start, r = speed > 0 && end === to ? end + 1.6 : end;
  return belts((l + r) / 2, 0, z, r - l, wide, speed, 0);
});

/** The glass walls of a parcel on height y. n and m: how many panes along x and z. open, openZ: which ones are missing on the far and the left side, the others after half a turn. */
function parcel(x: number, y: number, z: number, w: number, d: number, n: number, m: number, open: number[] = [], openZ: number[] = []): Box[] {
  const one = (px: number, pz: number, a: number, b: number): Box => skin('parcel', glass(cover(px, y, pz, a, 2.8, b))), wide = w / n, deep = d / m, out: Box[] = [];
  for (const s of [-1, 1]) {
    for (let i = 0; i < n; i++) if (!open.includes(i)) out.push(one(x + s * ((i + 0.5) * wide - w / 2), z + (s * d) / 2, wide - 0.1, 0.4));
    for (let i = 0; i < m; i++) if (!openZ.includes(i)) out.push(one(x + (s * w) / 2, z + s * ((i + 0.5) * deep - d / 2), 0.4, deep - 0.5));
  }
  return out;
}
/** Its floor, with silk paper in it. */
const paper = (...b: Parameters<typeof floor>): Box => skin('paper', floor(...b));
/** What keeps things in a parcel from breaking, and what is left as cover when all glass is gone. */
const peanut = (x: number, y: number, z: number, along: 'x' | 'z' = 'x'): Box[] => pair(skin('peanut', along === 'x' ? cover(x, y, z, 2.8, 1.4, 1.4) : cover(x, y, z, 1.4, 1.4, 2.8)));
/** An angle of foam around a corner, open towards sx, sz. */
const angle = (x: number, y: number, z: number, sx: number, sz: number): Box[] => [...pair(skin('foam', cover(x, y, z, 0.8, 2.5, 0.8))), ...pair(skin('foam', cover(x + sx * 1.4, y, z, 2, 2.5, 0.8))), ...pair(skin('foam', cover(x, y, z + sz * 1.4, 0.8, 2.5, 2)))];

/** Bad Neighbours: furniture, and what else is needed for a quarrel. The street is at x = 0, on the right of the first house. Rooms are 3.4 m high. */
const sofa = (x: number, y: number, z: number): Box[] => pair(skin('sofa', cover(x, y, z, 1.7, 1.4, 3.4)));
const wardrobe = (x: number, y: number, z: number): Box[] => pair(skin('wardrobe', cover(x, y, z, 1, 2.6, 2.4)));
const fridge = (x: number, y: number, z: number): Box[] => pair(skin('fridge', cover(x, y, z, 1.5, 2.6, 1.5)));
const bath = (x: number, y: number, z: number): Box[] => pair(skin('bath', cover(x, y, z, 1.7, 1.3, 3.2)));
const speaker = (x: number, y: number, z: number): Box[] => pair(skin('speaker', cover(x, y, z, 1.5, 2.5, 1.9)));
const chimney = (x: number, y: number, z: number): Box[] => pair(skin('chimney', cover(x, y, z, 1.8, 2.4, 1.8)));
const pane = (x: number, y: number, z: number, wide: number): Box[] => pair(skin('window', glass(cover(x, y, z, 0.4, 3, wide))));
/** A wall of a house. It hides the back of the rooms from the other side of the street, so sooner or later somebody has to go over. */
const inner = (x: number, y: number, z: number, long: number): Box[] => pair(skin('house', cover(x, y, z, 0.4, 3.4, long)));
const plank = (y: number, z: number, long: number): Box[] => pair(skin('plank', floor(0, y, z, long, 1.6, 0.4)));
const gnome = (x: number, z: number): Box[] => pair(skin('gnome', cover(x, 0, z, 1.2, 1.9, 1.2)));
/** Both houses: near is half the street, rooms how deep they are, garden how deep the yard behind them is. That one is open to the sky: everybody starts there, and its lift pads are the stairs. */
const house = (near: number, rooms: number, garden: number, long: number): Box[] => {
  const mid = -near - rooms / 2, back = -near - rooms - garden / 2;
  return [
    ...pair(skin('lawn', floor(-near - (rooms + garden) / 2, 0, 0, rooms + garden, long, 1.2))), ...pair(floor(mid, 4, 0, rooms, long, 0.6)), ...pair(skin('tiles', floor(mid, 8, 0, rooms, long, 0.6))),
    ...pair(skin('fence', cover(back - garden / 2 - 0.25, -1.2, 0, 0.5, 4.2, long + 1))),
    ...[-1, 1].flatMap((s) => [...pair(skin('house', cover(mid, -1.2, s * (long / 2 + 0.25), rooms, 9.2, 0.5))), ...pair(skin('fence', cover(back, -1.2, s * (long / 2 + 0.25), garden, 4.2, 0.5)))]),
  ];
};

/**
 * Say Aaah: a closed room of this size with filled corners of size c. The first team starts at the throat, the second one at the lips, see jaws in props.ts.
 * The upper gums run along both long sides, one can stand on them.
 */
const mouth = (w: number, d: number, c: number, gum: number, deep: number): Box[] => [
  floor(0, 0, 0, w, d, 1.8), skin('palate', roof(11, w + 2, d + 2)), ...pair(skin('flesh', wall(0, -(d + 1) / 2, w + 2, 1))), ...pair(skin('flesh', wall(-(w + 1) / 2, 0, 1, d))),
  ...[-1, 1].flatMap((s) => pair(skin('cheek', wall(((c - w) / 2) * s, (c - d) / 2, c, c)))), ...pair(floor(0, 4.6, (deep - d) / 2, gum, deep, 1)),
];
/** Teeth in the upper jaw, side by side at the edge of its gum, which ends at z. They hang down and stand up a bit. */
const upper = (z: number, ...xs: number[]): Box[] => xs.flatMap((x) => pair(skin('tooth', cover(x, 3, z + 0.5, 2.3, 2.9, 1.1))));
/** Teeth in the lower jaw. kind: one of them is of gold, one has a hole. */
const lower = (z: number, xs: number[], h = 2.2, kind = 'tooth'): Box[] => xs.flatMap((x) => pair(skin(kind, cover(x, 0, z, 2.2, h, 1.7))));
/** In front of the starting places: tonsils on one side, front teeth on the other. */
const tonsils = (x: number, ...zs: number[]): Box[] => zs.flatMap((z) => pair(skin('tonsil', cover(x, 0, z, 2.3, 2.5, 2.9))));
const tongue = (w: number, h: number, d: number): Box => skin('tongue', bouncy(floor(0, h, 0, w, d, h)));

/**
 * Pop-up Book: one clock for everything, 8 s castle, 2 s turning, 8 s sea, 2 s turning. What folds down ends just below the page, h metres deeper than it stands.
 * No piece of the castle stands where one of the sea comes up, or somebody could be lifted from one onto the other.
 */
const fold = (h: number, castle: boolean, ...parts: Box[]): Box[] => parts.map((b) => {
  const deep = h + 0.1, at = castle ? b : { ...b, min: { ...b.min, y: b.min.y - deep }, max: { ...b.max, y: b.max.y - deep } };
  return move(at, 0, castle ? -deep : deep, 0, 20, 0, 0.4);
});
/** A tower with a stone on each corner. */
const tower = (x: number, z: number, h: number, s: number): Box[] => fold(h + 0.8, true, skin('tower', cover(x, 0, z, s, h, s)), ...[-1, 1].flatMap((a) => [-1, 1].map((b) => skin('stone', cover(x + (a * (s - 1.1)) / 2, h, z + (b * (s - 1.1)) / 2, 1.1, 0.8, 1.1)))));
const rampart = (x: number, z: number, w: number, h: number, d: number): Box[] => fold(h, true, skin('rampart', cover(x, 0, z, w, h, d)));
const wave = (x: number, z: number, d: number): Box[] => fold(1.7, false, skin('wave', cover(x, 0, z, 1.2, 1.7, d)));
/**
 * Plughole: the water in a bathtub of 2 X by 2 Z. It runs along both long sides, turns the corner at x, and goes from both ends into the
 * hole, which is 2 hole by 2 z wide. It reaches over the edge of the hole, or people would stop there, and turns only 1 m from the middle, or
 * they would pass beside it.
 */
const water = (X: number, Z: number, x: number, z: number, hole: number): Belt[] => [
  ...belts((x - X) / 2, 0, -(Z + z) / 2, X + x, Z - z, 5, 0), ...belts((X + x) / 2, 0, -(Z + 1) / 2, X - x, Z - 1, 0, 5), ...belts(-(X + hole - 1.4) / 2, 0, 0, X - hole + 1.4, 2 * z, 5, 0),
];
/** Its ground with the hole, and the rim around it. */
const tub = (X: number, Z: number, z: number, hole: number): Box[] => [
  ...pair(floor(0, 0, -(Z + z) / 2, 2 * X, Z - z, 1.8)), ...pair(floor(-(X + hole) / 2, 0, 0, X - hole, 2 * z, 1.8)),
  ...pair(skin('enamel', floor(-X - 1.5, 1.5, 0, 3, 2 * Z, 3.3))), ...pair(skin('enamel', floor(0, 1.5, -Z - 1.5, 2 * X + 6, 3, 3.3))),
];
/** A rubber duck to stand on. Its head hides one. */
const duck = (x: number, z: number): Box[] => [...pair(skin('floater', floor(x, 1.1, z, 4.6, 3, 1.1))), ...pair(skin('beak', cover(x - 1.3 * Math.sign(x), 1.1, z, 1.8, 1.9, 1.8)))];
const soap = (x: number, z: number, w: number, d: number): Box[] => pair(skin('soap', floor(x, 1.1, z, w, d, 1.1)));
const shampoo = (x: number, y: number, z: number, w: number, d: number): Box[] => pair(skin('shampoo', cover(x, y, z, w, 2.2, d)));
/** A tap on the rim, and its spout to stand on. */
const tap = (x: number, Z: number): Box[] => [...pair(skin('valves', cover(x, 1.5, -Z - 2, 3, 2, 1))), ...pair(skin('spout', floor(x, 4.1, -Z - 0.6, 1.8, 3.8, 0.6)))];

/** Kitchen Scales: two pans that hang on one beam, so when one goes up the other goes down. They are as deep as the way up from the middle, so nobody walks in below them. The beam leaves room for the largest player on top of what lies in a pan that is up. */
const PAN = { high: 5, middle: 2.5, beam: 12 };
/** The scales at z = -at, and the same for the other side. x: the middle of its pans, w, d: their size. on: what lies in the pan on the side of the first team, which starts high, and in the other one, given from its middle. */
const scales = (at: number, x: number, w: number, d: number, on: [(y: number) => Box[], (y: number) => Box[]]): Box[] => [
  ...pair(skin('dial', cover(0, PAN.middle, -at, 2, 3.4, 3))), ...pair(skin('beam', cover(0, PAN.middle + 3.4, -at, 0.8, PAN.beam - PAN.middle - 3.4, 0.8))), ...pair(skin('beam', floor(0, PAN.beam + 0.8, -at, 2 * x + w, 0.8, 0.8))),
  ...[-at, at].flatMap((z, i) => {
    const y = i ? 0 : PAN.high;
    return [skin('pan', floor(-x, y, z, w, d, 2.6)), ...on[i](y).map((b) => ({ ...b, min: v3(b.min.x - x, b.min.y, b.min.z + z), max: v3(b.max.x - x, b.max.y, b.max.z + z) }))]
      .flatMap((b) => pair(move(b, 0, i ? PAN.high : -PAN.high, 0, 13, 0, 0.24)));
  }),
];
/** The way between the two scales that always stays, from one team to the other. */
const bridge = (from: number, to: number): Box[] => pair(floor(-(from + to) / 2, PAN.middle, 0, to - from, 2, 0.8));
const weight = (x: number, z: number, s: number, h: number) => (y: number): Box => skin('weight', cover(x, y, z, s, h, s));
const apple = (x: number, z: number) => (y: number): Box => skin('apple', cover(x, y, z, 1.8, 1.6, 1.8));

/** Hourglass: the heights of its floors. roof: how high the lower room is at the sides, enough for the largest players. */
const SAND = { neck: 9.2, up: 11.6, roof: 4.7 };
/** Both rooms, w by d from the middle to the wall, and the bowl of nw by nd between them. The glass around them goes on far above, but it is drawn only around the two rooms, see glazing in arena.ts. */
const bulbs = (w: number, d: number, nw: number, nd: number): Box[] => [
  floor(0, 0, 0, 2 * w, 2 * d, 1.4),
  ...[floor(-(w + nw) / 2, SAND.up, 0, w - nw, 2 * d, 1.2), floor(0, SAND.up, -(d + nd) / 2, 2 * nw, d - nd, 1.2)]
    .flatMap((b) => pair(b).concat(pair({ ...b, min: v3(b.min.x, SAND.roof, b.min.z), max: v3(b.max.x, b.min.y, b.max.z), kind: 'cover', skin: 'waist' }))),
  ...pair(skin('bulb', cover(0, -1.4, -d - 0.3, 2 * w + 1.2, 120, 0.6))), ...pair(skin('bulb', cover(-w - 0.3, -1.4, 0, 0.6, 120, 2 * d))),
];
/** A piece of the floor of the bowl from corner to corner. Thin spots are glass. */
const bowl = (x: number, z: number, x2: number, z2: number, thin = false): Box => { const b = floor((x + x2) / 2, SAND.neck, (z + z2) / 2, x2 - x, z2 - z, thin ? 0.4 : 1.4); return thin ? glass(b) : b; };

/** Going Up: the height of a storey, with room for the largest players, and how thick its floor is. The beam of the lift leaves them room on top of its boxes, too. */
const STOREY = 5.25, SLAB = 0.7;
/** How deep the plate in the shaft lies while the lift is down, with room for the largest between them, and how thick the ground floors are, because their sides are the walls of the shaft. */
const PIT = 5.4, BASE = PIT + 0.4;
/** The wall of one storey between a house and the shaft of the lift, z deep to both sides, with doors 3.4 m wide at these places. The roof has only a low one. */
function doors(x: number, storey: number, z: number, at: number[]): Box[] {
  const ends = [-z, ...at.flatMap((d) => [d - 1.7, d + 1.7]), z], y = storey * STOREY, h = storey > 1 ? 1.3 : STOREY - SLAB, all: Box[] = [];
  for (let i = 0; i < ends.length; i += 2) if (ends[i + 1] - ends[i] > 0.4) all.push(skin('storey', cover(-x, y, (ends[i] + ends[i + 1]) / 2, 0.5, h, ends[i + 1] - ends[i])));
  return all.flatMap(pair);
}
/** The lift of w by d in the middle with two boxes to hide behind, and the beam above it. x: where its posts stand on the roofs. */
const lift = (w: number, d: number, x: number, period: number): Box[] => [
  ...[skin('lift', floor(0, 0, 0, w, d, 0.8)), ...pair(skin('crate', cover(-1.6, 0, 2.4, 2.4, 1.4, 1.4)))].map((b) => move(b, 0, 2 * STOREY, 0, period, 0, 0.16)),
  skin('winch', floor(0, 16.95, 0, 2 * x + 0.8, 1.2, 0.5)), ...pair(skin('winch', cover(-x, 2 * STOREY, 0, 0.8, 16.45 - 2 * STOREY, 0.8))),
];
/**
 * Comes up to the ground while the lift goes up, so nobody falls out of the shaft, and it brings out whoever is in it. The energy field could only throw them against
 * the lift or the houses. No floor, or bots would choose to go there.
 */
const plate = (w: number, d: number, period: number): Box => skin('pit', move(cover(0, -PIT - 0.8, 0, w + 0.3, 0.8, d + 0.3), 0, PIT, 0, period, 0, 0.16));
/** A floor of both houses, from x to x2. */
const storey = (n: number, x: number, x2: number, z: number): Box[] => pair(skin('carpet', floor(-(x + x2) / 2, n * STOREY, 0, x2 - x, 2 * z, n ? SLAB : BASE)));
const bed = (x: number, y: number, z: number): Box[] => pair(skin('bed', cover(x, y, z, 2.6, 1.2, 4)));
const plant = (x: number, y: number, z: number): Box[] => pair(skin('plant', cover(x, y, z, 1.6, 2.3, 1.6)));

/** Cheese: how high its tunnels are, with room for the largest players, and how thick the cheese between two of them. */
const TUNNEL = 4.6, RIND = 0.8, UPPER = TUNNEL + RIND;
/** From corner to corner: a piece between tunnels of the lower or the upper floor, and the ceiling of one of them, which is the ground of the next. */
const gouda = (x: number, z: number, x2: number, z2: number, base = 0): Box => skin('gouda', cover((x + x2) / 2, base, (z + z2) / 2, x2 - x, TUNNEL, z2 - z));
const slice = (x: number, z: number, x2: number, z2: number, top = UPPER): Box => skin('slice', floor((x + x2) / 2, top, (z + z2) / 2, x2 - x, z2 - z, RIND));
/** What one hides behind has another colour than the cheese. */
const grapes = (x: number, y: number, z: number, w: number, d: number): Box[] => pair(skin('grapes', cover(x, y, z, w, 2.3, d)));
const mouse = (x: number, z: number): Box[] => pair(skin('mouse', cover(x, 0, z, 1.2, 1.1, 1.8)));

/** Waffle: the distance from one hole to the next, how wide the edges between them are, and how high they stand above the ground of the holes. */
const HOLE = { size: 6, edge: 1.6, deep: 2.4 };
/**
 * The first half of a waffle as a drawing, the other one is the same after half a turn. The last row has to read the same both ways. Holes: . with a
 * ground, s with syrup, which is as slippery as ice, X without a ground. Between them - and | are edges, and a space is a way through.
 */
function waffle(half: string[]): Box[] {
  const rows = [...half, ...half.slice(0, -1).reverse().map((r) => [...r].reverse().join(''))], { size, edge, deep } = HOLE, cols = rows[0].length;
  const x = (j: number): number => ((j - (cols - 1) / 2) * size) / 2, z = (i: number): number => ((i - (rows.length - 1) / 2) * size) / 2;
  /** Neighbours that are alike become one box. at: what stands at place k. */
  const runs = (many: number, at: (k: number) => string, wanted: string, make: (from: number, to: number) => Box): Box[] => {
    const out: Box[] = [];
    for (let a = 1; a < many; a += 2) if (at(a) === wanted) { let b = a; while (at(b + 2) === wanted) b += 2; out.push(make(a - 1, b + 1)); a = b; }
    return out;
  };
  return [
    ...rows.flatMap((r, i) => (i % 2 ? ['.', 's'].flatMap((c) => runs(cols, (k) => r[k], c, (a, b) => { const f = floor((x(a) + x(b)) / 2, 0, z(i), x(b) - x(a), size, 1.6); return c === 's' ? ice(f) : skin('crumb', f); })) : [])),
    ...rows.flatMap((r, i) => (i % 2 ? [] : runs(cols, (k) => r[k], '-', (a, b) => floor((x(a) + x(b)) / 2, deep, z(i), x(b) - x(a) + edge, edge, deep + 1.6)))),
    ...[...rows[0]].flatMap((_, j) => (j % 2 ? [] : runs(rows.length, (k) => rows[k]?.[j], '|', (a, b) => floor(x(j), deep, (z(a) + z(b)) / 2, edge, z(b) - z(a) + edge, deep + 1.6)))),
  ];
}
const berry = (x: number, y: number, z: number, name = 'blueberry'): Box[] => pair(skin(name, cover(x, y, z, 1.7, 1.3, 1.7)));
const cream = (x: number, z: number): Box[] => pair(skin('cream', cover(x, HOLE.deep, z, 2.2, 1.7, 2.2)));

/** Under the Bed: how high the space below the mattress is, so that nobody can jump twice there, and the top of the mattress. Not exactly 3 m, the height of somebody of 200%. */
const BED = { under: 3.05, top: 3.75 };
/** A piece of the mattress. */
const mattress = (x: number, z: number, w: number, d: number): Box => skin('mattress', floor(x, BED.top, z, w, d, BED.top - BED.under));
/** The board at one end of a bed, on two legs. Everybody but giants walks through below it. */
const bedEnd = (x: number, z: number, d: number, high: number): Box[] => [skin('bedboard', cover(x, BED.under, z, 0.8, high, d)), ...[-1, 1].map((s) => skin('leg', cover(x, 0, z + s * (d / 2 - 0.6), 1.2, BED.under, 1.2)))].flatMap(pair);
const pillow = (x: number, z: number, d: number): Box[] => pair(bouncy(cover(x, BED.top, z, 2.4, 1.4, d)));
/** A slipper, its toes to the right. */
const slipper = (x: number, z: number): Box[] => [...pair(skin('sole', cover(x, 0, z, 5, 0.5, 2.1))), ...pair(skin('toes', cover(x + 1.3, 0.5, z, 2.4, 1, 2.1)))];
const bunny = (x: number, z: number): Box[] => pair(skin('bunny', cover(x, 0, z, 1.9, 1.6, 1.9)));
const toys = (x: number, z: number, w: number, d: number): Box[] => pair(skin('toys', cover(x, 0, z, w, 2.3, d)));

/**
 * Squeeze Box: the folds of an accordion, which lies on a table. Each fold is a stair to both sides, no step is higher than what lifts people
 * up, see getOut in match.ts. So folds that come together lift everybody out of the gap between them, and squeeze nobody.
 * open and closed: the distance from one fold to the next when it is pulled apart and when it is pushed together.
 */
const FOLD = { open: 4.2, closed: 1.55, wide: 1.3, step: 0.28, out: 0.2, steps: 4, top: 1.55, end: 2, rest: 0.16 };
/** many: folds on each side of the middle. The outer ones have a longer way in the same time. */
function accordion(many: number, deep: number, end: number, period: number, onFolds: Box[], onEnds: Box[]): Box[] {
  const { open, closed, wide, step, out, steps, top, rest } = FOLD, last = many - 0.04, squeeze = (b: Box, by: number): Box[] => pair(move(b, by * (open - closed), 0, 0, period, 0, rest)); // last: the ends stop just before the last fold
  return [
    // First in the list: whom an end pushes is then lifted by the step that they are pushed against.
    ...squeeze(skin('keys', floor(-many * open - end / 2, FOLD.end, 0, end, deep, FOLD.end)), last),
    ...Array.from({ length: many }, (_, i) => Array.from({ length: steps + 1 }, (_, k) =>
      squeeze(skin(k ? 'fold' : 'ridge', floor(-(i + 0.5) * open, top - k * step, 0, k < steps ? wide + 2 * k * out : open, deep, top - k * step)), i + 0.5))).flat(2),
    ...onFolds.flatMap((b) => squeeze(b, Math.round(-(b.min.x + b.max.x) / 2 / open - 0.5) + 0.5)), ...onEnds.flatMap((b) => squeeze(b, last)),
  ];
}

/**
 * Sock Drawer. A drawer slides right through the chest at x and sticks out on both sides in turn. y: its floor. The front is only drawn and no block:
 * whoever is held back by the chest slides off over it and is never pushed against the wood, however large they are. For the same reason nothing stands
 * less than 3 m beside its way.
 */
const drawer = (x: number, z: number, y: number, dir: 1 | -1, phase: number): Box => move(skin('drawer', floor(x - dir * 5, y, z, 7.2, 5.7, 1)), dir * 10, 0, 0, 12, phase, 0.2);
/** A chest along z with three columns: a way through below a shelf in the middle, and two drawers above each other on both sides of it. */
const chest = (x: number, z: number): Box[] => [
  skin('chest', floor(x, 10.1, z, 5.4, 21.6, 2.05)), floor(x, 3.4, z, 4, 6, 0.6), ...[-10.05, -3.35, 3.35, 10.05].map((k) => skin('post', cover(x, 0, z + k, 4.6, 8.05, 0.7))), ...[-6.7, 6.7].map((k) => skin('shut', cover(x, 3.77, z + k, 4, 0.6, 6))),
];
const socks = (x: number, z: number, w = 2.2): Box => skin('socks', cover(x, 0, z, w, 1.5, w));
const folded = (x: number, z: number, w: number, d: number): Box => skin('folded', cover(x, 0, z, w, 2.4, d));

/**
 * Snack Machine: a shelf from one x to another, with glass at the front and at the back. The camera looks through this glass, see view.ts. panes: how many on
 * each side. Over the lowest one there is room for the largest player, the others are for people of a normal size.
 */
const FLOORS = [0, 5.26, 8.56] as const, DEEP = 6.6;
const rack = (from: number, to: number, y: typeof FLOORS[number], panes: number): Box[] => {
  const wide = (to - from) / panes, x = (from + to) / 2, one = skin('rack', floor(x, y, 0, to - from, DEEP, 0.56));
  const pane = (i: number, side: 1 | -1): Box[] => pair(skin('pane', glass(cover(from + (i + 0.5) * wide, y, side * (DEEP / 2 - 0.2), wide - 0.1, y ? 2.7 : 4.6, 0.4))));
  return [...(x ? pair(one) : [one]), ...Array.from({ length: panes }, (_, i) => [...pane(i, 1), ...(x ? pane(i, -1) : [])]).flat()];
};
const can = (x: number, y: number, z: number): Box => skin('can', cover(x, y, z, 1.7, 2.1, 1.7));
const crisps = (x: number, y: number, z: number, w = 2.4, d = 1): Box => skin('crisps', cover(x, y, z, w, 1.4, d));
const bar = (x: number, y: number, z: number, d = 2.6): Box => skin('bar', cover(x, y, z, 1.1, 2.3, d));
/** The housing and the lowest shelf: two sides and the two beams that hold them together above the glass. half: how far the sides are from the middle. */
const machine = (half: number, panes: number): Box[] => [
  ...pair(skin('side', cover(-half - 0.5, -3.4, 0, 1, 17, DEEP + 0.4))), ...pair(skin('lintel', cover(0, 11.9, DEEP / 2 + 0.1, 2 * half + 2, 1.7, 0.6))),
  skin('foot', floor(0, 0, 0, 2 * half, DEEP, 3.4)), ...rack(-half, half, 0, panes).slice(1),
];

/** Laundry Day: a line with so many sheets, and the same after half a turn. */
const line = (x: number, z: number, along: Sheet['along'], many: number, w = 5): Sheet[] => Array.from({ length: many }, (_, i) => {
  const at = (i - (many - 1) / 2) * (w + 0.5), one: Sheet = { x: x + (along === 'x' ? at : 0), z: z + (along === 'z' ? at : 0), w, along };
  return [one, { ...one, x: 0 - one.x, z: 0 - one.z }];
}).flat();
const basket = (x: number, z: number, w = 2.4, h = 1.4): Box => skin('basket', cover(x, 0, z, w, h, w));
const washer = (x: number, z: number): Box => skin('washer', cover(x, 0, z, 2.4, 2.4, 2.4));
const powder = (x: number, z: number, w: number, d: number): Box => skin('powder', cover(x, 0, z, w, 2.4, d));

/**
 * Flamingo Crossing: two birds of a lane, which wade along z from there as far as it says, and the other two after half a turn. A back to stand on, a neck to hide
 * behind. back: this one looks against the way of its lane. It starts at the other end and half a period later, so it still goes along with the others.
 */
const flamingo = (x: number, top: number, z: number, far: number, period: number, phase: number, back = false): Box[] => {
  const at = back ? z + far : z, way = back ? -far : far, go = (b: Box): Box[] => pair(move(b, 0, 0, way, period, phase + (back ? 0.5 : 0), 0.06));
  return [...go(skin('flamingo', floor(x, top, at, 3.6, 5.2, 0.9))), ...go(skin('neck', cover(x, top, at + Math.sign(way) * 1.8, 1.3, 2.6, 1.5)))];
};
/**
 * Leaves on stalks for whoever misses a bird. Deep enough that people of a normal size are not pushed by the birds above, and high enough that two jumps lead back up.
 * They lie so close that nobody falls between two of them, and reach below the birds, or whoever misses the next jump lands in the river.
 */
const lilies = (x: number, ...z: number[]): Box[] => z.flatMap((at) => pair(skin('lily', floor(x, -2, at, 5, 4.8, 0.5))));
/** So low that one sees and shoots over it from the birds, and only just hides behind it. */
const bush = (x: number, z: number, d: number): Box[] => pair(skin('bush', cover(x, 0, z, 1.2, 1.55, d)));
/** The trunk at the end of the river, where nothing moves, with two stumps. */
const trunk = (z: number, half: number, d: number): Box[] => [...pair(skin('trunk', floor(0, 0, z, 2 * half, d, 1.2))), ...pair(skin('stump', cover(-half * 0.36, 0, z - 0.6, 1.3, 1.5, 1.3))), ...pair(skin('stump', cover(half * 0.36, 0, z + 0.6, 1.3, 1.5, 1.3)))];
/** The crown is the highest place, and there is one for each side. The way up starts from the nest or the hill. Below it there is room for the largest player. */
const palm = (x: number, z: number, w: number): Box[] => [...pair(skin('palm', cover(x, 1.8, z, 1, 4.6, 1))), ...pair(skin('fronds', floor(x, 7, z, w, w, 0.6)))];

/**
 * The Wave: a stadium. Every fan stands up a little after the one before, so that the wave goes along a stand as fast as people run: whoever runs with it stays
 * at the same place of it, and the heads are nearly level. Every part of a fan reaches down into the floor, also when it stands, so nobody gets below one.
 */
const FANS = { wide: 4.6, up: 2.6, period: 3.4 };
/** x: with whom it stands up. The back row does it together with the front one, because what moves as one is drawn as one. */
const cheer = (x: number, b: Box): Box => { const at = 0.8 - x / (MOVE.speed * FANS.period); return move(b, 0, FANS.up, 0, FANS.period, at - Math.floor(at)); };
/** n: fans in the front row. The banner behind the last row is so low that whoever fell off there gets back over it. deep: from the middle of the pitch to the stands. grumpy: the places x of the two in the front and in the back row who never get up. */
function stadium(n: number, deep: number, entry: number, grumpy: [number, number]): Box[] {
  const { wide } = FANS, half = (n * wide) / 2 + 0.7, z = -deep - 1.3, row = (many: number): number[] => Array.from({ length: many }, (_, i) => (i - (many - 1) / 2) * wide);
  return [
    skin('pitch', floor(0, 0, 0, 2 * half, 2 * deep, 1.8)),
    ...[
      floor(0, 0, z, 2 * half, 2.6, 3.4), floor(0, 4, z - 2.8, 2 * half, 3, 5), skin('banner', cover(0, 4, z - 4, 2 * half, 1.4, 0.6)),
      ...row(n).flatMap((x) => (x === grumpy[0] ? [skin('grump', cover(x, 0, z, 3, 1.2, 2.4)), skin('frown', floor(x, 3, z, 2.4, 2.4, 1.8))]
        : [cheer(x, skin('fan', cover(x, -3, z, 3, 4.2, 2.4))), cheer(x, skin('face', floor(x, 3, z, 2.4, 2.4, 6)))])),
      ...row(n - 1).map((x) => (x === grumpy[1] ? skin('grouch', floor(x, 5.6, z - 2.5, 2.7, 2.3, 3)) : cheer(x - wide / 2, skin('fanatic', floor(x, 5.6, z - 2.5, 2.7, 2.3, 5.4))))),
      floor(-half - entry / 2, 1.8, 0, entry, 21.2, 3.6), skin('goal', cover(-half + 0.4, 0, 0, 0.8, 5.4, 10.4)),
    ].flatMap(pair),
  ];
}
/** A wall of players before a free kick. So high that nobody gets over it from the pitch, only from the heads of the fans. */
const freeKick = (x: number, deep: number): Box[] => pair(skin('kickers', cover(x, 0, -1.5, 1.4, 5.4, 2 * deep - 4.2)));
const football = (x: number, z: number, s: number): Box => skin('football', cover(x, 0, z, s, s, s));
/** He is not hurt. */
const faker = (x: number, z: number): Box[] => pair(skin('faker', cover(x, 0, z, 1.5, 1.4, 3.6)));

/**
 * Stuck Again: houses with snow on flat roofs. A chimney is a shaft from a fireplace up to the roof, with a lift pad in it. It has room for the largest player.
 * wide: the shaft. door: how high the fireplace is. wall: how thick the house is above it. rim: the bricks around the hole in the roof. up: so fast does the fire throw people out.
 */
const SHAFT = { wide: 3.8, door: 4.7, wall: 0.8, rim: 0.7, up: 23.5 };
/** deep: how far it goes down into the canal. To the field, or whoever falls beside it is thrown up below it, again and again. */
const home = (x: number, top: number, z: number, w: number, d: number, deep = 0): Box => skin('home', floor(x, top, z, w, d, top + deep));
/** A house with a fireplace in the wall on the side of its team. at: the middle of that along z. */
function fireside(x: number, top: number, z: number, w: number, d: number, at: number): Box[] {
  const { wide, door, wall, rim } = SHAFT, left = x - w / 2, right = x + w / 2, back = left + wall + wide, mid = back - wide / 2, [lo, a, b, hi] = [z - d / 2, at - wide / 2, at + wide / 2, z + d / 2];
  return [
    home(x, top, (lo + a) / 2, w, a - lo), home(x, top, (b + hi) / 2, w, hi - b), home((back + right) / 2, top, at, right - back, wide), skin('mantel', floor(left + wall / 2, top, at, wall, wide, top - door)),
    ...[a - 0.3, b + 0.3].map((k) => skin('rim', cover(mid, top, k, wide + 1.2, rim, 0.6))), ...[left + wall - 0.3, back + 0.3].map((k) => skin('rim', cover(k, top, at, 0.6, rim, wide))),
  ];
}
const fire = (x: number, w: number, at: number): Pad[] => pads(x - w / 2 + SHAFT.wall + SHAFT.wide / 2, 0, at, SHAFT.up, 2.8);
/** Somebody took the chimney from above. */
const stuck = (y: number): Box[] => [skin('rim', cover(0, y, 0, 2.4, 0.9, 2.4)), skin('stuck', cover(0, y + 0.9, 0, 1.9, 2.4, 1.5))];
const street = (x: number, x2: number, z: number): Box => skin('street', floor((x + x2) / 2, 0, 0, x2 - x, 2 * z, 1.8));
/** A step up to the roofs. */
const present = (x: number, z: number): Box => skin('present', floor(x, 1.5, z, 2.6, 2.6, 1.5));
/** Fills the lane between two houses, so that the street is the longer way and the roofs are the shorter one. */
const shed = (x: number, z: number, z2: number): Box => skin('shed', floor(x, 2.8, (z + z2) / 2, 3, z2 - z, 2.8));
const balcony = (x: number, top: number, z: number, w: number, d: number): Box => skin('balcony', floor(x, top, z, w, d, 0.5));
const boat = (z: number, d = 3.4): Box => skin('boat', floor(0, 0, z, 3.4, d, 1));
const snowman = (x: number, z: number): Box => skin('snowman', cover(x, 0, z, 1.7, 2.3, 1.7));
const fir = (x: number, z: number): Box => skin('fir', cover(x, 0, z, 1.9, 2.6, 1.9));
const sack = (x: number, y: number, z: number): Box => skin('sack', cover(x, y, z, 1.9, 1.5, 1.9));

/** Domino Effect: seconds from one push to the next. */
const PUSH = 12;
/** Goes this far along x or down, at seconds after the start of a fight, as fast as anything may. Half a PUSH later it comes back. */
const pushed = (b: Box, x: number, y: number, at: number): Box => { const rest = 0.5 - (0.31 * Math.abs(x + y)) / PUSH; return move(b, x, y, 0, PUSH, rest - at / PUSH, rest); };
/** A red one that falls so far, and its lower part that stands still. It slides over that one, so that nobody can be below it. */
const falling = (x: number, top: number, z: number, w: number, d: number, far: number, at: number): Box[] => [
  ...pair(pushed(skin('falling', floor(x, top, z, w, d, top + 9.4 - far)), 0, -far, at)), ...pair(skin('lowerpart', cover(x, -9.6, z, w, far + 0.2, d))),
];
/** One that stands in the energy field. */
const deep = (name: string, x: number, top: number, z: number, w: number, d: number): Box => skin(name, floor(x, top, z, w, d, top + 9.4));
/**
 * A row that climbs towards more x: middle, thickness, width and top of each. The last one falls so far, at this second. Below the first three is a floor
 * that catches who misses, with two fallen ones as steps back to the start. from: where the table ends. step: where these steps are beside the row.
 * The floor reaches past a whole metre, or bots do not find who hides at its edge.
 */
const climb = (from: number, z: number, step: number, stones: number[][], far: number, at: number): Box[] => {
  const last = stones.length - 1, end = stones[2][0] + 1.4;
  return [
    ...stones.flatMap(([x, w, d, top], i) => (i < last ? pair(i < 3 ? skin('domino', floor(x, top, z, w, d, top + 3.2)) : deep('domino', x, top, z, w, d)) : falling(x, top, z, w, d, far, at))),
    ...pair(skin('net', floor((from + end) / 2, -3, z + step * 0.125, end - from, 6.6))),
    ...pair(skin('fallen', floor(from + 1.7, -2.25, z + step, 3.4, 2.2, 0.85))), ...pair(skin('fallen', floor(from + 1.1, -1.5, z + step, 2.2, 2.2, 0.75))),
  ];
};
/** A row of n equal ones between the tables. A finger pushes the first, and the others fall after it, about as fast as people run. */
const topple = (n: number, z: number): Box[] => [
  ...Array.from({ length: n }, (_, i) => falling((i - (n - 1) / 2) * 4, 0.8, z, 1.6, 2, 3.74, 1.8 + i * 0.4)).flat(),
  ...pair(pushed(skin('fist', cover(-2 * n - 4.4, 0, z, 2.4, 2.3, 2.6)), 1.2, 0, 1.5)), ...pair(pushed(skin('finger', cover(-2 * n - 1.8, 0.9, z, 3.2, 1, 1.1)), 1.2, 0, 1.5)),
];
const die = (x: number, z: number, s: number): Box[] => pair(skin('die', cover(x, 0, z, s, s, s)));
const toybox = (x: number, z: number): Box[] => pair(skin('toybox', cover(x, 0, z, 1.4, 3.2, 3.8)));

/**
 * Flying Trapeze: a net at 0, a stage for each team at 4, drums and swings at 6.6 and wires at 9.4. Every swing stays more than 3 m away from what stands still
 * and from the swing it meets, so that the largest player, who is 3 m wide, always fits in between. For the same reason nobody on the net reaches up to it.
 */
const trapeze = (x: number, z: number, w: number, far: number, phase: number): Box[] => pair(move(skin('trapeze', floor(x, 6.6, z, w, 3, 0.4)), far, 0, 0, 2.8, phase));
const drum = (x: number, z: number, d: number): Box => skin('drum', floor(x, 6.6, z, 3, d, 2.6));
const stool = (x: number, z: number): Box => skin('stool', floor(x, 2, z, 3.2, 3.2, 2));
/** A small platform on a pole, where a wire ends or rests. base: where the pole stands. */
const perch = (x: number, z: number, base: number): Box[] => [skin('perch', floor(x, 9.4, z, 3.2, 3.2, 0.6)), skin('pole', cover(x, base, z, 0.8, 8.8 - base, 0.8))];
const popcorn = (x: number, y: number, z: number): Box => skin('popcorn', cover(x, y, z, 1.9, 1.8, 1.9));
const elephant = (x: number, z: number): Box => skin('elephant', cover(x, 0, z, 3.6, 2.8, 2.2));
const ball = (x: number, z: number): Box => skin('ball', cover(x, 0, z, 1.8, 1.7, 1.8));

/**
 * Walk the Plank: a ship from x to x2, z deep to both sides, with a bow that is narrower at its nose and a stern of steps. The other one comes after half a turn.
 * All planks, yards and steps lie so that a whole metre runs along both of a pair, because bots look for ways only there.
 */
const galleon = (x: number, x2: number, z: number, bow: number, stern: number): Box[] => {
  const mid = (x + x2) / 2, w = x2 - x;
  return [
    skin('galleon', floor(mid, 0, 0, w, 2 * z, 7)), skin('prow', floor(mid, 2.4, bow / 2 - z / 2, w, z + bow, 2.4)), skin('nose', floor(mid, 2.4, -z - 1.7, w - 5, 3.4, 9.4)),
    skin('quarter', floor(mid, 2.4, (z + stern) / 2, w, z - stern, 2.4)), skin('bulwark', cover(x + 0.25, 0, (stern + bow) / 2, 0.5, 0.9, stern - bow)),
  ].flatMap(pair);
};
/** Its top is the first step to a yard. */
const cabin = (x: number, z: number, d: number): Box[] => pair(skin('cabin', floor(x, 2.6, z, 4, d, 2.6)));
/** A mast that stands on a cabin and ends in its crow's nest, so that nobody can stand on its top. The yard runs past it, high enough for the largest players below. */
const rigging = (x: number, z: number, out: number, from: number, tip: number): Box[] => [
  skin('timber', cover(x, 2.6, z - 2 * out, 1.1, 4.8, 1.1)), skin('crowsnest', floor(x, 7.8, z - 2 * out, 3.4, 3.4, 0.4)), skin('yard', floor((from + tip) / 2, 5.2, z, tip - from, 2, 0.4)),
].flatMap(pair);
const gangplank = (x: number, tip: number, z: number): Box[] => pair(skin('gangplank', floor((x + tip) / 2, 0, z, tip - x, 1.8, 0.4)));
/** A piece of the sea monster that looks out of the sea, w wide and d long. */
const hump = (z: number, top: number, w: number, d: number): Box[] => { const b = skin('hump', floor(0, top, z, w, d, 6)); return z ? pair(b) : [b]; };
/** The rest of it: its back just below the humps, and its head at one end, which is as large as its tail at the other. */
const monster = (z: number, w: number): Box[] => [skin('spine', floor(0, -4, 0, 3.2, 2 * z - 4, 4.5)), ...pair(skin('monster', floor(0, 1, -z, w, 4.8, 9.5)))];
/** A rowing boat. In the large arena it is one long one, because who jumps from boat to boat hits the plank above. */
const dinghy = (x: number, z: number, d: number): Box[] => pair(skin('dinghy', floor(x, -2.4, z, 3.2, d, 0.9)));
const bulwark = (x: number, from: number, to: number): Box[] => pair(skin('bulwark', cover(x, 0, (from + to) / 2, 0.5, 0.9, to - from)));
const cannon = (x: number, z: number, y = 0): Box[] => pair(skin('cannon', cover(x, y, z, 1.9, 1.3, 1.3)));
const keg = (x: number, z: number, y = 0): Box[] => pair(skin('keg', cover(x, y, z, 1.4, 1.7, 1.4)));
const loot = (x: number, z: number, y = 0): Box[] => pair(skin('loot', cover(x, y, z, 1.5, 1.3, 2.2)));
const bananas = (x: number, z: number, w = 2, h = 1.4, d = 2): Box[] => pair(skin('bananas', cover(x, 0, z, w, h, d)));
/** What gave the poop deck its name. */
const privy = (x: number, z: number, y: number): Box[] => pair(skin('privy', cover(x, y, z, 1.7, 2.4, 1.7)));

/**
 * Belly Flop: the boards of one tower, all given for the first team. 3 and 9 run over the water at z, 6 at -z, so that below the end of each board, on the other side, the next one of the
 * other tower lies in the same line. The last metre throws everybody up to it. The ends are chosen so that whoever just runs on lands behind the end of the next board and not on it, and so that the
 * largest player does not hit the board above. x: the front of the platforms, w: how wide the boards are, s: the size of a platform.
 */
const THROW = 15.5, TIP = 1.2, ENDS = { three: -4, six: 2, nine: -6.5 };
const springboard = (x: number, end: number, y: number, z: number, w: number): Box[] => pair(skin('springboard', floor((x + end) / 2, y, z, end - x, w, 0.4)));
const tip = (end: number, y: number, z: number, w: number): Pad[] => [1, -1].map((s) => ({ x: s * (end - TIP / 2), y, z: s * z, w: TIP, d: w, up: THROW }));
const tips = (z: number, w: number): Pad[] => [...tip(ENDS.three, 3, z, w), ...tip(ENDS.six, 6, -z, w), ...tip(ENDS.nine, 9, z, w)];
const landing = (x: number, y: number, z: number, w: number, d = w): Box[] => pair(skin('landing', floor(x, y, z, w, d, 0.6)));
const stair = (x: number, y: number, z: number, w: number): Box[] => pair(skin('stair', floor(x, y, z, w, w, 0.5)));
/** Shows how high its platform is, and hides one person. */
const height = (x: number, y: number, z: number): Box[] => pair(skin('height', cover(x, y, z, 0.5, 2, 1.3)));
const diving = (x: number, z: number, w: number, s: number): Box[] => [
  ...landing(x - s / 2, 3, z, s), ...landing(x - s / 2 - 0.8, 6, -z, s + 1.6, s), ...landing(x - s / 2 - 0.8, 9, z, s + 1.6, s),
  ...[8.4, 5.4].flatMap((h, i) => pair(skin('pillar', cover(x - s - 0.8, 0, i ? -z : z, 1.6, h, 3)))),
  ...springboard(x, ENDS.three, 3, z, w), ...springboard(x, ENDS.six, 6, -z, w), ...springboard(x, ENDS.nine, 9, z, w),
  ...[3, 6, 9].flatMap((y) => height(x - 0.4, y, (y === 6 ? -1 : 1) * (z + s / 2 - 0.65))),
];
/** Its water and what is around it. X, Z: half of the water, back: how far the ground behind it goes. The jury sits in the way of whoever walks around. */
const pool = (X: number, Z: number, back: number, jury: number): Box[] => [
  skin('pool', floor(0, -1.5, 0, 2 * X, 2 * Z, 0.9)), ...pair(skin('poolside', floor(-(X + back) / 2, 0, 0, back - X, 2 * Z + 3.2, 2.4))), ...pair(skin('poolrim', floor(0, 0, Z + 0.8, 2 * X, 1.6, 2.4))),
  ...pair(skin('jury', floor(0, 1.2, Z + 1, 2.5 * jury + 1.5, 3.6, 2.7))), ...Array.from({ length: jury }, (_, i) => pair(skin('penguin', cover((i - (jury - 1) / 2) * 2.5, 1.2, Z + 2.1, 1.4, 1.9, 1.4)))).flat(),
];
const waves = (X: number, Z: number): Belt[] => [-Z / 2, Z / 2].flatMap((z) => belts(-X / 2, -1.5, z, X, Z, -5, 0));
/** An air mattress that looks towards the other side. */
const crocodile = (x: number, z: number): Box[] => [...pair(skin('crocodile', floor(x, 0, z, 4.6, 3.8, 1.5))), ...pair(skin('snout', floor(x + 3.5, 0, z, 2.4, 2.4, 1.5))), ...pair(skin('eyes', cover(x + 1.4, 0, z, 1.4, 1.3, 1.6)))];
const melon = (x: number, z: number): Box[] => pair(skin('melon', floor(x, 0, z, 4.4, 3, 1.5)));
const cabins = (x: number, z: number, d: number): Box[] => pair(skin('cabins', cover(x, 0, z, 1.4, 2.6, d)));
const coolbox = (x: number, z: number): Box[] => pair(skin('coolbox', cover(x, 0, z, 2, 1.4, 1.4)));
const penguin = (x: number, y: number, z: number): Box[] => pair(skin('afraid', cover(x, y, z, 1.4, 1.9, 1.4)));

/** Keeps the names as a type, so that the type-check names an arena without Turkish words. */
const named = <N extends string>(all: (Arena & { name: N })[]): (Arena & { name: N })[] => all;
const LIST = named([
  {
    name: 'Crossing', fits: [1, 2],
    text: 'One middle with a roof, and many ways in.',
    palette: { sky: '#140c52', low: '#8a2280', body: '#2c1f6b', top: '#5a3fd0', cover: '#a24be0', glow: '#d59bff', accent: '#4dffb8', field: '#ff2f8f' },
    boxes: [
      floor(0, 0, 0, 18, 18, 1.8),
      cover(-4.5, 0, -3, 2, 2.4, 5), cover(4.5, 0, 3, 2, 2.4, 5),
      cover(3.5, 0, -6, 2.4, 1.3, 2.4), cover(-3.5, 0, 6, 2.4, 1.3, 2.4),
      floor(0, 5.4, 0, 5, 5, 0.8),
      floor(-16, 1.5, 0, 8, 8), floor(16, 1.5, 0, 8, 8),
      floor(0, 3, -15.5, 8, 7), floor(0, 3, 15.5, 8, 7),
      cover(-15, 1.5, 0, 1.2, 1.5, 3), cover(15, 1.5, 0, 1.2, 1.5, 3),
    ],
    spawns: spawns([-17.5, 1.5, 0], [-17.5, 1.5, 2.8], [-17.5, 1.5, -2.8], [-12.9, 1.5, 2.8]),
  },
  {
    name: 'Ring', fits: [1, 2],
    text: 'Six platforms and a pillar. Mind the gaps.',
    palette: { sky: '#04283a', low: '#1a7a6a', body: '#123f45', top: '#1f8a5e', cover: '#7cbf3a', glow: '#d0ff4d', accent: '#ff6ad5', field: '#a03dff' },
    boxes: [
      floor(0, 1, 0, 9, 9, 1.8),
      cover(0, 1, 0, 2.6, 3, 2.6),
      ...ring.map((r) => floor(r.x, r.top, r.z, 7.5, 7.5)),
      ...ring.filter((_, i) => i % 3 !== 0).map((r) => cover(r.x * 0.98, r.top, r.z * 0.98, 1.8, 1.7, 1.8)),
    ],
    spawns: [[v3(13), v3(13, 0, 2.7), v3(13, 0, -2.7), v3(15.8)], [v3(-13, 2), v3(-13, 2, -2.7), v3(-13, 2, 2.7), v3(-15.8, 2)]],
  },
  {
    name: 'Lanes', fits: [1, 3],
    text: 'Two long lanes and a bridge between them.',
    palette: { sky: '#2a0a48', low: '#a02a78', body: '#4a1752', top: '#b03a78', cover: '#e0609c', glow: '#ffc0ec', accent: '#ffe95a', field: '#6f4dff' },
    boxes: [
      floor(0, 0, -7.5, 30, 6.5), floor(0, 0, 7.5, 30, 6.5),
      floor(0, 2.2, 0, 7, 7),
      floor(-13, 3.2, 0, 6, 6), floor(13, 3.2, 0, 6, 6),
      cover(-5.5, 0, -7.5, 1.4, 2.2, 4), cover(7, 0, -8.5, 3, 1.4, 2),
      cover(5.5, 0, 7.5, 1.4, 2.2, 4), cover(-7, 0, 8.5, 3, 1.4, 2),
      cover(0, 2.2, 0, 1.4, 1.6, 3.4),
    ],
    spawns: spawns([-12, 0, -7.5], [-12, 0, -5], [-12, 0, -10], [-14.2, 0, -7.5]),
  },
  {
    name: 'Shoebox', fits: [1, 2],
    text: 'A tiny room. You meet at once.',
    palette: { sky: '#1c0a5c', low: '#a02ab0', body: '#3a1a78', top: '#7a34c8', cover: '#d94fe0', glow: '#ffd0f4', accent: '#eaff5a', field: '#2ee68a' },
    boxes: [
      floor(0, 0, 0, 18, 18, 1.8), floor(0, 1.2, 0, 5, 5, 1.2),
      ...pair(cover(-5, 0, -3, 1.2, 2.6, 5)), ...pair(cover(2.5, 0, -6.5, 4, 1.3, 1.2)),
      ...pair(floor(-13.5, 2.2, 4, 5, 8)), ...pair(cover(-13.5, 2.2, 4, 1.2, 1.4, 2.4)),
    ],
    spawns: spawns([-7.5, 0, -7], [-7, 0, -3], [-3, 0, -7.5], [-7.5, 0, 6]),
  },
  {
    name: 'Springs', fits: [1, 2],
    text: 'Lift pads throw you up to a tower that nobody can keep.',
    palette: { sky: '#0a2a9a', low: '#5a7ae8', body: '#3a5a1c', top: '#7ac02e', cover: '#e05ab0', glow: '#f4ffd0', accent: '#ff4fc0', field: '#5a2dff' },
    boxes: [
      floor(0, 0, 0, 11, 11, 1.8), floor(0, 6.2, 0, 6, 6, 0.9), cover(0, 6.2, 0, 1.6, 1.3, 1.6), cover(0, 0, 0, 3, 2.2, 3),
      ...pair(floor(-15, 0, 0, 9, 13)), ...pair(floor(0, 2.4, -14, 12, 7)),
      ...pair(cover(-14, 0, -2.5, 1.4, 2.2, 4)), ...pair(cover(2.5, 2.4, -14, 1.4, 1.5, 3)),
    ],
    pads: [...pads(4.4, 0, -4.4, 20, 1.8), ...pads(-12, 0, 5, 20)],
    spawns: spawns([-17.5, 0, 0], [-17.5, 0, 4.5], [-17.5, 0, -4.5], [-14, 0, 2.5]),
  },
  {
    name: 'Ferry', fits: [1, 2],
    text: 'Two islands and two ferries that meet halfway. Lifts at the sides.',
    palette: { sky: '#0c0a48', low: '#5a2ac0', body: '#1e1a5a', top: '#4038b0', cover: '#c84ae0', glow: '#ecd0ff', accent: '#eaff5a', field: '#1fe08a' },
    boxes: [
      ...pair(floor(-16, 0, 0, 9, 18)), floor(0, 1.5, 0, 9, 6), cover(0, 1.5, 0, 1.4, 2.2, 3),
      ...pair(move(floor(-7.2, 0.4, -7, 5, 5), 14.4, 0, 0, 14)),
      ...pair(move(floor(0, 0, -13.2, 6, 5), 0, 4.2, 0, 9, 0, 0.15)),
      ...pair(cover(-14.5, 0, -4.5, 1.4, 2.2, 3.6)), ...pair(cover(-14, 0, 4.5, 2.4, 1.3, 2.4)),
    ],
    spawns: spawns([-18.5, 0, 0], [-18.5, 0, 4], [-18.5, 0, -4], [-18.5, 0, 7.5]),
  },
  {
    name: 'Glass House', fits: [1, 2],
    text: 'Glass walls and a glass floor. Shoot your opponent, or what they stand on.',
    palette: { sky: '#3a4048', low: '#a8b0b4', body: '#4a5048', top: '#90a07e', cover: '#7a4a8a', glow: '#eefce0', accent: '#ff5fd0', field: '#8a2aff' },
    boxes: [
      ...pair(floor(-11.5, 0, 0, 9, 20)),
      ...[-7.5, -2.5, 2.5, 7.5].flatMap((z) => [-4.7, 0, 4.7].map((x) => glass(floor(x, 0, z, 4.5, 4.8, 0.4)))),
      ...pair(floor(0, 2.6, -14.5, 14, 6)),
      ...pair(glass(cover(-8.2, 0, -5, 0.5, 2.6, 6))), ...pair(glass(cover(-8.2, 0, 5, 0.5, 2.6, 4))),
      ...pair(cover(-12, 0, 0, 1.4, 1.5, 3)), ...pair(glass(cover(0, 2.6, -13, 5, 1.6, 0.5))),
    ],
    spawns: spawns([-14, 0, 0], [-14, 0, 5], [-14, 0, -5], [-11, 0, 8]),
  },
  {
    name: 'Night Shift', fits: [2, 3],
    text: 'Two belts run around the block in the middle. Ride them, or shoot from the roof.',
    palette: { sky: '#0c0820', low: '#8a1a6a', body: '#1c1828', top: '#3d3650', cover: '#8a4aa8', glow: '#c49aff', accent: '#fff04d', field: '#a82aff' },
    boxes: [
      floor(0, 0, 0, 42, 25, 1.8), floor(0, 2.6, 0, 14, 7, 2.6), cover(0, 2.6, 0, 1.4, 1.5, 3.4),
      ...pair(cover(-12, 0, -4.5, 2.4, 1.4, 2.4)), ...pair(cover(-12.5, 0, 3.5, 1.4, 2.4, 4.5)),
      ...pair(cover(0, 0, -5.9, 3, 1.4, 1.2)), ...pair(cover(-17, 0, 0, 1.2, 1.5, 4)), ...pair(cover(5, 0, -9.2, 1.4, 1.3, 2)),
    ],
    belts: belts(0, 0, -9.2, 32, 4, 5, 0),
    spawns: spawns([-19, 0, 0], [-19, 0, 4.5], [-19, 0, -4.5], [-19, 0, 9]),
  },
  {
    name: 'Moon Garden', fits: [2, 3],
    text: 'You are light in the middle: jump up to the islands and float.',
    palette: { sky: '#05031c', low: '#4a24a8', body: '#3a2a6a', top: '#a4a684', cover: '#7a4fd0', glow: '#fff2a0', accent: '#8dffb8', field: '#d03dff' },
    boxes: [
      floor(0, 0, 0, 14, 12, 1.8), cover(0, 0, 0, 3, 2.4, 3),
      ...pair(floor(-19.5, 0, 0, 11, 17)), ...pair(cover(-17, 0, -4, 1.4, 2.4, 4.5)), ...pair(cover(-17, 0, 4.5, 2.4, 1.3, 2.4)),
      ...pair(floor(-8, 4.2, -10.5, 7, 6)), ...pair(floor(7.5, 6.5, -9.5, 6, 6, 1)), floor(0, 10, 0, 6, 6, 1),
      ...pair(cover(5, 0, -4, 2, 1.3, 2)), ...pair(cover(-8, 4.2, -10.5, 1.2, 1.4, 2.4)),
    ],
    zones: [{ min: v3(-13, -2, -15), max: v3(13, 16, 15), gravity: 0.4 }],
    spawns: spawns([-23, 0, 0], [-23, 0, 4], [-23, 0, -4], [-23, 0, 7]),
  },
  {
    name: 'Gatehouse', fits: [2, 4],
    text: 'A wall with three gates that open in turn. Wait, or go over it.',
    palette: { sky: '#2a0420', low: '#a81a50', body: '#32123a', top: '#6e2a62', cover: '#b83aa0', glow: '#ffc4e6', accent: '#6dff8a', field: '#a02dff' },
    boxes: [
      ...pair(floor(-10.5, 0, 0, 21, 26, 3.4)),
      ...pair(floor(0, 3.2, -4, 2.4, 4, 3.2)), ...pair(floor(0, 3.2, -11.5, 2.4, 3, 3.2)),
      move(cover(0, -3.25, 0, 1.6, 3.2, 4), 0, 3.2, 0, 10, 0.5, 0.4),
      ...pair(move(cover(0, -3.25, -8, 1.6, 3.2, 4), 0, 3.2, 0, 10, 0, 0.4)),
      ...pair(cover(-6, 0, -7, 1.4, 2.4, 4)), ...pair(cover(-6, 0, 2, 3, 1.3, 1.4)), ...pair(cover(-10.2, 0, 6.5, 1.4, 2.4, 5)), ...pair(cover(-12.5, 0, -2.5, 2.4, 1.4, 2.4)),
      ...pair(floor(-16.5, 2.4, 10, 7, 5, 2.4)),
    ],
    pads: pads(-3.8, 0, 11, 14.1),
    spawns: spawns([-18.5, 0, 0], [-18.5, 0, 3.5], [-18.5, 0, -3.5], [-18.5, 0, -7]),
  },
  {
    name: 'Pistons', fits: [2, 4],
    text: 'Twelve platforms rise and sink like a machine. The high ground never stays high.',
    palette: { sky: '#04241c', low: '#0f7a5a', body: '#16382e', top: '#2a7a4e', cover: '#8a50e0', glow: '#d0ffb0', accent: '#ff5fe0', field: '#e02a6a' },
    boxes: [
      ...pair(floor(-24, 1, 0, 10, 22)), ...pair(cover(-21.5, 1, -5.5, 1.4, 2.4, 5)), ...pair(cover(-21.5, 1, 5.5, 1.4, 2.4, 5)), ...pair(cover(-22.5, 1, 0, 2, 1.3, 2)),
      ...[-13, -4.4, 4.4, 13].flatMap((x, i) => [-8, 0, 8].map((z, j) => move(floor(x, 0, z, 7.2, 6.4), 0, 2.4, 0, 8, ((Math.min(i, 3 - i) + j) % 2) * 0.5, 0.2))),
      ...pair(move(cover(-4.4, 0, 0, 1.4, 1.6, 3.4), 0, 2.4, 0, 8, 0, 0.2)),
      ...pair(move(cover(-13, 0, -8, 2.4, 1.4, 2), 0, 2.4, 0, 8, 0, 0.2)), ...pair(move(cover(-13, 0, 8, 2.4, 1.4, 2), 0, 2.4, 0, 8, 0, 0.2)),
    ],
    spawns: spawns([-26.5, 1, 1.8], [-26.5, 1, -1.8], [-26.5, 1, 5.5], [-26.5, 1, -5.5]),
  },
  {
    name: 'Two Castles', fits: [3, 4],
    text: 'Two forts, three bridges. Pads lead up to the roofs.',
    palette: { sky: '#120c5a', low: '#7a3ad0', body: '#2c2080', top: '#5a3ae0', cover: '#bcbf96', glow: '#f0d8ff', accent: '#ff5fd0', field: '#b03dff' },
    boxes: [
      ...pair(floor(-22, 0, 0, 14, 25)), floor(0, 1, 0, 16, 8, 1.8), ...pair(floor(0, 0, -11, 20, 6)),
      ...pair(cover(-16.2, 0, -5.6, 1.4, 2.6, 7)), ...pair(cover(-16.2, 0, 5.6, 1.4, 2.6, 7)),
      ...pair(floor(-25.5, 4.4, 0, 6, 14, 1)), ...pair(cover(-23.2, 4.4, -3.5, 0.8, 1.1, 4)), ...pair(cover(-23.2, 4.4, 3.5, 0.8, 1.1, 4)),
      ...pair(cover(-20, 0, 0, 2, 1.4, 3)), cover(0, 1, 0, 2, 2.4, 4), ...pair(cover(-6, 1, 1.5, 1.4, 1.3, 2.4)),
      ...pair(cover(-4, 0, -11, 1.4, 2.4, 3)), ...pair(cover(5, 0, -11.5, 2.4, 1.3, 2)),
    ],
    pads: [...pads(-20.5, 0, 9.5, 18), ...pads(-20.5, 0, -9.5, 18)],
    spawns: spawns([-24, 0, 2], [-24, 0, -2], [-24, 0, 5.5], [-24, 0, -5.5]),
  },
  {
    name: 'Market Day', fits: [3, 4],
    text: 'A wide square full of stalls, with a balcony on two sides.',
    palette: { sky: '#a8589a', low: '#f0a0a0', body: '#8a4a8a', top: '#f2e6b4', cover: '#c81e4a', covers: ['#c81e4a', '#34c488', '#8a4ae0'], glow: '#fff0b0', accent: '#ff3f8a', field: '#a02ab0', sun: '#ffe8a0' },
    boxes: [
      floor(0, 0, 0, 52, 32, 1.8), floor(0, 1.6, 0, 6, 6, 1.6), cover(0, 1.6, 0, 1.6, 2.6, 1.6),
      ...pair(floor(-10, 3.2, -12.5, 10, 5, 3.2)), ...pair(floor(8, 3.2, -12.5, 8, 5, 0.6)), ...pair(floor(-1, 3.2, -12.5, 4, 3, 0.6)),
      ...pair(cover(-9, 0, -4, 5, 2.4, 1.4)), ...pair(cover(-9, 0, 5, 1.4, 2.4, 5)), ...pair(cover(-16, 0, 0, 1.4, 2.4, 6)),
      ...pair(cover(-15, 0, -8, 2.4, 1.3, 2.4)), ...pair(cover(-4.5, 0, 10, 4, 1.3, 1.4)), ...pair(cover(-20, 0, 8, 3, 2.4, 1.4)), ...pair(cover(3.5, 0, -7, 2.4, 1.3, 2.4)),
    ],
    pads: pads(-17.5, 0, -12.5, 15),
    spawns: spawns([-23.5, 0, 0], [-23.5, 0, 3.5], [-23.5, 0, -3.5], [-23.5, 0, -7]),
  },
  {
    name: 'Lemon Jelly', fits: [1, 2],
    text: 'A small room with walls of jelly. You are light, and they throw you back.',
    palette: { sky: '#0a5a4a', low: '#7f9a1a', body: '#7a7a10', top: '#c2c02c', cover: '#a8b82a', glow: '#fbffc0', accent: '#ff3fa8', field: '#12c86a' },
    boxes: [
      floor(0, 0, 0, 24, 19, 1.8),
      ...pair(bouncy(cover(-11.4, 0, 0, 1.2, 4, 11))), ...pair(bouncy(cover(0, 0, -8.9, 14, 4, 1.2))),
      ...pair(bouncy(cover(-3.6, 0, 0, 1.4, 2.4, 3.6))),
      ...pair(floor(-5.5, 3.6, -5, 5, 4, 0.7)), floor(0, 6.6, 0, 6, 5, 0.8),
      ...pair(cover(-6.4, 0, 4.7, 2.4, 1.3, 1.4)),
    ],
    zones: [{ min: v3(-12, -2, -9.5), max: v3(12, 14, 9.5), gravity: 0.5 }],
    spawns: spawns([-9, 0, 0], [-9, 0, 3], [-9, 0, -3], [-9, 0, 6]),
  },
  {
    name: 'Thin Ice', fits: [1, 2],
    text: 'A frozen pond. You slide, and the middle breaks when somebody shoots at it.',
    palette: { sky: '#1a2a5a', low: '#a82a4a', body: '#24344e', top: '#c8c0a8', cover: '#b8ac94', glow: '#e8f6ff', accent: '#5dffa0', field: '#e01a2a' },
    boxes: [
      ...pair(floor(-11, 0.9, -10, 7, 6, 2)), ...pair(floor(-11, 0.9, 10, 7, 6, 2)),
      ...pair(ice(floor(0, 0, -10.2, 15, 5.4))), ...pair(ice(floor(-10.4, 0, 0, 5.8, 14))),
      ...[-5, 0, 5].flatMap((x) => [-5, 0, 5].flatMap((z) => (x || z ? [glass(ice(floor(x, 0, z, 4.9, 4.9, 0.4)))] : []))),
      ice(floor(0, 0, 0, 4.9, 4.9, 2.4)), cover(0, 0, 0, 2, 2.6, 2),
      ...pair(cover(-11, 0.9, -9.6, 2.4, 1.5, 1.4)), ...pair(cover(-10.6, 0, 2.4, 1.4, 2.2, 3)), ...pair(cover(2.8, 0, -10.6, 3, 1.4, 1.4)),
    ],
    spawns: spawns([-13, 0.9, -11.5], [-13, 0.9, 11.5], [-9, 0.9, -11.6], [-9, 0.9, 11.6]),
  },
  {
    name: 'Pinball', fits: [2, 3],
    text: 'Bumpers throw you across the table. Three of them come up and go down again.',
    palette: { sky: '#3a0410', low: '#8a6a3a', body: '#7a0a1c', top: '#b80f3a', cover: '#d0c49a', glow: '#fff6d8', accent: '#3dff9a', field: '#b81aff' },
    boxes: [
      floor(0, 0, 0, 34, 20, 3.4),
      ...pair(bouncy(cover(0, 0, -9.4, 26, 1.7, 1.2))),
      ...pair(bouncy(cover(-8, 0, -4.2, 2, 1.7, 2))), ...pair(bouncy(cover(-8, 0, 4.2, 2, 1.7, 2))), ...pair(bouncy(cover(-12, 0, 0, 1.4, 1.7, 3))),
      move(bouncy(cover(0, -2.55, 0, 2.6, 2.5, 2.6)), 0, 2.5, 0, 9, 0.5, 0.35),
      ...pair(move(bouncy(cover(-4.6, -2.55, 0, 2, 2.5, 2)), 0, 2.5, 0, 9, 0, 0.35)),
      ...pair(floor(-2.5, 3.9, -6.4, 11, 3.4, 0.7)),
    ],
    pads: pads(-10.5, 0, -7, 18),
    spawns: spawns([-15.4, 0, 0], [-15.4, 0, 3.4], [-15.4, 0, -3.4], [-15.4, 0, 6.8]),
  },
  {
    name: 'Ski Lift', fits: [2, 3],
    text: 'Two icy mountains and a valley. Slide down, or take a gondola across.',
    palette: { sky: '#021a1c', low: '#0f8a5a', body: '#1c2c3c', top: '#6fa07c', cover: '#1f6a4a', glow: '#d8ffe8', accent: '#ffe23d', field: '#8a2dff' },
    boxes: [
      ...pair(floor(-24.5, 6, 0, 9, 16, 3)), ...pair(ice(floor(-17, 4, 0, 6, 18, 3))), ...pair(ice(floor(-11.5, 2, 0, 5, 20, 3))),
      floor(0, 0, 0, 18, 22, 1.8),
      ...pair(move(floor(-13.5, 7.7, -5, 5, 4.4, 0.8), 27, 0, 0, 22)),
      ...pair(cover(-23, 6, 0, 1.4, 1.5, 5)), ...pair(cover(-22, 6, -6, 2.4, 1.3, 1.4)), ...pair(cover(-17, 4, 6, 1.4, 1.5, 3)),
      ...pair(cover(-4, 0, -4, 2, 2.6, 2)), ...pair(cover(-4.5, 0, 6, 4, 1.4, 1.4)), cover(0, 0, 0, 1.6, 2.6, 5),
    ],
    spawns: spawns([-26.5, 6, 0], [-26.5, 6, 3.5], [-26.5, 6, -3.5], [-26.5, 6, 6.5]),
  },
  {
    name: 'Treehouse', fits: [2, 4],
    text: 'Branches wind up around a huge tree. The higher you sit, the more people see you.',
    palette: { sky: '#032a1a', low: '#5ab02a', body: '#1c3a12', top: '#3f8a1e', cover: '#2f6a14', covers: ['#2f6a14', '#5a3a2a'], glow: '#e8ff7a', accent: '#ff5fd0', field: '#7a3dff' },
    boxes: [
      floor(0, 0, 0, 30, 26, 1.8), ...pair(cover(-2.6, 11.4, 0, 5.2, 3.4, 9)), ...pair(cover(-1.25, 0, 0, 2.5, 11.4, 5)),
      ...pair(floor(-6.5, 3, -5, 7, 6, 0.8)), ...pair(floor(-7, 5.8, 4, 6, 7, 0.8)), ...pair(floor(0, 8.6, 7, 8, 6, 0.8)),
      ...pair(floor(-21, 3, 0, 8, 12, 4.4)), ...pair(floor(-14.5, 5.8, -9.5, 6, 6, 0.8)),
      ...pair(cover(-21, 3, 0, 1.4, 1.5, 5)), ...pair(cover(-10, 0, -9, 2.4, 1.4, 2.4)), ...pair(cover(-10, 0, 2, 1.4, 2.4, 4)), ...pair(cover(-2, 0, 9, 4, 1.4, 1.4)), ...pair(cover(-6, 3, -6, 1.2, 1.2, 2)),
    ],
    pads: pads(-4, 0, 10.5, 20),
    spawns: spawns([-23.5, 3, 0], [-23.5, 3, 3.5], [-23.5, 3, -3.5], [-19, 3, 5]),
  },
  {
    name: 'Pyramid', fits: [2, 4],
    text: 'Everybody wants the top, and everybody sees who has it.',
    palette: { sky: '#0a4a5a', low: '#a08a4a', body: '#6a5a2a', top: '#cfc79a', cover: '#6a5a30', glow: '#fff4c0', accent: '#2dffb0', field: '#c01a8a' },
    boxes: [
      floor(0, 0, 0, 48, 34, 1.8), floor(0, 1.6, 0, 28, 22, 1.6), floor(0, 3.2, 0, 19, 15, 1.6), floor(0, 4.8, 0, 10, 8, 1.6),
      ...pair(cover(-3.6, 4.8, 2.6, 1.2, 2.6, 1.2)), ...pair(cover(-3.6, 4.8, -2.6, 1.2, 2.6, 1.2)),
      ...pair(cover(-18.5, 0, 0, 1.6, 2.4, 6)), ...pair(cover(-17, 0, -11, 2, 5, 2)), ...pair(cover(-17, 0, 11, 2, 5, 2)), ...pair(cover(-5, 0, -14, 4, 1.4, 1.6)),
      ...pair(cover(-11.8, 1.6, -5, 1.4, 1.3, 3)), ...pair(cover(-7, 3.2, 5, 2.4, 1.3, 1.4)), ...pair(cover(-22, 0, 7, 2.4, 1.3, 2.4)),
    ],
    pads: pads(3, 0, -12.6, 19),
    spawns: spawns([-22, 0, 1.8], [-22, 0, -1.8], [-22, 0, 4.6], [-22, 0, -5]),
  },
  {
    name: 'Slap Shot', fits: [3, 4],
    text: 'An ice rink with bouncy boards. Getting going is slow, stopping is slower.',
    palette: { sky: '#10103a', low: '#c03050', body: '#2a3050', top: '#c01440', cover: '#c0b8a0', glow: '#eef6ff', accent: '#d00020', field: '#20c060' },
    boxes: [
      ice(floor(0, 0, 0, 50, 27, 1.8)),
      ...pair(bouncy(cover(0, 0, -13, 44, 1.3, 1))), ...pair(bouncy(cover(-24.5, 0, 0, 1, 1.3, 20))),
      ...pair(floor(0, 1.6, -16.5, 26, 5, 3)),
      ...pair(glass(cover(-20.5, 0, 0, 0.5, 2.4, 6))), ...pair(glass(cover(-19.2, 0, 3, 2.2, 2.4, 0.5))), ...pair(glass(cover(-19.2, 0, -3, 2.2, 2.4, 0.5))),
      ...pair(move(cover(-4.5, 0, -7.15, 2.6, 2.2, 4.6), 0, 0, 14.3, 12)), // 3.05 m beside the boards, for the largest players
      ...pair(cover(-11, 0, -6, 2.2, 1.4, 2.2)), ...pair(cover(-11, 0, 6, 2.2, 2.4, 2.2)), ...pair(cover(-6, 1.6, -17, 3, 1.3, 1.2)),
    ],
    spawns: spawns([-22.4, 0, 0], [-22.4, 0, 4.5], [-22.4, 0, -4.5], [-22.4, 0, 8]),
  },
  {
    name: 'Occupied', fits: [1, 3],
    text: 'Doors hide you, but not your feet. The toilets throw you over the walls.',
    palette: { sky: '#1c1450', low: '#5a4aa8', body: '#4a4468', top: '#b4bf8c', cover: '#6a3fb0', glow: '#f6ffe0', accent: '#ff4a9a', field: '#28c070' },
    boxes: [
      ...pair(floor(-8.5, 0, 0, 9, 17)), ...pair(floor(0, 0, -5.5, 8, 6)), ice(floor(0, 0, 0, 8, 5)),
      ...pair(wall(0, -8.8, 27.2, 0.6)), ...pair(wall(-13.3, 0, 0.6, 17)),
      ...NEAR.boxes, ...basin(-6.6, 1.4, 4.4), ...sign(-2.4, -1.4), ...pair(skin('cupboard', floor(-11.4, 2.4, 7.3, 3.2, 2.4, 2.4))),
    ],
    pads: NEAR.pads, belts: belts(-11.6, 0, 1.4, 2.4, 9, 0, 5),
    spawns: spawns([-8.2, 0, -5.5], [-5, 0, -5.5], [-11.4, 0, -5.5], [-1.8, 0, -5.5]), // two in the last one would see each other
    large: {
      boxes: [
        ...pair(floor(-16.5, 0, 0, 3, 25)), ...pair(floor(-11, 0, -7.75, 8, 9.5)), ...pair(floor(-11, 0, 7.75, 8, 9.5)), floor(0, 0, 0, 14, 25), ...pair(ice(floor(-11, 0, 0, 8, 6))),
        ...pair(wall(0, -12.8, 37.2, 0.6)), ...pair(wall(-18.3, 0, 0.6, 25)),
        ...FAR.boxes, ...MIDDLE.boxes, cover(0, 0, 0, 10, 2.8, 0.4), ...pair(cover(-4.8, 0, 2.5, 0.4, 2.8, 4.6)),
        ...basin(-9.4, 6.4, 5), ...sign(-8, -2.2), ...pair(skin('cupboard', floor(-16.2, 2.4, 10.8, 3.6, 3.4, 2.4))),
      ],
      pads: [...FAR.pads, ...MIDDLE.pads], belts: belts(-16.4, 0, 2.4, 2.4, 9, 0, 5),
      spawns: spawns([-16.4, 0, -9.5], [-10, 0, -9.5], [-3.6, 0, -9.5], [-13.2, 0, -9.5]),
    },
  },
  {
    name: 'Doll Shop', fits: [1, 4],
    text: 'The dolls look just like you. Stand still, but not for long: they notice.',
    palette: { sky: '#12403a', low: '#8a2a5a', body: '#8a5a34', top: '#d8c8a0', cover: '#e8559a', covers: ['#3fae7a', '#7a4ac0', '#f4ea70', '#e8559a'], glow: '#fff3d8', accent: '#e8307a', field: '#7a2ae0' },
    boxes: [
      floor(0, 0, 0, 32, 25, 1.6), skin('stage', floor(0, 1, 0, 5.6, 5.6, 1)),
      ...pair(floor(-4.4, 1.2, -9.2, 9, 2.2, 1.2)), ...pair(floor(-4.4, 2.6, -11.4, 9, 2.2, 2.6)),
      ...pair(gift(-12, 0, 0.6, 2.2, 2.4)), ...pair(gift(-7, 0, -1.4, 2, 1.4)), ...pair(gift(5.6, 0, -10.4, 2.4, 2.4)), ...pair(gift(-9.4, 0, 7.4, 1.8, 1.4)),
      ...dolls([-7, 1.2, -9.2], [-4.4, 1.2, -9.2], [-1.8, 1.2, -9.2], [-5.6, 2.6, -11.4], [-1.6, 2.6, -11.4], [-10.6, 0, -3.4], [-7.4, 0, 4.4], [-3.6, 0, -3.6], [-1.6, 1, 0.8], [5.4, 0, -6.6], [-11.6, 0, 6.8]),
    ],
    pads: pads(9, 0, -10.8, 15),
    spawns: spawns([-14.4, 0, 0.6], [-14.4, 0, 3.6], [-14.4, 0, -3], [-14.4, 0, 8]),
    large: {
      boxes: [
        floor(0, 0, 0, 48, 34, 1.8), skin('stage', floor(0, 1, 0, 7, 7, 1)), ...pair(floor(-8.5, 1.2, -13.6, 13, 2.4, 1.2)), ...pair(floor(-8.5, 2.6, -15.9, 13, 2.2, 2.6)),
        ...pair(gift(-19.4, 0, -1.2, 2.4, 2.4)), ...pair(gift(-16.4, 0, 8.6, 2.2, 2.4)), ...pair(gift(-8, 0, -8, 2, 1.4)), ...pair(gift(4.4, 0, -12, 2.6, 2.6)),
        ...pair(gift(-6.4, 0, 6.6, 2, 1.4)), ...pair(gift(-2.4, 0, 8, 2, 2.4)), ...pair(cover(-12.4, 0, -0.4, 1.4, 2.4, 4.4)), ...pair(cover(-10.6, 0, 11.6, 5, 1.3, 1.4)),
        ...dolls(
          [-13, 1.2, -13.6], [-10, 1.2, -13.6], [-7, 1.2, -13.6], [-4, 1.2, -13.6], [-11.4, 2.6, -15.9], [-5.6, 2.6, -15.9], [-17, 0, -6.6], [-14.6, 0, 3], [-10.4, 0, -4],
          [-9, 0, 8.4], [-5, 0, -8.6], [-6.4, 0, 3.4], [-18, 0, 12], [-1, 0, 12.8], [-1.8, 1, -1.8], [1.8, 1, -1.8], [-19.4, 0, 6.4],
        ),
        gift(0, 1, 0, 1.6, 2.4),
      ],
      pads: pads(8, 0, -14.4, 15),
      spawns: spawns([-22.4, 0, 0], [-22.4, 0, -3], [-22.4, 0, 4.4], [-22.4, 0, -6]),
    },
  },
  {
    name: 'Last Bus', fits: [1, 4],
    text: 'An empty square. The only cover drives away without you.',
    palette: { sky: '#0c2a3c', low: '#2a6a5a', body: '#3a3f52', top: '#8a8478', cover: '#b8304a', covers: ['#b8304a', '#a8d83a'], glow: '#fff6b0', accent: '#ff4fa0', field: '#35d060' },
    boxes: [floor(0, 0, 0, 34, 32, 1.8), ...bus(-5, -7.8, 11, 15.6, 14)],
    spawns: spawns([-10, 0, -8], [-10, 0, -10.5], [-13, 0, -9], [-13, 0, -11.5]),
    large: {
      boxes: [floor(0, 0, 0, 46, 40, 1.8), ...bus(-12, -9, 12, 18, 17, true), ...bus(5, -12, 10, 24, 21)],
      spawns: spawns([-17, 0, -7], [-17, 0, -9.5], [-17, 0, -12], [-17, 0, -14.5]),
    },
  },
  {
    name: 'Chessboard', fits: [1, 4],
    text: 'Only the dark squares are there. Rooks slide by and hide you for a while.',
    palette: { sky: '#4a1a2a', low: '#2a6a7a', body: '#1a5a3a', top: '#5ac878', cover: '#fff6dc', glow: '#fffbe0', accent: '#ffe23d', field: '#8a2af0' },
    boxes: [...board(8, 6), ...rook(at8(1, 2), 8.8, 0, 9), ...queen(at8(2, 3)), ...pawn(at8(2, 1)), ...queen([-11, 9.6]), ...pawn(at8(3, 0)), ...pawn(at8(2, 5))],
    pads: pads(-12.4, 0, -14.9, 16),
    spawns: spawns([-15.4, 0, 4.4], [-15.4, 0, 11.6], [-15.4, 0, -7], [-15.4, 0, 1]),
    large: {
      boxes: [
        ...board(10, 8, (i, k) => (k < 3 || i < 3 || i > 6 ? 0 : i === 4 || i === 5 ? 2.4 : 1.2)),
        ...rook(at10(2, 1), 17.6, 0, 17), ...rook(at10(1, 2), 0, 21.6, 20), ...queen([-10, -2.7]), ...queen([-10, 8.1]),
        ...pawn(at10(3, 0)), ...queen(at10(7, 0)), ...queen(at10(3, 2)), ...queen(at10(3, 4), 1.2), ...pawn(at10(4, 3), 2.4),
      ],
      pads: pads(-0.8, 0, 20.3, 16),
      spawns: spawns([-19.8, 0, -13.5], [-19.8, 0, -4.4], [-19.8, 0, 8.8], [-19.8, 0, 18.9]),
    },
  },
  {
    name: 'Dirty Dishes', fits: [1, 4],
    text: 'High stacks of plates. Shoot the one your opponent stands on. Pads lead back up.',
    palette: { sky: '#2a1a5a', low: '#3a8a8a', body: '#2a3a4a', top: '#3a5a5a', cover: '#d02a6a', covers: ['#d6d43a', '#d02a6a'], glow: '#f4ffe0', accent: '#ff6ad5', field: '#12b890' },
    boxes: [
      floor(0, 0, 0, 36, 26, 1.8),
      ...plates(3.7, 5, ['xx.xxx', 'xxxx.x', 'x.xxxx', 'xxx.xx']), ...plates(7.4, 5, ['.xxxx', 'xx.xx', 'xxxx.']), ...plates(11.1, 5, ['xx.xx', 'xx.xx']),
      ...pot(-2.5, -7.5), ...cups(0, 0), ...bottle(-6.6, 3.3), ...bottle(-6.6, -3.3),
      ...pair(skin('sponge', cover(-10, 0, 5, 4.5, 1.4, 3))), ...pair(skin('sponge', cover(-10, 0, -6, 1.6, 2.4, 3))),
    ],
    pads: [...pads(-16.4, 0, 0, 24.6), ...pads(-7.5, 0, 11.6, 24.6), ...pads(-16.4, 0, 10, 16)],
    spawns: spawns([-11.7, 11.1, -2.8], [-11.7, 11.1, 2.8], [-9.3, 11.1, -2.8], [-9.3, 11.1, 2.8]),
    large: {
      boxes: [
        floor(0, 0, 0, 52, 30, 1.8),
        ...plates(3.7, 5.6, ['xx.xxx.x', 'x.xxxxx.', '.xxxxx.x', 'x.xxx.xx']), ...plates(7.4, 5.6, ['x', '.', 'x']),
        ...[-14, 14].flatMap((x) => [...plates(7.4, 5.6, ['xxx', 'x.x', 'xxx'], x), ...plates(11.1, 5.6, ['xx', 'xx'], x)]),
        ...pot(-8.4, -8.4), ...pot(-19.6, 2.8), ...cups(0, 0), ...cups(-14, 0), ...bottle(-7.4, 3.3), ...bottle(-7.4, -3.3),
        ...pair(skin('sponge', cover(-6, 0, 7, 5, 1.4, 3))), ...pair(skin('sponge', cover(-16, 0, -7, 1.6, 2.4, 4))),
      ],
      pads: [...pads(-24.3, 0, 7, 24.6), ...pads(-14, 0, -13.1, 24.6), ...pads(0, 0, 13.1, 20)],
      spawns: spawns([-17.4, 11.1, -2.8], [-17.4, 11.1, 2.8], [-10.8, 11.1, -2.8], [-10.8, 11.1, 2.8]),
    },
  },
  {
    name: 'Baguette', fits: [1, 4],
    text: 'One long sandwich with bites in it. A step to the side is a fall.',
    palette: { sky: '#1a4a6a', low: '#c84a6a', body: '#a8642a', top: '#cbbd86', cover: '#e6e05a', covers: ['#e6e05a', '#b8304a', '#5fb83a'], glow: '#fffbe6', accent: '#6dff8a', field: '#e0286a' },
    boxes: [
      loaf(-4, 4, 0.8, 6),
      ...[loaf(-7.5, -4, -1.6, 5.6), loaf(-11, -7.5, 0, 5.8), loaf(-13.5, -11, 0, 3, 1.4), loaf(-19, -13.5, 0, 5.8), loaf(-20.5, -19, -0.6, 4)].flatMap(pair),
      ...pair(cheese(-2.6, 0.8, 1.2, 0.8, 2.3, 3.6)), ...pair(tomato(-9.2, 0, -1.4)), ...pair(leaf(-14.6, 0, -1.1, 0.8, 2.3, 3.4)),
    ],
    pads: pads(-6, -1.6, -1.6, 17, 1.8),
    spawns: spawns([-17.6, 0, -0.6], [-16.2, 0, 1.6], [-18.2, 0, 1.7], [-16.2, 0, -1.8]),
    large: {
      boxes: [
        loaf(-6, 6, 2.6, 6.4, 0, true),
        ...[
          loaf(-7, -3.2, 0, 6), loaf(-10.5, -7, -1.8, 5.8), loaf(-15, -10.5, 0, 6.4), loaf(-18, -15, 0, 3.4, -1.5), loaf(-25.5, -18, 0, 6.4), loaf(-27, -25.5, -0.6, 4.4),
          loaf(-9.5, -6, 0.2, 5.8, 0, true), loaf(-15.5, -9.5, 2.6, 6.4, 0, true), loaf(-17, -15.5, 2, 4.4, 0, true),
        ].flatMap(pair),
        ...pair(floor(-9.6, 1.3, -8.6, 5, 5, 0.7)), ...pair(floor(-9.6, 1.3, 8.6, 5, 5, 0.7)),
        ...pair(cheese(-5.4, 0, -1.1, 0.8, 2.3, 3.6)), ...pair(tomato(-13, 0, 1.7)), ...pair(leaf(-18.9, 0, 1.1, 0.8, 2.4, 4)),
        ...pair(cheese(-1.2, 2.6, 3.8, 2.8, 1.4, 0.8)), ...pair(tomato(-11.8, 0, -2)), ...pair(leaf(0.8, 2.6, -11.4, 3, 1.5, 0.8)),
      ],
      pads: [...pads(-8.8, -1.8, 1.7, 18, 1.8), ...pads(1.7, 0.2, -7.8, 16, 1.8)],
      spawns: spawns([-23.6, 0, 1], [-21.4, 0, 2.2], [-23.6, 0, -2], [-21.4, 0, -0.6]),
    },
  },
  {
    name: 'The Archive', fits: [1, 4],
    text: 'Quiet, please. The shelves slide, and the aisle you hide in opens.',
    palette: { sky: '#2c2440', low: '#b0a0b8', body: '#3a2a2a', top: '#4f7a5a', cover: '#7a4a34', glow: '#fff0c0', accent: '#ff4f9a', field: '#a89010' },
    boxes: [
      floor(0, 0, 0, 38, 28, 1.8), ...[-10.2, -3.4, 3.4, 10.2].flatMap((x, i) => shelf(x, -6.9, 8.2, 'x', (i % 2) * 0.5)),
      ...desk(0, 0), ...globe(-8.4, 0.6), ...pile(-3.4, -13, 1.4), ...pile(8, -13, 2.4),
    ],
    spawns: spawns([-16.6, 0, -8.4], [-16.6, 0, 8.4], [-16.6, 0, -5], [-16.6, 0, 5]),
    large: {
      boxes: [
        floor(0, 0, 0, 52, 34, 1.8), ...[-17.8, -11].flatMap((x, i) => [...shelf(x, -8.5, 11, 'x', i * 0.5), ...shelf(x, 8.5, 11, 'x', 0.5 - i * 0.5)]), ...[-3.9, 3.9].flatMap((x) => [...shelf(x, -12.8, 4.4, 'z', 0), ...shelf(x, -6, 4.4, 'z', 0.5)]),
        ...desk(0, 0, 4.4), ...desk(-15, 0), ...globe(-7.4, 0), ...pile(-21.8, 0, 2.4), ...pile(-11, -16, 1.4), ...pile(8, -16, 2.4),
      ],
      spawns: spawns([-23.4, 0, -11.5], [-23.4, 0, -7.5], [-23.4, 0, 7.5], [-23.4, 0, 11.5]),
    },
  },
  {
    name: 'Checkout', fits: [1, 4],
    text: 'The belts run off the edge, with everybody who stands on them.',
    palette: { sky: '#2a0a4a', low: '#a8e030', body: '#4a4a58', top: '#c4c8a8', cover: '#6a5a78', glow: '#fffce0', accent: '#ff2f6a', field: '#6a3ae0' },
    boxes: [
      floor(0, 0, 0, 34, 24.6, 1.8), ...till(-8.5, 0), ...till(-7, -6.9), ...till(-7, 6.9), ...sweets(-11.6, -6.9), ...sweets(-11.6, 6.9),
      ...goods('pineapple', 0, 0), ...goods('milk', -1.6, -3.5), ...goods('flakes', 5.6, -10.3), ...goods('tin', 1.6, -6.9),
    ],
    belts: [...lane(-17, 17, [[-4.2, 1]], -3.5, 4, -4), ...lane(-17, 17, [[3, 8.2]], -10.3, 4, 4)],
    spawns: spawns([-14.6, 0, 0], [-14.6, 0, -6.9], [-14.6, 0, 6.9], [-12.2, 0, 0]),
    large: {
      boxes: [
        floor(0, 0, 0, 46, 33.4, 1.8), floor(0, 3.8, 0, 5, 27, 0.8), ...pair(skin('offer', cover(-2.1, 3.8, -7, 0.8, 1.3, 6))), skin('offer', cover(0, 3.8, 0, 0.8, 1.5, 3)),
        ...pair(cover(0, 0, -12, 1.6, 3, 1.6)), ...[-6, 0, 6].flatMap((z) => till(-15, z)), ...till(-13, 12), ...sweets(-19, -6), ...sweets(-19, 6),
        ...goods('pineapple', 0, 0), ...goods('flakes', 0, -6), ...goods('milk', -8.4, -3), ...goods('tin', 9.6, -3), ...goods('flakes', -11.4, -9), ...goods('milk', 9.6, -9), ...goods('tin', -4.6, -15), ...goods('pineapple', -8, 0),
      ],
      pads: pads(-4.6, 0, 6, 17),
      belts: [...lane(-23, 23, [[-11, -6], [7, 12]], -3, 3.4, -4), ...lane(-23, 23, [[-14, -9], [7, 12]], -9, 3.4, 4), ...lane(-23, 23, [[-7, -2]], -15, 3.4, -4)],
      spawns: spawns([-21, 0, 0], [-21, 0, -6], [-21, 0, 6], [-20, 0, 12]),
    },
  },
  {
    name: 'Overpacked', fits: [1, 4],
    text: 'A parcel in a parcel in a parcel. Every shot unpacks it a bit more.',
    palette: { sky: '#4a1a3a', low: '#d890a8', body: '#7a5a3a', top: '#867052', cover: '#6f3cc0', glow: '#fff4d0', accent: '#ff3f9a', field: '#1fa84a' },
    boxes: [
      floor(0, 0, 0, 26, 21, 1.8), paper(0, 1.2, 0, 14, 12, 1.2), paper(0, 2.4, 0, 6.6, 6, 1.2), ...pair(skin('flap', floor(-16, 0, 0, 6, 17, 0.8))), ...pair(skin('flap', floor(0, 0, -13, 21, 5, 0.8))),
      ...parcel(0, 0, 0, 25.4, 20.4, 4, 3, [1], [1]), ...parcel(0, 1.2, 0, 13.4, 11.4, 3, 2, [2], [0]), ...parcel(0, 2.4, 0, 6, 5.4, 1, 1),
      ...pair(skin('box', cover(-15.4, 0, 0, 1.2, 2.4, 4.4))), skin('duck', cover(0, 2.4, 0, 2, 1.7, 1.5)),
      ...angle(-6, 1.2, 5, 1, -1), ...peanut(-9.6, 0, -4, 'z'), ...peanut(3, 0, -8), ...peanut(-9, 0, 7.4), ...peanut(-4.8, 1.2, -1.2, 'z'),
    ],
    spawns: spawns([-17.4, 0, 0], [-17.4, 0, 3], [-17.4, 0, -3], [-17.4, 0, 6]),
    large: {
      boxes: [
        floor(0, 0, 0, 44, 28, 1.8), ...pair(skin('flap', floor(-25, 0, 0, 6, 22, 0.8))), ...pair(skin('flap', floor(0, 0, -16.4, 34, 4.8, 0.8))), ...parcel(0, 0, 0, 43.4, 27.4, 5, 3, [1, 3], [1]),
        ...pair(paper(-13, 1.2, -6, 11, 10, 1.2)), ...parcel(-13, 1.2, -6, 10.5, 9.5, 2, 2, [1], [0]), ...parcel(13, 1.2, 6, 10.5, 9.5, 2, 2, [1], [0]),
        paper(0, 1.2, 0, 12, 14, 1.2), ...parcel(0, 1.2, 0, 11.5, 13.5, 2, 2, [0], [1]), paper(0, 2.4, 0, 5, 5.4, 1.2), ...parcel(0, 2.4, 0, 4.5, 4.8, 1, 1), skin('duck', cover(0, 2.4, 0, 2, 1.7, 1.5)),
        ...pair(paper(-13, 0.8, 7.5, 9, 8, 0.8)), ...angle(-16.4, 0.8, 10.4, 1, -1), ...angle(-16.8, 1.2, -9.4, 1, 1), ...angle(4.8, 1.2, 5.6, -1, -1),
        ...peanut(-12, 1.2, -3.4), ...peanut(-7, 0, 1.4, 'z'), ...peanut(-3, 0, -10), ...peanut(-10.6, 0.8, 6), ...peanut(-20, 0, 3, 'z'), ...peanut(-4.4, 1.2, 3.6, 'z'),
        ...pair(skin('box', cover(-24, 0, 0, 1.2, 2.4, 5))), ...pair(skin('box', cover(-24, 0, 7.4, 1.2, 2.4, 4))), ...pair(skin('box', cover(-24, 0, -7.4, 1.2, 2.4, 4))),
      ],
      spawns: spawns([-26, 0, 1.6], [-26, 0, -1.6], [-26, 0, 7.4], [-26, 0, -7.4]),
    },
  },
  {
    name: 'Bad Neighbours', fits: [1, 4],
    text: 'Two houses, one narrow street, and everybody can look inside.',
    palette: { sky: '#12204a', low: '#e0d0a0', body: '#c0a89c', top: '#a89c8c', cover: '#8a2f6a', glow: '#fff0b8', accent: '#ff4f9a', field: '#1fa08a' },
    boxes: [
      ...house(3.2, 6.4, 4, 15), floor(0, 0, 0, 3, 6, 1.2), ...inner(-9.4, 0, 0, 7.4), ...inner(-9.4, 4, 1.6, 7),
      ...pane(-3.4, 0, -4.8, 4.6), ...pane(-3.4, 0, 5.4, 3.6), ...pane(-3.4, 4, 0, 5.4),
      ...sofa(-5.4, 0, 0.8), ...fridge(-6.6, 0, -5.4), ...bath(-5.6, 4, -1.4), ...wardrobe(-6.8, 4, 2.8), ...chimney(-8, 8, -4.6), ...speaker(-4.6, 8, 3.4), ...sofa(-5, 8, -2.4), ...gnome(-12.8, 6.6),
      ...plank(4, -5.6, 6.4),
    ],
    pads: [...pads(-11.6, 0, -6, 18), ...pads(-11.2, 0, 5.8, 22.5), ...pads(0, 0, 2.2, 22.5, 1.4)],
    spawns: spawns([-11.8, 0, -1.4], [-11.8, 0, 1.4], [-11.8, 0, -3.3], [-11.8, 0, 3.3]),
    large: {
      boxes: [
        ...house(4, 7, 4.6, 34), floor(0, 0, 0, 4, 9, 1.2), ...[-8, 8].flatMap((z) => inner(-10.8, 0, z, 10)), ...inner(-10.8, 4, -6.4, 9), ...inner(-10.8, 4, 6.4, 9),
        ...pane(-4.2, 0, -14, 5), ...pane(-4.2, 0, 7, 5), ...pane(-4.2, 4, -4.6, 5), ...pane(-4.2, 4, 14, 5),
        ...sofa(-6.4, 0, -8), ...fridge(-7.4, 0, -1.8), ...wardrobe(-7.6, 0, 5.6), ...sofa(-6.4, 0, 12.6), ...bath(-6.4, 4, -13.4), ...wardrobe(-7.4, 4, -4.6), ...sofa(-6.4, 4, 1.6), ...fridge(-7.4, 4, 13.4),
        ...chimney(-9.4, 8, -9), ...speaker(-5.6, 8, -7), ...speaker(-5.6, 8, 5), ...sofa(-6.6, 8, 11), ...bath(-7.4, 8, -1), ...gnome(-14.6, -5), ...gnome(-14.6, 8.4),
        ...pair(skin('hedge', cover(-0.9, 0, -2.7, 1, 1.4, 3))), ...plank(4, -9, 8), ...plank(8, -14, 8),
      ],
      pads: [...pads(-13.4, 0, -15, 18), ...pads(-13, 0, 0, 22.5), ...pads(-13.4, 0, 15, 18), ...pads(1.2, 0, -2.7, 22.5, 1.6)],
      spawns: spawns([-13.2, 0, -11], [-13.2, 0, -7], [-13.2, 0, 5.4], [-13.2, 0, 11]),
    },
  },
  {
    name: 'Say Aaah', fits: [2, 4],
    text: 'You fight inside a mouth. Hide behind the teeth, and do not run into the tongue.',
    palette: { sky: '#241044', low: '#8a2a50', body: '#a8385a', top: '#f0a8c0', cover: '#e0507a', glow: '#fff4d8', accent: '#3dffa8', field: '#e02a7a' },
    boxes: [
      ...mouth(34, 24, 3.4, 17, 3.4), ...upper(-8.6, -7.2, -3.6, 0, 3.6, 7.2),
      ...lower(-6.9, [-6.4]), ...lower(-6.9, [-2.8], 2.2, 'rotten'), ...lower(-6.9, [4.4], 2.2, 'gold'), ...lower(-6.9, [8.2], 1.4),
      ...tonsils(-11.8, -3.2, 0, 3.2), tongue(11, 1.2, 9), tongue(7.6, 2.3, 6),
    ],
    pads: [...pads(-10.8, 0, -9, 18.5, 2.2), ...pads(-10.8, 0, 9, 18.5, 2.2)],
    spawns: spawns([-14.4, 0, -1.2], [-14.4, 0, 1.2], [-14.4, 0, 3.4], [-14.4, 0, -3.4]),
    large: {
      boxes: [
        ...mouth(48, 32, 5, 27, 4.4), ...upper(-11.6, -12, -8.4, -4.8, 4.8, 8.4, 12),
        ...lower(-9.8, [-12.6, -1.8, 5.4, 9]), ...lower(-9.8, [-9], 2.2, 'rotten'), ...lower(-9.8, [1.8], 2.2, 'gold'), ...lower(-9.8, [12.6], 1.4),
        ...tonsils(-18.6, -3.4, 0, 3.4), ...lower(-3.6, [-12.6], 2.4), ...lower(2.4, [-12.6], 2.4),
        tongue(16, 1.2, 12), tongue(12, 2.3, 8), ...pair(skin('pill', cover(-4, 2.3, 1.6, 2.2, 1.4, 2.2))), skin('stick', floor(0, 6, 0, 3, 24, 0.5)),
      ],
      pads: [...pads(-15.8, 0, -11.6, 18.5, 2.4), ...pads(-15.8, 0, 11.6, 18.5, 2.4)],
      spawns: spawns([-21.4, 0, -1.2], [-21.4, 0, 1.2], [-21.4, 0, 3.7], [-21.4, 0, -3.7]),
    },
  },
  {
    name: 'Pop-up Book', fits: [2, 3],
    text: 'An open book. Every ten seconds the page turns, and the castle is a sea.',
    palette: { sky: '#3a2412', low: '#7a4c26', body: '#d8c8a0', top: '#8cb84e', cover: '#8060b8', covers: ['#8060b8', '#1f6a5a', '#a82850'], glow: '#fff6d0', accent: '#2fe0a0', field: '#a03dff' },
    boxes: [
      skin('book', floor(0, 0, 0, 44, 27, 7.8)),
      ...[
        ...tower(-9, -8, 4.8, 4.4), ...rampart(-9, -2.5, 2, 2.8, 6.6), ...tower(-9, 7.2, 3.6, 4), ...rampart(-3.2, 10, 7, 1.4, 1.8), ...rampart(-3, -5, 1.4, 2.4, 4.4), ...rampart(-14.6, 2.2, 1.6, 2.4, 4),
        ...fold(6, false, skin('hull', cover(-3, 0, 0, 6, 1.6, 4)), skin('bow', cover(-7, 0, 0, 2, 2, 2.6)), skin('sail', cover(-1.6, 2.8, 0, 3.2, 3.2, 0.5))),
        ...wave(-13, -6.5, 7.5), ...wave(-4.9, 6.3, 5), ...wave(-5, -9.7, 4.6), ...fold(2.8, false, skin('whale', cover(-14.4, 0, 6.9, 3.6, 1.8, 2.6)), skin('tail', cover(-16.8, 0, 6.9, 1.2, 2.8, 1.4))),
      ].flatMap(pair),
      ...fold(6, false, skin('mast', cover(0, 1.6, 0, 0.6, 1.2, 0.6))),
    ],
    spawns: spawns([-19.4, 0, -1.2], [-19.4, 0, 1.2], [-19.4, 0, 3.6], [-19.4, 0, -3.6]),
  },
  {
    name: 'Plughole', fits: [1, 4],
    text: 'Stand still, and the water takes you down the drain.',
    palette: { sky: '#0c3a4a', low: '#d07ab0', body: '#1f9a8a', top: '#d2d6ba', cover: '#9a4ae0', glow: '#ffd0f0', accent: '#5dffc0', field: '#8a30e8' },
    boxes: [
      // Whatever stands in the water is where a stream begins, or behind something else, so that it stops only few people.
      ...tub(17, 11.5, 3.2, 2.8), ...tap(0, 11.5), ...shampoo(-17.6, 1.5, 0, 1, 11),
      ...duck(-14.5, -9.9), ...soap(15.3, 1.8, 3.2, 2.6), ...shampoo(-6.6, 0, -3.2, 4, 1),
    ],
    belts: water(17, 11.5, 12, 3.2, 2.8),
    spawns: spawns([-19.1, 1.5, -1.4], [-19.1, 1.5, 1.4], [-19.1, 1.5, -4.2], [-19.1, 1.5, 4.2]),
    large: {
      boxes: [
        ...tub(23, 14, 4.5, 3.6), ...tap(-8, 14), ...shampoo(-23.6, 1.5, 0, 1, 14),
        ...duck(-20.5, -12.3), ...soap(21.2, 2.6, 3.4, 3.6), ...soap(-11, -6.5, 5, 3.2), ...duck(1.4, -6.5), ...shampoo(-6.4, 0, -4.4, 4, 1), ...shampoo(-4, 0, -11.4, 3, 1),
      ],
      belts: water(23, 14, 17.6, 4.5, 3.6),
      spawns: spawns([-25.1, 1.5, -1.4], [-25.1, 1.5, 1.4], [-25.1, 1.5, -4.2], [-25.1, 1.5, 4.2]),
    },
  },
  {
    name: 'Kitchen Scales', fits: [1, 4],
    text: 'When one pan goes up, the other one on its beam comes down.',
    palette: { sky: '#0a3038', low: '#1f7a6a', body: '#5a4a6a', top: '#d09aa8', cover: '#7a4ad0', glow: '#fff4c8', accent: '#ff4fc0', field: '#e8203a' },
    boxes: [
      ...pair(floor(-16.9, PAN.middle, 0, 6, 23, 1.6)), ...pair(cover(-15.2, PAN.middle, 0, 1.2, 2.4, 8)),
      floor(0, PAN.middle, 0, 6, 24, 1.6), cover(0, PAN.middle, 0, 2.4, 1.4, 1.4),
      ...bridge(3, 13.9), ...scales(6.1, 8.5, 10.4, 9.8, [(y) => [weight(1, -1.6, 2, 2.3)(y)], (y) => [apple(-1.4, 1.2)(y)]]),
    ],
    spawns: spawns([-18, PAN.middle, -1.2], [-18, PAN.middle, 1.2], [-18, PAN.middle, 3.4], [-18, PAN.middle, -3.4]),
    large: {
      boxes: [
        ...pair(floor(-21.6, PAN.middle, 0, 5.4, 26, 1.6)), ...pair(cover(-20.2, PAN.middle, -3.6, 1.2, 2.4, 5.6)), ...pair(cover(-20.2, PAN.middle, 3.6, 1.2, 2.4, 5.6)),
        floor(0, PAN.middle, 0, 9, 34, 1.6), ...pair(cover(-2.6, PAN.middle, -2, 1.4, 2.3, 3)), ...pair(cover(2.4, PAN.middle, -13, 2, 1.4, 2)),
        ...bridge(4.5, 18.9), ...scales(8.8, 11.6, 13.8, 15.2, [(y) => [weight(-2, -3, 2.4, 2.3)(y), apple(3.4, 4)(y)], (y) => [weight(2.4, 2.6, 2, 1.4)(y), weight(0.2, 2.6, 2.2, 2.3)(y), apple(-3.6, -4)(y)]]),
      ],
      spawns: spawns([-22.4, PAN.middle, -1.4], [-22.4, PAN.middle, 1.4], [-22.4, PAN.middle, 4.4], [-22.4, PAN.middle, -4.4]),
    },
  },
  {
    name: 'Hourglass', fits: [1, 4],
    text: 'Two rooms and one hole between them. Glass in the floor can become a new one.',
    palette: { sky: '#0c1c3a', low: '#2a6a8a', body: '#b0986a', top: '#dcd49a', cover: '#8a4ad0', glow: '#fff2d8', accent: '#4dffb0', field: '#d83a8a' },
    boxes: [
      ...bulbs(15, 12, 8, 6.5), floor(0, 1, 0, 11, 9.2, 1), floor(0, 2, 0, 8.4, 7, 1), floor(0, 3, 0, 5.8, 4.8, 1),
      ...pair(bowl(-8, -3.1, -3, 3.1)), ...pair(bowl(-4.6, -6.5, 4.6, -3.1)), ...pair(bowl(-8, -6.5, -4.6, -3.1, true)), ...pair(bowl(4.6, -6.5, 8, -3.1, true)),
      ...pair(cover(-9.6, 0, 1.6, 1.4, 2.4, 5)), ...pair(cover(-6.4, 0, 9, 3, 1.4, 1.4)), ...pair(cover(8, 0, 8.4, 2.4, 2.4, 2.4)),
      ...pair(cover(-11, SAND.up, -1, 1.2, 2.3, 7)), ...pair(cover(-3, SAND.up, -9.6, 3, 1.4, 1.4)), ...pair(cover(-5.4, SAND.neck, 1.2, 1.4, 1.4, 1.4)),
    ],
    pads: pads(-6.7, 0, -5.4, 26, 1.8),
    zones: [{ min: v3(-3, 1.5, -3.1), max: v3(3, 14.5, 3.1), gravity: 0.5 }],
    spawns: spawns([-12.6, 0, 3], [-13.2, SAND.up, 0.8], [-12.6, 0, -0.6], [-13.2, SAND.up, -2.8]),
    large: {
      boxes: [
        ...bulbs(22, 15, 14, 9), floor(0, 1, 0, 20, 10, 1), floor(0, 2, 0, 17, 7.6, 1), floor(0, 3, 0, 14, 5.2, 1),
        bowl(-1.5, -3, 1.5, 3), ...pair(bowl(-14, -3, -7, 3)), ...pair(bowl(-14, -5.4, 14, -3)), ...pair(bowl(-10.4, -9, -1.8, -5.4)), ...pair(bowl(1.8, -9, 10.4, -5.4)),
        ...[-14, -1.8, 10.4].flatMap((x) => pair(bowl(x, -9, x + 3.6, -5.4, true))),
        ...pair(cover(-14.4, 0, 2, 1.4, 2.4, 6)), ...pair(cover(-13, 0, -7, 2.8, 2.4, 2.8)), ...pair(cover(-5, 0, 11, 4, 2.4, 1.4)), ...pair(cover(6, 0, 11.4, 2.4, 1.4, 2.4)), cover(0, 3, 0, 1.4, 2.4, 3),
        ...pair(cover(-17, SAND.up, 7, 1.2, 2.3, 6.4)), ...pair(cover(-17, SAND.up, -4, 1.2, 2.3, 6.4)), ...pair(cover(-8, SAND.up, 12, 4, 1.4, 1.4)), ...pair(cover(5, SAND.up, 12, 2.4, 2.3, 2.4)), ...pair(cover(-9.4, SAND.neck, 0.6, 1.4, 1.4, 3)),
      ],
      pads: pads(-12.2, 0, 7.2, 26, 1.8),
      zones: [{ min: v3(-7, 1.5, -3), max: v3(7, 14.5, 3), gravity: 0.5 }],
      spawns: spawns([-19.6, 0, 3.6], [-19.8, SAND.up, 7.6], [-19.6, 0, 0], [-19.8, SAND.up, -4.4]),
    },
  },
  {
    name: 'Going Up', fits: [1, 4],
    text: 'A big lift between two houses. Who gets off next, and on which floor?',
    palette: { sky: '#183a6a', low: '#8a7ac8', body: '#3a3050', top: '#a89a78', cover: '#c83a68', covers: ['#c83a68', '#58a838', '#8a5ae0'], glow: '#fff0b0', accent: '#ff5fc0', field: '#28b040' },
    boxes: [
      ...storey(0, 4.2, 18, 10.5), ...pair(floor(0, 0, -7.5, 8.4, 6, BASE)), ...storey(1, 4.2, 14, 9), ...storey(2, 4.2, 11, 9),
      ...doors(4.5, 0, 10.5, [-7.4, 2.4, 7.4]), ...doors(4.5, 1, 9, [-2.4]), ...doors(4.5, 2, 9, [3]), ...lift(8, 8.6, 5.2, 13),
      ...pair(cover(0, 0, -4.8, 5, 1.1, 0.4)), ...sofa(-9, 0, -1.6), ...fridge(-12.6, 0, 6), ...bed(-9, STOREY, 3), ...plant(-7.4, STOREY, -7), ...plant(-8.4, 2 * STOREY, -3), plate(8, 8.6, 13),
    ],
    pads: [...pads(-16, 0, 4, 20), ...pads(-12.6, STOREY, -4, 20)],
    spawns: spawns([-13, 0, -4], [-13, 0, 0], [-16, 0, -7], [-9, 0, -7]),
    large: {
      boxes: [
        ...storey(0, 5.2, 26, 14), ...pair(floor(0, 0, -9.85, 10.4, 8.3, BASE)), ...storey(1, 5.2, 22, 12.5), ...storey(2, 5.2, 16, 12.5), ...pair(floor(0, STOREY, -9, 10.4, 3.4, SLAB)),
        ...doors(5.5, 0, 14, [-9, 2.6, 9]), ...doors(5.5, 1, 12.5, [-9, -2.6, 9]), ...doors(5.5, 2, 12.5, [-6, 6]), ...lift(10, 11, 6.2, 13),
        ...pair(cover(0, 0, -6, 6, 1.1, 0.4)), ...pair(cover(0, 0, -11.6, 3, 1.4, 1.4)),
        ...sofa(-10.6, 0, 2.4), ...sofa(-12, 0, -9), ...fridge(-17.4, 0, 4.4), ...fridge(-10, 0, 10.6), ...plant(-17.4, 0, -5),
        ...bed(-11, STOREY, -4.4), ...bed(-14.4, STOREY, 6.4), ...fridge(-9.2, STOREY, 5), ...plant(-9, 2 * STOREY, 0), ...plant(-12.4, 2 * STOREY, 6.6), ...sofa(-12, 2 * STOREY, -6), plate(10, 11, 13),
      ],
      pads: [...pads(-24, 0, 6, 20), ...pads(-24, 0, -8, 20), ...pads(-18.6, STOREY, -2, 20)],
      spawns: spawns([-20, 0, 1.4], [-20, 0, -2.2], [-20, 0, 5], [-20, 0, -5.8]),
    },
  },
  {
    name: 'Cheese', fits: [1, 4],
    text: 'Inside a block of cheese. Tunnels go along below and across above.',
    palette: { sky: '#2a1050', low: '#9a5ab0', body: '#c8a83a', top: '#ccc870', cover: '#e6e060', glow: '#fff6c0', accent: '#a040f0', field: '#a8a020' },
    boxes: [
      skin('board', floor(0, 0, 0, 41, 33, 1.2)),
      // Below: three tunnels along x, with ways across between them.
      ...[gouda(-17, -13, -9, -10.4), gouda(-4.6, -13, 17, -10.4), gouda(-17, -10.4, -14.4, -2.2), gouda(-17, 2.2, -14.4, 10.4), gouda(-10, -6, -2.2, -2.2), gouda(2.2, -6, 10, -2.2)].flatMap(pair),
      ...grapes(-5.4, 0, -0.9, 1.6, 2.6), ...mouse(-18.8, 8),
      ...[slice(-17, -13, 17, -10), slice(-17, -10, -13, -6.4), slice(-8.6, -10, 17, -6.4), slice(-17, -6.4, 17, -1.8), slice(-17, -1.8, -1.8, 1.8)].flatMap(pair),
      // Above: three tunnels along z.
      ...[gouda(-17, -13, -13, 13, UPPER), gouda(-8.6, -13, 13, -10.4, UPPER), gouda(-8.6, -10.4, -2.2, -3.6, UPPER), gouda(-8.6, 3.6, -2.2, 10.4, UPPER)].flatMap(pair),
      ...grapes(-5, UPPER, 1.2, 1.5, 2.4),
      ...[slice(-17, -13, 17, -7, UPPER * 2), slice(-17, -7, 8.6, -2.4, UPPER * 2), slice(13, -7, 17, -2.4, UPPER * 2), slice(-17, -2.4, -2.4, 2.4, UPPER * 2)].flatMap(pair),
    ],
    pads: pads(-10.8, 0, -8.2, 19.8),
    spawns: spawns([-18.8, 0, 3.4], [-18.8, 0, -0.2], [-18.8, 0, -3.8], [-18.8, 0, -7.4]),
    large: {
      boxes: [
        skin('board', floor(0, 0, 0, 53, 34.8, 1.2)), ...pair(skin('board', floor(-28.25, 0, 0, 3.5, 16, 1.2))),
        ...[
          gouda(-25, -16, -14, -13.4), gouda(-9.6, -16, 25, -13.4), gouda(-25, -13.4, -22.4, -2.4), gouda(-25, 2.4, -22.4, 13.4),
          gouda(-18, -9, -12.4, -2.4), gouda(-8, -9, 8, -5), gouda(12.4, -9, 18, -2.4),
        ].flatMap(pair),
        ...grapes(-6, 0, -1.4, 1.6, 5), ...grapes(-15.2, 0, 1.4, 3, 1.6), ...mouse(-25.7, 8.6),
        ...[
          slice(-25, -16, 25, -13), slice(-25, -13, -12, -9.4), slice(-7.6, -13, 16.6, -9.4), slice(21, -13, 25, -9.4), slice(-25, -9.4, 25, -2.5), slice(-25, -2.5, -3, 2.5),
          gouda(-25, -16, -21, 16, UPPER), gouda(-16.6, -16, 21, -13.4, UPPER), gouda(-16.6, -13.4, -12, -2.4, UPPER), gouda(-16.6, 2.4, -12, 9, UPPER), gouda(-7.6, -13.4, 7.6, -4.8, UPPER),
        ].flatMap(pair),
        ...grapes(-5.6, UPPER, 2.4, 1.5, 3),
        ...[
          slice(-25, -16, 25, -7, UPPER * 2), slice(-25, -7, -21, -2.6, UPPER * 2), slice(-16.6, -7, 7.6, -2.6, UPPER * 2), slice(12, -7, 25, -2.6, UPPER * 2), slice(-25, -2.6, -4, 2.6, UPPER * 2),
        ].flatMap(pair),
      ],
      pads: [...pads(-9.8, 0, -11.2, 19.8), ...pads(-18.8, 0, 11.2, 19.8)],
      spawns: spawns([-28, 0, 1.8], [-28, 0, -1.8], [-28, 0, 5.4], [-28, 0, -5.4]),
    },
  },
  {
    name: 'Big Numbers', fits: [2, 4],
    text: 'You fight on the score. Every round builds other giant numbers.',
    palette: { sky: '#10142e', low: '#2a3a6a', body: '#2a1a4a', top: '#4a4470', cover: '#9a5af0', glow: '#fff2c8', accent: '#5dffa0', field: '#ff2a5a' },
    ...numbers(0, 0), score: numbers,
  },
  {
    name: 'The Cat', fits: [2, 4],
    text: 'The table is laid, and she wants to play. Watch out for her paws.',
    palette: { sky: '#1e1a5a', low: '#d0788a', body: '#9a4a64', top: '#e2a8ba', cover: '#6d44b8', covers: ['#6d44b8', '#2a8a6a'], glow: '#fff2c4', accent: '#c8ee3a', field: '#14b09a' },
    boxes: [
      table(0, 0, 9, 24), ...pair(table(-14.75, 0, 6.5, 24)), ...pair(table(-8, -7.9, 7, 8.2)), ...pair(table(-8, 7.9, 7, 8.2)), ...paw(-8, 0, 7, 7.6),
      skin('cake', floor(0, 1.5, 0, 5.4, 5.4, 1.5)), skin('cherry', cover(0, 1.5, 0, 1.9, 1.9, 1.9)),
      ...carton(-14, 0), ...mug(-13.4, 7.6), ...mug(-6.5, -8), ...shaker(-13.4, -6.6), ...shaker(-3.4, 7), ...carton(-6.6, 9.6, 4, 1.4), ...napkin(2, 1, -9.4, 5, 4),
    ],
    spawns: spawns([-16.6, 0, 1.2], [-16.6, 0, -1.2], [-16.6, 0, 4.4], [-16.6, 0, -4.4]),
    large: {
      boxes: [
        table(0, 0, 12, 32), ...pair(table(-20, 0, 12, 32)), ...pair(table(-10, -12.65, 8, 6.7)), ...pair(table(-10, 7.65, 8, 16.7)), ...paw(-10, -5, 8, 8.6),
        // The cake in the middle has two storeys, and a knife lies on it
        skin('cake', floor(0, 1.5, 0, 9, 9, 1.5)), skin('cake', floor(0, 3.2, 0, 5.4, 5.4, 1.7)), skin('cherry', cover(0, 3.2, 0, 1.9, 1.9, 1.9)),
        ...pair(skin('knife', floor(-8.2, 3.4, 3.4, 11, 1.8, 0.5))), ...napkin(-16, 1.6, 4, 6, 5),
        ...carton(-20, 0, 1.6, 6), ...mug(-20.4, -7.6), ...mug(-16, -10.4), ...shaker(-16.4, -3), ...carton(-10, 12.5, 5, 1.4), ...mug(-3.4, -11), ...shaker(-20.6, 9), ...shaker(-6, 9), ...carton(-20.8, 13, 1.4, 3),
      ],
      pads: pads(-3, 0, 8.4, 15),
      spawns: spawns([-23.4, 0, 1.4], [-23.4, 0, -1.4], [-23.4, 0, 9], [-23.4, 0, -7.6]),
    },
  },
  {
    name: 'Waffle', fits: [1, 4],
    text: 'Hide in the holes or run along the edges. Some holes have no bottom.',
    palette: { sky: '#3a1a5a', low: '#e07ab0', body: '#8a5a2a', top: '#74502c', cover: '#e8dcc0', glow: '#ffe9b0', accent: '#ff4f9a', field: '#6a3aff' },
    boxes: [
      ...waffle([
        '+-+-+-+-+-+',
        '|.|X|s .|.|',
        '+ +-+ +-+ +',
        '|. .|. . .|',
        '+ +-+ +-+ +',
      ]),
      skin('butter', floor(0, 3.5, 0, 6.6, 5.4, 1.1)), ...berry(-10.9, 0, -1.8), ...berry(4.6, 0, -1.6, 'raspberry'), ...berry(1.4, 0, -10.6), ...cream(-6, -6),
    ],
    pads: pads(-6, 0, -3, 16, 1.8),
    spawns: spawns([-12, 0, -3.6], [-13, 0, 3.4], [-12, 0, -9], [-12, 0, 9]),
    large: {
      boxes: [
        ...waffle([
          '  +-+-+-+-+-+-+  ',
          '  |. .|s .|.|X|  ',
          '+-+ +-+ +-+ +-+-+',
          '|. .|. .|.|. . .|',
          '+ +-+-+ + + + +-+',
          '|.|.|. . . .|s .|',
          '+ + + +-+-+ + + +',
        ]),
        skin('butter', floor(0, 3.5, 0, 8.4, 5.6, 1.1)), ...berry(-14, 0, -7.6), ...berry(-7.6, 0, -4.6, 'raspberry'), ...berry(4.4, 0, -1.8), ...berry(-13.4, 0, 7.4), ...berry(10.4, 0, -10.4, 'raspberry'), ...cream(-12, -6), ...cream(6, -12),
      ],
      pads: [...pads(-9, 0, -15, 16, 1.8), ...pads(-15, 0, 3, 16, 1.8)],
      spawns: spawns([-21.4, 0, -9.4], [-21.4, 0, -3], [-21.4, 0, 3], [-21.4, 0, 9]),
    },
  },
  {
    name: 'Under the Bed', fits: [1, 4],
    text: 'Too low to jump below, too open on top. The springs still work.',
    palette: { sky: '#141a4a', low: '#5a6ac0', body: '#5a3a5a', top: '#b87a9a', cover: '#a070e0', glow: '#fff0d0', accent: '#ffe23d', field: '#1fb89a' },
    boxes: [
      skin('rug', floor(0, 0, 0, 37, 29, 1.8)), ...pair(mattress(0, -5.4, 23, 7.6)), mattress(0, 0, 7, 3.2),
      ...bedEnd(-11.9, 0, 18.4, 2.6), ...pillow(-10, -5.4, 5.4), ...pillow(-10, 5.4, 5.4),
      ...toys(-13.8, 0, 1.6, 8), ...slipper(-6.2, 4.6), ...slipper(-8.2, 8.6), ...bunny(-4.4, -3.4), ...bunny(-8.6, -7), ...toys(3.4, -8.4, 3, 1.6),
    ],
    pads: [...pads(-7.2, 0, 0, 16.5, 2.4), ...pads(2.6, 0, -11.8, 17, 2.4), ...pads(-3, BED.top, 6, 15, 2.4), ...pads(4, BED.top, 4, 15, 2.4)],
    spawns: spawns([-16.2, 0, -1.2], [-16.2, 0, 1.2], [-16.2, 0, 3.4], [-16.2, 0, -3.4]),
    large: {
      boxes: [
        skin('rug', floor(0, 0, 0, 47, 42.6, 1.8)),
        ...[mattress(0, -14.4, 34, 4.2), mattress(0, -6.1, 34, 5.2), mattress(-13.8, -10.5, 6.4, 3.6), mattress(0, -10.5, 14, 3.6), mattress(13.8, -10.5, 6.4, 3.6)].flatMap(pair),
        ...bedEnd(-17.4, -10, 13.4, 3), ...bedEnd(17.4, -10, 13.4, 1.4), ...pillow(-15.4, -13.4, 5), ...pillow(-15.4, -6.6, 5),
        skin('nightstand', floor(0, BED.top, 0, 4.4, 4, BED.top)), skin('lamp', cover(0, BED.top, 0, 1.6, 2.4, 1.6)),
        ...toys(-18.6, 0, 1.6, 6.4), ...toys(-15, -9, 1.6, 6), ...slipper(-9.4, -13.4), ...slipper(-9, -5.4), ...slipper(-8, 7), ...slipper(-9, 15.6),
        ...bunny(-3, -10.5), ...bunny(4, -13), ...bunny(3, -5.6), ...toys(-9, 0, 1.6, 3), ...bunny(-13.5, 10), ...toys(15, -9, 1.6, 5),
      ],
      pads: [...pads(-8.8, 0, -10.5, 16.5, 2.4), ...pads(8.8, 0, -10.5, 16.5, 2.4), ...pads(0, 0, -19, 17, 2.4), ...pads(0, BED.top, -10.5, 15, 2.4), ...pads(-7.5, BED.top, -6, 15, 2.4), ...pads(7.5, BED.top, -14.3, 15, 2.4)],
      spawns: spawns([-21.4, 0, -1.2], [-21.4, 0, 1.2], [-21.4, 0, 3.6], [-21.4, 0, -3.6]),
    },
  },
  // Nothing that stands still is nearer to the folds than 3 m, the width of the largest player: whom they carry along must not get between.
  {
    name: 'Squeeze Box', fits: [1, 4],
    text: 'An accordion plays. Pulled apart it hides you, pushed together it does not.',
    palette: { sky: '#0a2e2a', low: '#2aa078', body: '#7a1428', top: '#34427e', cover: '#7a1a8c', glow: '#ffe9b0', accent: '#ff5fd0', field: '#20b868' },
    boxes: [
      floor(0, 0, 0, 41, 23.6, 1.4),
      ...accordion(3, 12, 4.6, 11, [skin('knob', cover(-2.1, FOLD.top, -3.4, 0.9, 1.5, 2.6))], [skin('grille', cover(-13.1, FOLD.end, 0, 0.7, 1.5, 4.4)), ...[-4, 3].map((z) => skin('sharp', cover(-15.6, FOLD.end, z, 3, 1, 1.1)))]),
      ...pair(skin('metronome', cover(0.6, 0, -10.2, 1.8, 3.4, 1.8))),
    ],
    pads: pads(-9, 0, 8.6, 17),
    spawns: spawns([-19, 0, 0], [-19, 0, 3], [-19, 0, -3], [-19, 0, 6]),
    large: {
      boxes: [
        floor(0, 0, 0, 53, 27.2, 1.4),
        ...accordion(4, 16, 5.4, 13, [skin('knob', cover(-6.3, FOLD.top, -5, 0.9, 1.5, 3)), skin('knob', cover(-6.3, FOLD.top, 2.6, 0.9, 2.3, 3))],
          [...[-5, 5].map((z) => skin('grille', cover(-17.3, FOLD.end, z, 0.7, 1.5, 4))), ...[-6, -2.6, 0.8, 4.2].map((z) => skin('sharp', cover(-20.4, FOLD.end, z, 3, 1, 1.1)))]),
        ...pair(skin('metronome', cover(1, 0, -12.2, 2, 3.8, 2))),
      ],
      pads: [...pads(-9, 0, 10.6, 17), ...pads(-15, 0, -10.6, 17)],
      spawns: spawns([-24.6, 0, -1.6], [-24.6, 0, 1.6], [-24.6, 0, 4.8], [-24.6, 0, -4.8]),
    },
  },
  {
    name: 'Sock Drawer', fits: [1, 4],
    text: 'Drawers slide right through the chest. Ride one to the others, or go round.',
    palette: { sky: '#0a4a4a', low: '#c87a8a', body: '#5a4070', top: '#c884d4', cover: '#efe0b8', glow: '#fff6d0', accent: '#3dffb0', field: '#c01a9a' },
    boxes: [
      floor(0, 0, 0, 36, 30, 1.6), ...chest(0, 0),
      ...[drawer(0, -6.7, 1.1, 1, 0), drawer(0, -6.7, 5.4, -1, 0.25), folded(-13.2, 0, 1.6, 4.6), socks(-13, -7.4), socks(-6, 0, 1.5), folded(-13.4, 12.4, 3.4, 1.6)].flatMap(pair),
    ],
    pads: pads(-4.6, 0, -12.6, 25),
    spawns: spawns([-16.2, 0, 0], [-16.2, 0, 2.8], [-16.2, 0, -2.8], [-16.2, 0, 5.6]),
    large: {
      boxes: [
        floor(0, 0, 0, 42, 47, 1.8), folded(0, 0, 4.4, 0.6),
        ...[
          ...chest(-5, -12.9), drawer(-5, -6.2, 1.1, 1, 0), drawer(-5, -6.2, 5.4, -1, 0.25), drawer(-5, -19.6, 1.1, -1, 0), drawer(-5, -19.6, 5.4, 1, 0.25),
          folded(-17.5, 0, 1.6, 6.6), folded(-7.6, 5.6, 1.6, 4), socks(-11.6, 3), socks(-9.6, 13.6), folded(-15, 10, 3.6, 1.6), socks(-8, 18.4),
        ].flatMap(pair),
      ],
      pads: [...pads(-9.8, 0, -12.9, 17), ...pads(-5, 0, 1, 25)],
      spawns: spawns([-19.6, 0, 0], [-19.6, 0, 3.2], [-19.6, 0, -3.2], [-19.6, 0, 6.4]),
    },
  },
  {
    name: 'Snack Machine', fits: [1, 4],
    text: 'Many shelves, no room. The glass keeps you in until somebody shoots it.',
    palette: { sky: '#0c1a44', low: '#2f4a9a', body: '#7a1022', top: '#dcd030', cover: '#8a3dd0', glow: '#fff8d0', accent: '#ff3f9a', field: '#1fc060' },
    boxes: [
      ...machine(15.5, 4), ...rack(-6, 6, 5.26, 2), ...rack(-11, -3, 8.56, 1), bar(0, 5.26, 0),
      ...[bar(-3, 0, 1.6), can(-7.8, 0, -1.7), crisps(-9.8, 0, 1.6, 1, 2.4), can(-3.4, 5.26, 1.2), bar(-5.4, 8.56, 0.4), can(-8, 8.56, -1.9)].flatMap(pair),
    ],
    pads: [...pads(-14, 0, 0, 25), ...pads(-7.6, 0, 1.6, 18.5)],
    spawns: spawns([-11.4, 0, -2], [-7.6, 8.56, 0.8], [-11.6, 0, 2], [-9.8, 8.56, 0.6]),
    large: {
      boxes: [
        ...machine(21.5, 6), ...rack(-5, 5, 5.26, 2), ...rack(-17, -9, 5.26, 1), ...rack(-13, -2, 8.56, 2), bar(0, 5.26, 0),
        ...[
          bar(-2.2, 0, 1.6), can(-6.8, 0, -1.7), crisps(-12, 0, 1.4), can(-17.2, 0, -1.9),
          can(-2.6, 5.26, -1.6), can(-11.4, 5.26, 1.4), crisps(-10.2, 8.56, 1.2), bar(-6.6, 8.56, -0.8), can(-4.4, 8.56, 1.6),
        ].flatMap(pair),
      ],
      pads: [...pads(-19.9, 0, 0, 19), ...pads(-7, 0, 1.6, 18.5)],
      spawns: spawns([-17.6, 0, 2], [-12, 8.56, -1.2], [-14.4, 0, 1.2], [-8.4, 8.56, -1.4]),
    },
  },
  {
    name: 'Laundry Day', fits: [2, 4],
    text: 'Sheets stop eyes, but no bullets. Look for feet, and wait for the wind.',
    palette: { sky: '#2a56a8', low: '#8aa8b8', body: '#4a6a2a', top: '#a2cc58', cover: '#8a4ac0', glow: '#fffff0', accent: '#ff4f9a', field: '#7a3ae0' },
    boxes: [floor(0, 0, 0, 38, 27, 1.8), washer(0, 0), ...[basket(-9.6, -0.6), basket(-4.8, 10.4), washer(-13.6, -9), powder(4.4, -6.4, 3, 1.4)].flatMap(pair)],
    sheets: [...line(-13.4, 1.6, 'z', 2), ...line(-7.6, -8.6, 'x', 1), ...line(-6, 4, 'x', 1), ...line(-3.8, -4.6, 'z', 1), ...line(-10.4, 8.4, 'z', 1)],
    spawns: spawns([-17, 0, 0], [-17, 0, 3.4], [-17, 0, -3.2], [-17, 0, 6.2]),
    large: {
      boxes: [
        floor(0, 0, 0, 52, 35, 1.8), floor(0, 1.4, 0, 6, 5, 1.4), skin('washer', cover(0, 1.4, 0, 2.2, 2.2, 2.2)),
        ...[basket(-16.4, -4.6), basket(-9, 5.6), basket(-4, -13.6), basket(-14.6, 13.6), washer(-20, 9.4), powder(-8, -5.8, 3.2, 1.4), powder(3.6, -7, 1.4, 3.2)].flatMap(pair),
      ],
      sheets: [...line(-20, -0.4, 'z', 2), ...line(-14, -11, 'x', 2), ...line(-12.8, 1.6, 'z', 1), ...line(-9.4, 10, 'x', 2), ...line(-5.4, -0.6, 'z', 1), ...line(1.4, -13, 'z', 1)],
      spawns: spawns([-23.8, 0, 0], [-23.8, 0, 3.4], [-23.8, 0, -3.4], [-23.8, 0, -6]),
    },
  },
  // The energy field is the lava. All tops are at least 4.4 m above it, or bots think that they are falling, see defend in bot.ts.
  {
    name: 'The Carpet Is Lava', fits: [1, 4],
    text: 'Hop over the furniture. Nobody may touch the carpet, but the robot has boots.',
    palette: { sky: '#0a2c3c', low: '#2f6a74', body: '#3a2430', top: '#b8a484', cover: '#8a4ad0', glow: '#ead2a0', accent: '#5dffa8', field: '#ff2a08', lava: true },
    boxes: [
      ...couch(-16.2, 15), skin('coffee', floor(0, -2.6, 0, 7.6, 5.6, 0.7)), skin('lavalamp', cover(0, -2.6, 0, 1.6, 2, 1.6)),
      ...[
        stand('pouf', -7.4, -2.8, 1.5, 3.6, 3.6), stand('sidetable', -9.4, -1.6, -11.9, 2.8, 2.8),
        stand('bookcase', -4.6, -1, -12, 4, 3), stand('bookcase', -0.8, 1.4, -12, 3.6, 3), stand('bookcase', 3.2, 3.8, -12, 4.4, 3), skin('shade', floor(9.4, 3.8, -12.4, 3.4, 3.4, 2.2)),
        skin('telly', cover(-4.4, -1, -13.2, 2.6, 1.7, 0.5)),
      ].flatMap(pair),
      ...easy(8.8, -7.6, 3.6), ...pillows(-8.6, -2.7, 3.6, 3.4), ...pillows(-3.4, 3.6, 4.4, 1.6), ...robot(-7.6, -8.9, 10, 7.6),
    ],
    spawns: spawns([-16.2, -2.2, 1.7], [-16.2, -2.2, -1.7], [-16.2, -2.2, 5.1], [-16.2, -2.2, -5.1]),
    large: {
      boxes: [
        ...couch(-22, 20), skin('coffee', floor(0, -0.8, 0, 8, 11.4, 0.8)), skin('lavalamp', cover(0, -0.8, 0, 1.8, 2.2, 1.8)),
        ...[
          skin('coffee', floor(-12.2, -2.6, -4.6, 5, 7, 0.7)), skin('novels', cover(-12.6, -2.6, -6.2, 1.6, 1.4, 1.8)), skin('novels', cover(-1.2, -0.8, 4.9, 1.8, 1.8, 1.4)),
          stand('pouf', -13, -2.8, 4.4, 3.8, 3.8), stand('pouf', -9, -3.2, 7.1, 3, 3),
          ...[-3.2, 3.2].flatMap((z) => [stand('diner', -8.5, -0.2, z, 1.2, 3), stand('diner', -6.5, -2.8, z, 2.8, 3)]),
          stand('sidetable', -14.6, -1.6, -13, 3, 3), stand('bookcase', -8.4, -1, -16.4, 7, 3.4), stand('bookcase', -2.4, 1.4, -16.4, 5, 3.4),
          stand('bookcase', 3.4, 3.6, -16.4, 6.6, 3.4), stand('bookcase', 9, 5.6, -16.4, 4.6, 3.4), skin('shade', floor(14.8, 5.6, -16.6, 3.8, 3.8, 2.4)),
          skin('telly', cover(-7.4, -1, -17.6, 3.6, 2, 0.7)),
        ].flatMap(pair),
        ...easy(14.4, -11.4, 4), ...pillows(-9.6, 0, 3, 3), ...pillows(-1, -7.4, 3, 2.4), ...pillows(2.8, -7.4, 2.6, 2.4), ...robot(-8.6, -13.1, 16.5, 12.5),
      ],
      spawns: spawns([-22, -2.2, 3], [-22, -2.2, -3], [-22, -2.2, 8], [-22, -2.2, -8]),
    },
  },
  {
    name: 'Flamingo Crossing', fits: [1, 4],
    text: 'No bridge, but flamingos. Hop from back to back while they wade past.',
    palette: { sky: '#1a9a94', low: '#ffd0f0', body: '#6a5a4a', top: '#d8cc94', cover: '#3f8a3a', glow: '#fff6d0', accent: '#ff4fa8', field: '#0aa88a' },
    boxes: [
      // From the bank to the island it is further than two jumps carry, also from a bush. So a flamingo is always the quickest way.
      ...pair(floor(-20.1, 0, 0, 5.6, 33.6, 9)), ...trunk(15.4, 17.3, 2.6),
      // At both ends of a lane there is room for the largest player, 3 m wide, or a bird would push them against the trunk.
      ...flamingo(-13, 0.6, -8.4, 6.7, 9, 0), ...flamingo(-13, 0.6, 1.7, 6.7, 9, 0, true),
      ...flamingo(-6.9, 1.2, 8.4, -6.7, 7.2, 0.3), ...flamingo(-6.9, 1.2, -1.7, -6.7, 7.2, 0.3, true),
      floor(0, 1.8, 0, 5.2, 10.4, 10.8), skin('nest', cover(0, 1.8, 0, 2, 2.2, 2)), ...palm(1.2, 4.6, 3.2), ...pair(floor(0, 0.6, 8.7, 4.6, 3.2, 9.6)),
      ...lilies(-9.95, -10.6, -5.3, 0, 5.3, 10.6), ...bush(-19, 0, 5.6), ...bush(-19, 9.6, 3.4), ...bush(-19, -9.6, 3.4),
    ],
    spawns: spawns([-20.5, 0, -1.4], [-20.5, 0, 1.4], [-20.5, 0, -9.6], [-20.5, 0, 9.6]),
    large: {
      boxes: [
        ...pair(floor(-22.4, 0, 0, 5.4, 38.4, 9)), ...trunk(18, 19.7, 2.7),
        ...[-11, -2.45, 6.1].flatMap((z, i) => [...flamingo(-15.4, 0.6, z, 4.9, 8, 0, i === 1), ...flamingo(-9.3, 1.2, -z, -4.9, 6.6, 0.3, i !== 1)]),
        floor(0, 1.8, 0, 10, 12.4, 10.8), floor(0, 4, 0, 5, 5, 2.2), ...palm(-3, 5.6, 3.8), ...pair(floor(0, 0.6, 10.4, 10, 4, 9.6)),
        ...pair(skin('nest', cover(-3.95, 1.8, -2, 1.9, 1.5, 1.9))), ...lilies(-12.35, -11.4, -5.7, 0, 5.7, 11.4),
        ...bush(-21.4, 0, 6.4), ...bush(-21.4, 10.4, 3.6), ...bush(-21.4, -10.4, 3.6),
      ],
      spawns: spawns([-22.9, 0, -1.8], [-22.9, 0, 1.8], [-22.9, 0, -10.4], [-22.9, 0, 10.4]),
    },
  },
  {
    name: 'The Wave', fits: [1, 4],
    text: 'Giant fans do the wave. Run over their heads with it, not against it.',
    palette: { sky: '#6a5ab8', low: '#e6d8f0', body: '#5a3a4a', top: '#c8c49c', cover: '#7a2a6a', glow: '#fffbe0', accent: '#ffe23d', field: '#d0208a' },
    boxes: [...stadium(6, 8, 7.4, [2.3, 0]), ...freeKick(-3.6, 8), football(0, 0, 2.2), ...faker(-9, -2.6), ...pair(football(-9.4, 4.6, 1.5))],
    spawns: spawns([-19.4, 1.8, -1.2], [-19.4, 1.8, 1.2], [-19.4, 1.8, -3.6], [-19.4, 1.8, 3.6]),
    large: {
      boxes: [...stadium(9, 9, 7.8, [4.6, -6.9]), ...freeKick(-5, 9), football(0, 0, 2.2), ...faker(-11.6, 1.6), ...faker(-17.6, -5), ...pair(football(-9.6, -4.4, 1.5)), ...pair(football(-14.6, 6.2, 1.5))],
      spawns: spawns([-26, 1.8, -1.2], [-26, 1.8, 1.2], [-26, 1.8, -3.6], [-26, 1.8, 3.6]),
    },
  },
  {
    name: 'Stuck Again', fits: [1, 4],
    text: 'In at the fireplace, out at the chimney. One of them is taken.',
    palette: { sky: '#1c1248', low: '#c86a8a', body: '#4a3a5a', top: '#dacbbd', cover: '#9a3048', glow: '#f0d8c0', accent: '#ffe23d', field: '#0f9a8a' },
    boxes: [
      home(0, 5.4, 0, 6.4, 6.4, 9.4), ...stuck(5.4),
      ...[
        street(-19.6, -4.2, 14.5), ...fireside(-10.3, 6.6, 5.6, 8.2, 8.2, 6.2), home(-10.2, 4.4, -6.2, 7.6, 7.6), home(0, 9, -11, 5.2, 5.2, 9.4), balcony(-3.9, 6.7, -10.6, 2.6, 2.6), boat(-5.8, 3.2),
        shed(-12.6, -2.4, 1.5), present(-9.2, -11.3), sack(-13.3, 6.6, 2.6), ...chimney(-12, 4.4, -7.8).slice(0, 1), snowman(-5.7, -13.2), fir(-18.5, 0.6),
      ].flatMap(pair),
    ],
    pads: fire(-10.3, 8.2, 6.2),
    spawns: spawns([-17.6, 0, 4], [-17.6, 0, -3.6], [-17.6, 0, 8.4], [-17.6, 0, -9.6]),
    large: {
      boxes: [
        home(0, 5.8, 0, 7.6, 7.6, 9.4), ...stuck(5.8),
        ...[
          street(-25.2, -4.8, 19), ...fireside(-13.1, 7, 3.7, 9, 8.6, 4.4), ...fireside(-10.6, 6.6, 14.7, 8, 7.6, 15.4), home(-12.7, 4.6, -9.4, 9, 8.4), home(0, 9.3, -13, 6, 6, 9.4), balcony(-4.4, 6.9, -12.4, 2.8, 2.8), boat(-6.9),
          shed(-15.6, -5.2, -0.6), present(-18.5, -9.8), present(-11, -14.9), sack(-16.4, 7, 0.5), sack(-13.4, 6.6, 11.9), ...chimney(-15, 4.6, -11.4).slice(0, 1), snowman(-20.6, -1.5), snowman(-5.9, 9.4), fir(-20.4, 10.4),
        ].flatMap(pair),
      ],
      pads: [...fire(-13.1, 9, 4.4), ...fire(-10.6, 8, 15.4)],
      spawns: spawns([-23.2, 0, 4.4], [-23.2, 0, -7.6], [-23.2, 0, 1.4], [-23.2, 0, -10.8]),
    },
  },
  {
    name: 'Who Ate the Middle?', fits: [1, 4],
    text: 'Somebody did, and left the candles. Climb through the layers or run across on top.',
    palette: { sky: '#126a58', low: '#c4f0c0', body: '#8a4a6a', top: '#e8e0cc', cover: '#5a3020', glow: '#fff4d8', accent: '#ff4fb0', field: '#8a20b8' },
    boxes: [
      ...cake('341443144', '442311234', '442100134', '4310'), lastPiece(4),
      ...candle(-6, -3, TALL, 1), ...candle(0, -7, TALL, 1),
      ...wafer(-14.6, 0, 7.6), ...cherry(-12.6, -11.6, 4), ...cherry(1.4, -12.6, 4), ...chocolate(-11, 6, 3, 1, 2.4), ...chocolate(-6.6, 3, 1, 1, 2.4), ...chocolate(2.6, -6.6, 1, 2.2, 1),
    ],
    pads: pads(-4, -3, 4, 24.6),
    spawns: spawns([-16.6, 4.6, -1.2], [-16.6, 4.6, 1.2], [-16.6, 4.6, -3.4], [-16.6, 4.6, 3.4]),
    large: {
      boxes: [
        ...cake('3441432441443', '4441432441444', '4432210111234', '4442100012344', '443100'), lastPiece(5),
        ...candle(-9, -4, TALL, 1), ...candle(0, -9, TALL), ...candle(6, -4, 2.7), ...candle(7, 1, 4.6),
        ...wafer(-21.6, 0, 11.6), ...cherry(-21, -9, 4), ...cherry(-19.6, 10, 4),
        ...chocolate(-15, -14, 4, 1, 3), ...chocolate(7, -13, 4, 3, 1), ...cherry(-7.6, -15, 4), ...chocolate(-14.6, 0, 3, 1, 2.6), ...chocolate(-10.8, 1, 1, 1, 2.6), ...chocolate(10, -6.7, 1, 2.6, 1),
      ],
      pads: [...pads(4.6, -3, 4.4, 24.6), ...pads(-1.6, -3, 4.8, 24.6)],
      spawns: spawns([-24.4, 4.6, -1.4], [-24.4, 4.6, 1.4], [-24.4, 4.6, -4.2], [-24.4, 4.6, 4.2]),
    },
  },
  {
    name: 'Domino Effect', fits: [1, 4],
    text: 'The white dominoes stand. The red ones sink.',
    palette: { sky: '#145048', low: '#a8d8b8', body: '#3a2a30', top: '#3f7f5a', cover: '#7a3cc0', glow: '#fff4d0', accent: '#ffe23d', field: '#7a2ad0' },
    boxes: [
      ...pair(floor(-16.4, 0, 0, 8.8, 24, 2)), deep('doubleSix', 0, 4.8, 0, 4.6, 3.8),
      ...climb(-12, -8.4, 2.6, [[-9.6, 1.6, 2.4, 1.5], [-6, 1.8, 2.9, 3.1], [-2, 2, 3.4, 4.8], [2.4, 2.2, 3.9, 6.5], [7.2, 2.4, 4.4, 8.2]], 5.8, 4.2),
      ...topple(6, -3.6), ...toybox(-14, 8.4), ...die(-14.8, 3.6, 2), ...die(-15.6, -8.4, 1.6),
    ],
    spawns: spawns([-19.2, 0, -3.6], [-18, 0, 3.6], [-17, 0, 8.4], [-18.4, 0, -8.4]),
    large: {
      boxes: [
        // The step below the finger leaves a hole as narrow as in the small one. The largest fell into a wider one and were thrown against the finger again and again.
        ...pair(floor(-21, 0, 0, 8, 38, 2)), ...pair(floor(-16.5, 0, -3.6, 1, 3.4, 2)), deep('doubleSix', 0, 5.4, 0, 4.6, 3.8),
        ...[[-8.4, 2.6, 5], [15.8, -2.6, 11]].flatMap(([z, step, at]) => climb(-17, z, step, [[-14.4, 1.6, 2.4, 1.5], [-10.8, 1.7, 2.7, 3.1], [-6.8, 1.8, 3, 4.7], [-2.6, 1.9, 3.3, 6.3], [2, 2, 3.6, 7.9], [6.8, 2.1, 4, 9.5], [12, 2.2, 4.4, 11.2]], 6.8, at)),
        ...topple(8, -3.6), ...toybox(-19, 8.4), ...toybox(-19, -15.8), ...die(-19.8, 3.6, 2), ...die(-20.6, -9, 1.6), ...die(-20.6, 15.8, 1.6),
      ],
      spawns: spawns([-23.6, 0, -3.6], [-22.8, 0, 3.6], [-22, 0, 8.4], [-22, 0, -15.8]),
    },
  },
  {
    name: 'Flying Trapeze', fits: [1, 4],
    text: 'Swing out, change in the middle, and smile. There is a net.',
    palette: { sky: '#7a0f30', low: '#f4b4c4', body: '#2a2a6a', top: '#e4dcc8', cover: '#b01850', glow: '#ffe9a0', accent: '#50ffb0', field: '#4030e8' },
    boxes: [
      skin('safetynet', floor(0, 0, 0, 28, 20, 0.8)), elephant(0, 0),
      ...[
        skin('stand', floor(-17.75, 4, 0, 7.5, 20, 5)), drum(-15.5, 0, 9.2), stool(-12.4, -8), ...perch(-15.6, -8.3, 4), ...perch(-15.6, 8.3, 4),
        ...[-8.15, 8.15].map((x) => skin('wire', floor(x, 9.4, 8.3, 11.7, 1.2, 0.4))), popcorn(-20.4, 4, -8.9), ball(-8.6, -1.8),
      ].flatMap(pair),
      ...trapeze(-9.3, -3.1, 3, 1.5, 0), ...trapeze(-1.6, -3.1, 3, 3.2, 0.5), ...trapeze(-9.3, 3.1, 3, 1.5, 0.5),
    ],
    pads: [...pads(-4.7, 0, 6.15, 24), ...pads(4.7, 0, 6.15, 24), ...pads(-20, 4, 8, 20)],
    spawns: spawns([-19.4, 4, -1.2], [-19.4, 4, 1.2], [-19.4, 4, -3.4], [-19.4, 4, 3.4]),
    large: {
      boxes: [
        skin('safetynet', floor(0, 0, 0, 39, 29, 0.8)), skin('perch', floor(0, 6.6, 0, 4, 4.6, 0.6)), skin('pole', cover(0, 0, 0, 1.2, 6, 1.2)),
        ...[
          skin('stand', floor(-23.7, 4, 0, 8.4, 30, 5)), drum(-21, 0, 3.4), drum(-21, 7.2, 4), drum(-21, -7.2, 4), stool(-17.9, 13), ...perch(-21.1, 13, 4), ...perch(-21.1, -13, 4), ...perch(0, 13, 0),
          ...[-12.8, 12.8].map((x) => skin('wire', floor(x, 9.4, 13, 13.4, 1.2, 0.4))),
          elephant(-4.4, 3.6), ball(-12.6, 10.4), ball(-13, -9.6), popcorn(-3, 0, -10.8), popcorn(-26.8, 4, 10), popcorn(-26.8, 4, -10.4), popcorn(-26.8, 4, -4.2),
        ].flatMap(pair),
        ...[-7.2, 7.2].flatMap((z) => [...trapeze(-14.7, z, 3.2, 1.9, 0), ...trapeze(-6.4, z, 3.2, 3.2, 0.5)]), ...trapeze(-14.9, 0, 2.8, 0.9, 0.25), ...trapeze(-8, 0, 2.8, 1.4, 0.75),
      ],
      pads: [...pads(-10, 0, -3.6, 21.1), ...pads(-8.4, 0, 10.55, 24), ...pads(-10, 0, -10.55, 24), ...pads(-26, 4, 13, 20)],
      spawns: spawns([-25.4, 4, -1.1], [-25.4, 4, 1.1], [-25.4, 4, 7.2], [-25.4, 4, -7.2]),
    },
  },
  {
    name: 'Walk the Plank', fits: [1, 4],
    text: 'A monster ate the middle of every plank.',
    palette: { sky: '#2c1a68', low: '#f0a0a8', body: '#4a1c34', top: '#a89080', cover: '#8a2f4a', glow: '#fff2c0', accent: '#ff5fb0', field: '#10a088' },
    boxes: [
      ...galleon(-19, -7, 14, -10, 10), ...cabin(-13, 0, 11.2), ...rigging(-12, 0, 1, -14, -1.7), ...gangplank(-7, -1.5, 6.5), ...gangplank(-7, -1.5, -5.5),
      ...monster(13.2, 4.6), ...hump(0, -2, 5.6, 5.4), ...hump(6.2, -2.2, 6.6, 5.6), ...dinghy(-5.2, 3.4, 5),
      ...bulwark(-7.25, -10, -7.2), ...bulwark(-7.25, -3.8, -0.8), ...bulwark(-7.25, 8.2, 10), ...cannon(-7, 0),
      ...keg(-10.3, -2.4), ...keg(-17.4, 8.6), ...bananas(-13, 7.7), ...bananas(-13.6, -7.9), ...loot(-13.4, 12.4, 2.4), ...privy(-17.4, 12.4, 2.4),
    ],
    pads: [{ x: 0, y: -2, z: 0, w: 2, d: 2, up: 21.1 }],
    spawns: spawns([-16.8, 0, -1.6], [-16.8, 0, 1.6], [-16.8, 0, -4.8], [-16.8, 0, 4.8]),
    large: {
      boxes: [
        ...galleon(-20, -8, 20, -15.6, 14), ...pair(skin('quarter', floor(-14, 4.8, 18.5, 12, 3, 2.4))), ...cabin(-14, 6.5, 7), ...cabin(-14, -6.5, 7),
        ...rigging(-13.4, 7, 1, -15, -2), ...rigging(-13.4, -7, -1, -15, -2), ...pair(skin('yard', floor(-10, 5.2, 0, 1.6, 12, 0.4))),
        ...gangplank(-8, -2.2, 12.5), ...gangplank(-8, -2.2, 0.5), ...gangplank(-8, -2.2, -11.5),
        ...monster(17.6, 5.2), ...hump(0, -2, 6.8, 5.6), ...hump(6.5, -2.2, 6, 3.8), ...hump(11.8, -2.4, 7.2, 5), ...dinghy(-6.2, 0, 13),
        ...bulwark(-8.25, -15.6, -13.2), ...bulwark(-8.25, -9.8, -7.9), ...bulwark(-8.25, 6, 8.7), ...cannon(-8, -7.2), ...cannon(-8, 9.4),
        ...bananas(-13.8, 0, 2.4, 2.6, 2.6), ...keg(-12.6, 15.4, 2.4), ...keg(-13, -14.6), ...keg(-18.4, -12.6), ...bananas(-15.6, 12.7), ...loot(-17, 15.4, 2.4), ...privy(-18.4, 18.4, 4.8),
      ],
      pads: pads(0, -2.2, 7, 21.1),
      spawns: spawns([-17.8, 0, 4.8], [-17.8, 0, -4.8], [-17.8, 0, 8], [-17.8, 0, -8]),
    },
  },
  {
    name: 'Belly Flop', fits: [1, 4],
    text: 'Run to the end of a board. It throws you to the next one, on the other side.',
    palette: { sky: '#1c4a9a', low: '#b8e888', body: '#4a2fd0', top: '#ccc4a8', cover: '#c02850', glow: '#fffbe0', accent: '#7dff5a', field: '#c0209a' },
    boxes: [
      ...pool(9, 12, 19.6, 3), ...diving(-12, 6, 2.4, 5.6), ...stair(-14.6, 1.5, 12.1, 3), ...stair(-10.4, 4.5, 0, 3), ...stair(-17.2, 7.5, 0, 3), ...penguin(-18, 9, 4.2),
      ...cabins(-10.6, 0, 8), ...coolbox(-11.4, -10.6), ...crocodile(-5, -2),
    ],
    belts: waves(9, 12), pads: tips(6, 2.4),
    spawns: spawns([-15, 0, -1.4], [-15, 0, 1.4], [-12.8, 0, -1.4], [-12.8, 0, 1.4]),
    large: {
      boxes: [
        ...pool(12, 17, 25, 5), ...diving(-15.4, 8, 2.8, 6), ...stair(-18.4, 1.5, 15.4, 3.4), ...stair(-13.6, 4.5, 0, 3.4), ...stair(-21.6, 7.5, 0, 3.4), ...penguin(-22, 9, 6),
        ...cabins(-14, 0, 11.2), ...cabins(-20, 9.5, 3), ...coolbox(-15.4, 11.6), ...coolbox(-16.4, -13.4), ...crocodile(-7, -2.6), ...melon(-6.4, 4), ...melon(-4.6, -12),
      ],
      belts: waves(12, 17), pads: tips(8, 2.8),
      spawns: spawns([-21.6, 0, 1.6], [-21.6, 0, -1.6], [-18.4, 0, 1.6], [-18.4, 0, -1.6]),
    },
  },
]);
export type ArenaName = (typeof LIST)[number]['name'];
export const ARENAS: Arena[] = LIST;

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
  if (!one) { const { score, ...rest } = a; all.set(x * 10 + y, one = { ...rest, ...score(x, y) }); }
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
export const layoutOf = (a: Arena, size: number, score = [0, 0]): Arena => (a.score ? scoreOf(a, score[0], score[1]) : (size > SMALL && layouts(a)[1]) || layouts(a)[0]);

export const fits = (a: Arena, size: number): boolean => size >= a.fits[0] && size <= a.fits[1];
/**
 * The arenas that teams of this size play in, as places in ARENAS: from the chosen ones those that are made for them.
 * If none is, all chosen ones, because every arena works with every size. chosen: names, empty for all.
 */
export function arenasFor(size: number, chosen: string[] = []): number[] {
  const from = ARENAS.flatMap(({ name }, i) => (!chosen.length || chosen.includes(name) ? [i] : [])), fit = from.filter((i) => fits(ARENAS[i], size));
  return fit.length ? fit : from;
}
