// Arenas on the street, in shops and wherever else people wait.
import type { Box } from '../math.ts';
import { floor, cover, glass, bouncy, skin, wall, move, pair, pads, belts, spawns, chimney, named } from './kit.ts';
import type { Pad, Belt } from './kit.ts';

/** The roof of a closed room, above its walls. So thick that nobody gets on top of it. */
const roof = (y: number, w: number, d: number): Box => cover(0, y, 0, w, 118.6 - y, d);

/** A bus that drives far metres along z and back, with a roof to ride on. tall: a higher one, with a step at its back that leads up. */
const bus = (x: number, z: number, long: number, far: number, period: number, tall = false): Box[] => {
  const top = tall ? 4.8 : 3.1;
  return [skin('bus', cover(x, 0, z, 3, top - 0.7, long)), floor(x, top, z, 3, long, 0.7), ...(tall ? [floor(x, 2.4, z - (long / 2 + 1.25) * Math.sign(far), 3, 2.5, 0.6)] : [])]
    .flatMap((b) => pair(move(b, 0, 0, far, period, 0, 0.11)));
};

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

/**
 * Say Aaah: a closed room of this size with filled corners of size c. The first team starts at the throat, the second one at the lips, see jaws in town.ts of src/view/arenas/props.
 * The upper gums run along both long sides, one can stand on them.
 */
const mouth = (w: number, d: number, c: number, gum: number, deep: number): Box[] => [
  floor(0, 0, 0, w, d, 1.8), skin('palate', roof(11, w + 2, d + 2)), ...pair(skin('flesh', wall(0, -(d + 1) / 2, w + 2, 1, 11))), ...pair(skin('flesh', wall(-(w + 1) / 2, 0, 1, d, 11))),
  ...[-1, 1].flatMap((s) => pair(skin('cheek', wall(((c - w) / 2) * s, (c - d) / 2, c, c, 11)))), ...pair(floor(0, 4.6, (deep - d) / 2, gum, deep, 1)),
];
/** Teeth in the upper jaw, side by side at the edge of its gum, which ends at z. They hang down and stand up a bit. */
const upper = (z: number, ...xs: number[]): Box[] => xs.flatMap((x) => pair(skin('tooth', cover(x, 3, z + 0.5, 2.3, 2.9, 1.1))));
/** Teeth in the lower jaw. kind: one of them is of gold, one has a hole. */
const lower = (z: number, xs: number[], h = 2.2, kind = 'tooth'): Box[] => xs.flatMap((x) => pair(skin(kind, cover(x, 0, z, 2.2, h, 1.7))));
/** In front of the starting places: tonsils on one side, front teeth on the other. */
const tonsils = (x: number, ...zs: number[]): Box[] => zs.flatMap((z) => pair(skin('tonsil', cover(x, 0, z, 2.3, 2.5, 2.9))));
const tongue = (w: number, h: number, d: number): Box => skin('tongue', bouncy(floor(0, h, 0, w, d, h)));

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

export const TOWN_ARENAS = named([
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
]);
