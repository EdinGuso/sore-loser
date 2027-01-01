// Arenas of toys, games and books.
import { v3 } from '../math.ts';
import type { Box } from '../math.ts';
import { floor, cover, glass, skin, move, pair, pads, spawns, named, wall } from './kit.ts';

/** Doll Shop: for the rules a doll is glass of the size of a player. The two sides get dolls of different teams, see dolls.ts. */
const dolls = (...at: [number, number, number][]): Box[] => at.flatMap(([x, y, z]) => pair(skin('doll', glass(cover(x, y, z, 1, 1.5, 1)))));
const gift = (x: number, y: number, z: number, s: number, h: number): Box => skin('gift', cover(x, y, z, s, h, s));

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

/** A tall shelf that slides sideways and back, along x or along z. x, z: the middle of its way. Even its narrowest aisle has room for the largest player. */
const shelf = (x: number, z: number, long: number, along: 'x' | 'z', phase: number): Box[] => {
  const thick = 1.4, high = 3.5, far = 2.3;
  return pair(along === 'x' ? move(skin('shelf', cover(x - far / 2, 0, z, thick, high, long)), far, 0, 0, 8, phase, 0.16) : move(skin('shelf', cover(x, 0, z - far / 2, long, high, thick)), 0, 0, far, 8, phase, 0.16));
};
const globe = (x: number, z: number): Box[] => pair(skin('globe', cover(x, 0, z, 1.8, 2.3, 1.8)));
const desk = (x: number, z: number, w = 3.4): Box[] => { const b = skin('desk', cover(x, 0, z, w, 1.4, 1.8)); return x || z ? pair(b) : [b]; };
/** A pile of old books. */
const pile = (x: number, z: number, h: number): Box[] => pair(skin('pile', cover(x, 0, z, 2, h, 1.6)));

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

/** Hourglass: the heights of its floors. roof: how high the lower room is at the sides, enough for the largest players. */
const SAND = { neck: 9.2, up: 11.6, roof: 4.7 };
/** Both rooms, w by d from the middle to the wall, and the bowl of nw by nd between them. The glass around them goes on far above, but it is drawn only around the two rooms, see glazing in src/view/arenas/pieces.ts. */
const bulbs = (w: number, d: number, nw: number, nd: number): Box[] => [
  floor(0, 0, 0, 2 * w, 2 * d, 1.4),
  ...[floor(-(w + nw) / 2, SAND.up, 0, w - nw, 2 * d, 1.2), floor(0, SAND.up, -(d + nd) / 2, 2 * nw, d - nd, 1.2)]
    .flatMap((b) => pair(b).concat(pair({ ...b, min: v3(b.min.x, SAND.roof, b.min.z), max: v3(b.max.x, b.min.y, b.max.z), kind: 'cover', skin: 'waist' }))),
  ...pair(skin('bulb', wall(0, -d - 0.3, 2 * w + 1.2, 0.6, SAND.up + 5))), ...pair(skin('bulb', wall(-w - 0.3, 0, 0.6, 2 * d, SAND.up + 5))),
];
/** A piece of the floor of the bowl from corner to corner. Thin spots are glass. */
const bowl = (x: number, z: number, x2: number, z2: number, thin = false): Box => { const b = floor((x + x2) / 2, SAND.neck, (z + z2) / 2, x2 - x, z2 - z, thin ? 0.4 : 1.4); return thin ? glass(b) : b; };

export const TOYS_ARENAS = named([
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
]);
