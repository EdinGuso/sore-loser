// Arenas of food and dishes.
import { v3 } from '../math.ts';
import type { Box } from '../math.ts';
import { floor, cover, glass, ice, skin, move, pair, pads, spawns, named } from './kit.ts';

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
 * Who Ate the Middle?: the heights of the plate and of the four layers, one jump apart, and the top of the tall candles and of the last piece.
 * The highest layer is lower than the energy field throws people (3.7 m), so that they get back onto it from everywhere.
 * After a change, compare how often bots take the lift pads: a step that rounds to a little more than 1.9 is a high jump for them, and then they walk other ways.
 */
const LAYERS = [-4.1, -2.2, -0.3, 1.6, 3.5], TALL = 5.4;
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

export const KITCHEN_ARENAS = named([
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
    name: 'Who Ate the Middle?', fits: [1, 4],
    text: 'Somebody did, and left the candles. Climb through the layers or run across on top.',
    palette: { sky: '#126a58', low: '#c4f0c0', body: '#8a4a6a', top: '#e8e0cc', cover: '#5a3020', glow: '#fff4d8', accent: '#ff4fb0', field: '#8a20b8' },
    boxes: [
      ...cake('341443144', '442311234', '442100134', '4310'), lastPiece(4),
      ...candle(-6, -3, TALL, 1), ...candle(0, -7, TALL, 1),
      ...wafer(-14.6, 0, 7.6), ...cherry(-12.6, -11.6, 4), ...cherry(1.4, -12.6, 4), ...chocolate(-11, 6, 3, 1, 2.4), ...chocolate(-6.6, 3, 1, 1, 2.4), ...chocolate(2.6, -6.6, 1, 2.2, 1),
    ],
    pads: pads(-4, -4.1, 4, 24.6),
    spawns: spawns([-16.6, 3.5, -1.2], [-16.6, 3.5, 1.2], [-16.6, 3.5, -3.4], [-16.6, 3.5, 3.4]),
    large: {
      boxes: [
        ...cake('3441432441443', '4441432441444', '4432210111234', '4442100012344', '443100'), lastPiece(5),
        ...candle(-9, -4, TALL, 1), ...candle(0, -9, TALL), ...candle(6, -4, 1.6), ...candle(7, 1, 3.5),
        ...wafer(-21.6, 0, 11.6), ...cherry(-21, -9, 4), ...cherry(-19.6, 10, 4),
        ...chocolate(-15, -14, 4, 1, 3), ...chocolate(7, -13, 4, 3, 1), ...cherry(-7.6, -15, 4), ...chocolate(-14.6, 0, 3, 1, 2.6), ...chocolate(-10.8, 1, 1, 1, 2.6), ...chocolate(10, -6.7, 1, 2.6, 1),
      ],
      pads: [...pads(4.6, -4.1, 4.4, 24.6), ...pads(-1.6, -4.1, 4.8, 24.6)],
      spawns: spawns([-24.4, 3.5, -1.4], [-24.4, 3.5, 1.4], [-24.4, 3.5, -4.2], [-24.4, 3.5, 4.2]),
    },
  },
]);
