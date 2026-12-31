import * as THREE from 'three';
import { ARENAS, layouts, SMALL } from '../sim/arenas.ts';
import type { Arena } from '../sim/arenas.ts';
import { SHEETS } from '../sim/config.ts';
import type { Box } from '../sim/math.ts';
import { block, sized } from './surfaces.ts';

/*
 * What is only drawn in an arena. The rules know nothing about it, so it must never look like something to stand on or to
 * hide behind when nothing is there: see tests/props.test.ts. Everything is dull, only real blocks and platforms have edges of light.
 */

/** x, z: its middle. y: its lowest point. along: for what lies on its side. taper: narrower at the top. ring: lies flat. soft: a box with round edges. plain: one with sharp edges. bead, spot: a ball and a tube with fewer corners. spike: four sides that point down, open at the top. All four for many small ones. */
export interface Prop {
  shape: 'box' | 'plain' | 'soft' | 'ball' | 'bead' | 'tube' | 'spot' | 'taper' | 'cone' | 'spike' | 'ring'; color: string;
  x: number; y: number; z: number; w: number; h: number; d: number; along?: 'x' | 'z';
}
export const prop = (shape: Prop['shape'], color: string, x: number, y: number, z: number, w: number, h: number, d: number, along?: 'x' | 'z'): Prop => ({ shape, color, x, y, z, w, h, d, along });
/** The same after half a turn. */
const turned = (p: Prop): Prop => ({ ...p, x: 0 - p.x, z: 0 - p.z });
export const twice = (...list: Prop[]): Prop[] => list.flatMap((p) => [p, turned(p)]);

/** How a box looks that names it, see skin in Box. The parts move and break with the box. */
interface Skin {
  /** The parts stand for the whole box and nearly fill it, so the box itself is not drawn. */
  instead?: true;
  /** Places count from the middle of its underside, for a box that starts on the side of the first team or moves towards more x or z. The other one gets them after half a turn. */
  parts: (size: { w: number; h: number; d: number }, b: Box) => Prop[];
  /** What a block that moves takes along far outside of itself, like ropes or legs. Nobody bumps into it, so only thin things. It gets no rails. */
  beyond?: Skin['parts'];
  /** Only for what moves: parts that start a little earlier and go this much further than the box. */
  ahead?: { parts: Skin['parts']; far: number };
}
/** So many steps earlier the parts that go ahead start. */
export const AHEAD = 18;
const DARK = '#2a2c3a', PANE = '#dff0e8', WHITE = '#b9b3a2', IVORY = '#e2d6b6', SIGN = '#ffe84a', GOLD = '#ffe23d', STEEL = '#a8a8b8';
const CERAMIC = '#efe9d6', RED = '#c8243a', MAROON = '#8e1830', MIRROR = '#a8e8c8', YELLOW = '#f2dc30', GREY = '#8c90a0', INK = '#30303c', DUCK = '#f6ea30';
const CREAM = '#efe0b8', WOOD = '#8a5236', BOOKS = ['#d03a6a', '#e0c83a', '#5fa83a', '#8a5ad0', '#e08ab8', '#2f9a7a', '#e8dcc0'];
const SYRUP = '#2c62a0';
const times = <T>(n: number, one: (i: number) => T[]): T[] => Array.from({ length: n }, (_, i) => one(i)).flat();
/** Ivory on the side of the first team, black on the other. */
const side = ({ min, max }: Box): string => ((min.x + max.x || min.z + max.z) < 0 ? IVORY : '#3a2a5a');

/** A tooth with the gum around its root. One of the upper jaw hangs from it. */
function tooth({ w, h, d }: Parameters<Skin['parts']>[0], { min }: Box, color: string): Prop[] {
  const hangs = min.y > 1, chews = Math.min(w, d) > 1.5 && !hangs;
  return [
    prop('soft', color, 0, 0, 0, w, chews ? h - 0.12 : h, d), prop('box', '#e0688a', 0, hangs ? 1.35 : -0.05, 0, w + 0.3, 0.5, d + 0.3),
    ...(chews ? [-1, 1].flatMap((x) => (d > 2 ? [-1, 1] : [0]).map((z) => prop('ball', color, x * w * 0.24, h - 0.36, z * d * 0.24, w * 0.46, 0.36, d * (z ? 0.46 : 0.85)))) : []),
  ];
}

const STONE = '#9a7ed0', PAPER = '#dccca4', SEA = '#1f6a5a', FOAM = '#b8dccc', BOAT = '#a82850', WHALE = '#6a3fc0';
/** A block cut out of paper, with a pale rim around its top. */
const cut = (color: string, { w, h, d }: Parameters<Skin['parts']>[0]): Prop[] => [prop('box', color, 0, 0, 0, w, h - 0.02, d), prop('box', PAPER, 0, h - 0.16, 0, w + 0.08, 0.16, d + 0.08), prop('box', color, 0, h - 0.1, 0, w - 0.24, 0.12, d - 0.24)];
/** On all four sides of a block: at this place along the side, up to so many on a side. */
const around = ({ w, d }: Parameters<Skin['parts']>[0], color: string, y: number, wide: number, high: number, every: number): Prop[] => [[w, d], [d, w]].flatMap(([long, deep], k) => {
  const n = Math.max(1, Math.floor(long / every));
  return times(n, (i) => { const x = ((i + 0.5) / n - 0.5) * long; return [k ? prop('box', color, 0, y, x, deep + 0.05, high, wide) : prop('box', color, x, y, 0, wide, high, deep + 0.05)]; });
});
/** Both pans of one scale have the colour of its beam. */
const scale = ({ min, max }: Box): string => (min.z + max.z < 0 ? '#d02848' : '#3fb060');

/** The colours of the storeys of Going Up, from below. */
const storeyOf = (y: number): number => Math.round(y / 5.25), wallpaper = (y: number): string => ['#c83a68', '#58a838', '#8a5ae0'][storeyOf(y)], tapestry = (y: number): string => ['#d88aa0', '#a8cc80', '#b49ae0'][storeyOf(y)];
/** A platform with a top of another colour. */
const painted = (color: string): Skin['parts'] => ({ w, h, d }) => [prop('box', color, 0, h - 0.3, 0, w + 0.02, 0.32, d + 0.02)];

/** A table cloth with checks, which go on over the edge to the next box and look the same after half a turn. */
const checked: Skin['parts'] = ({ w, h, d }, { min, max }) => {
  const s = (min.x + max.x || min.z + max.z) > 0 ? -1 : 1, WIDE = 2;
  const stripes = (mid: number, size: number): [number, number][] => { // the middle in the box and the width of each
    const from = mid - size / 2, to = mid + size / 2, all: [number, number][] = [];
    for (let k = Math.ceil((from - WIDE / 2) / (2 * WIDE)); k * 2 * WIDE - WIDE / 2 < to; k++) {
      const a = Math.max(from, k * 2 * WIDE - WIDE / 2), b = Math.min(to, k * 2 * WIDE + WIDE / 2);
      if (b - a > 0.05) all.push([(a + b) / 2 - mid, b - a]);
    }
    return all;
  };
  const xs = stripes((s * (min.x + max.x)) / 2, w), zs = stripes((s * (min.z + max.z)) / 2, d);
  return [
    prop('box', '#c8b8c4', 0, 0.3, 0, w - 0.1, h - 0.95, d - 0.1), prop('box', '#b83a5c', 0, 0.1, 0, w - 0.08, 0.5, d - 0.08),
    prop('box', '#e2d6c4', 0, h - 0.03, 0, w, 0.04, d),
    ...xs.map(([x, wide]) => prop('box', '#d6a6b8', x, h - 0.03, 0, wide, 0.05, d)), ...zs.map(([z, deep]) => prop('box', '#d6a6b8', 0, h - 0.03, z, w, 0.05, deep)),
    ...xs.flatMap(([x, wide]) => zs.map(([z, deep]) => prop('box', '#c47c96', x, h - 0.03, z, wide, 0.06, deep))),
  ];
};

const WICKER = '#b8854a', CLOTHES = ['#e8559a', '#6a4ac8', '#4aae6a', '#e8d84a'];
const SOCKS = ['#e8489a', '#3fae5a', '#f0e05a', '#8a4ad8', '#d8d2bc', '#c02848'], LINING = '#cdb98e', PINE = '#c4a670', OAK = '#94744a';
/** A sock that lies flat, with stripes and a heel of another colour. y: what it lies on. way: where its toe points. */
const flatSock = (x: number, y: number, z: number, n: number, way: 1 | -1): Prop[] => {
  const c = SOCKS[n % SOCKS.length], s = SOCKS[(n + 1) % SOCKS.length];
  return [
    prop('box', c, x, y, z, 0.8, 0.07, 1.9), prop('tube', c, x + way * 0.5, y, z + 0.85, 1.7, 0.07, 0.86), prop('tube', s, x - way * 0.12, y, z + 0.95, 0.7, 0.09, 0.7), prop('tube', s, x + way * 1.12, y, z + 0.85, 0.5, 0.09, 0.62),
    ...[-0.78, -0.35, 0.08].map((k) => prop('box', s, x, y, z + k, 0.84, 0.09, 0.2)),
  ];
};

const SNACKS = ['#7a35c8', '#2fa04a', '#e0408a', '#1f8a7a'], BODYWORK = '#b01230';
/** What is next to each other has different colours. */
const snack = ({ min }: Box): string => SNACKS[Math.round(Math.abs(min.x) * 0.9 + Math.abs(min.y) * 0.7 + (min.x > 0 ? 1 : 0)) % SNACKS.length];
/** The spring that pushes the snacks out. */
const coil = (w: number, d: number): Prop[] => [-0.24, 0.24].map((k) => prop('ring', STEEL, 0, -0.2, k * d, w + 0.5, w * 0.7, 0.14, 'z'));
const priceTag = (x: number, y: number, z: number, i: number, s: number): Prop[] => [prop('box', '#f4f4e0', x, y, z, 0.9, 0.4, 0.1), prop('box', INK, x - 0.08, y + 0.1, z + s * 0.04, i % 2 ? 0.42 : 0.26, 0.2, 0.06)];

/** The Carpet Is Lava: furniture in two colours, for its sides and its top. Below, its dark foot is left free: the lava shines on it. */
const COUCH = '#5a2ea0', LILAC = '#a878e0', GREEN = '#1f7a4a', LEAFY = '#52b070', OAKEN = '#5e4034', HONEY = '#b8a484', PILLOWS = ['#e8509a', '#b8d83a', '#3fa85a'];
const dressed = (color: string, top: string, { w, h, d }: Parameters<Skin['parts']>[0], foot = 2.6): Prop[] => [prop('box', color, 0, foot, 0, w, h - foot - 0.5, d), prop('box', top, 0, h - 0.3, 0, w + 0.02, 0.32, d + 0.02)];
const plain = (p: Prop): Prop => ({ ...p, shape: 'plain' });
/** On which side of a box the middle of the arena is, along z, in the places of its parts. */
const inward = ({ min, max }: Box): number => -Math.sign(min.z + max.z) * ((min.x + max.x || min.z + max.z) > 0 ? -1 : 1);

const PINK = '#f0509c', LILY = '#3a9a4a';
/** A flat block with round corners, for leaves. */
const plate = (color: string, w: number, h: number, d: number, r = 0.7): Prop[] => [prop('box', color, 0, 0, 0, w - 2 * r, h, d), prop('box', color, 0, 0, 0, w, h - 0.01, d - 2 * r), ...[-1, 1].flatMap((x) => [-1, 1].map((z) => prop('spot', color, x * (w / 2 - r), 0, z * (d / 2 - r), 2 * r, h, 2 * r)))];

/** The Wave. The fans of one stand cheer for one club, those of the other stand for another. */
const CLUBS = [['#a8205a', '#e0cc90'], ['#4a2c8c', '#b0c868']], TONES = ['#f0d8c4', '#6a4636', '#c4a898', '#4c3430', '#ecccb4'], HATS = ['#d8cc8c', '#cfc6cc', '#d8a2bc', '#a8c878', '#dcc8a0'], BLACK = '#1c1428';
/** Who sits there. front: which way of the part looks at the pitch. ball: where the ball is, seen from the front. */
function fanAt({ min, max }: Box): { shirt: string; scarf: string; skin: string; hat: string; kind: number; front: 1 | -1; ball: number } {
  const x = min.x + max.x, z = min.z + max.z, turn = (x || z) > 0, n = Math.round(Math.abs(x) / 4.6) + (x > 0 ? 3 : 0) + (z > 0 ? 7 : 0) + (Math.abs(z) > 23 || max.y > 4 ? 1 : 0), [shirt, scarf] = CLUBS[z < 0 ? 0 : 1];
  return { shirt, scarf, skin: TONES[(n * 3) % 5], hat: HATS[(n * 2) % 5], kind: n % 6, front: z < 0 !== turn ? 1 : -1, ball: Math.sign(turn ? x : -x) };
}
/** From the lap to the shoulders, h high. */
function torso(b: Box, w: number, h: number, d: number, grumpy = false): Prop[] {
  const { shirt, scarf, front } = fanAt(b), f = (front * d) / 2;
  return grumpy
    ? [prop('box', '#5c5662', 0, 0, 0, w, h, d), ...[-1, 1].map((s) => prop('plain', '#77707e', s * 0.45, h - 0.85 + s * 0.12, f + front * 0.08, 1.9, 0.36, 0.3))]
    : [prop('box', shirt, 0, 0, 0, w, h, d), prop('plain', scarf, 0, h - 0.36, 0, 2.62, 0.3, d + 0.1), prop('plain', scarf, 0.6, h - 1.5, f + front * 0.03, 0.5, 1.2, 0.12)];
}
/** A head with a flat hat, from y up. */
function face(b: Box, y: number, w: number, d: number, grumpy = false): Prop[] {
  const { skin: tone, hat, scarf, kind, front, ball } = fanAt(b), at = (color: string, x: number, up: number, out: number, wide: number, high: number, deep = 0.2): Prop => prop('plain', color, x, y + up, front * (d / 2 + out), wide, high, deep);
  const shadow = tone === TONES[1] || tone === TONES[3] ? '#a87060' : '#b88070', lash = grumpy ? 0.24 : 0;
  return [
    prop('box', tone, 0, y, 0, w - 0.1, 1.5, d - 0.1), prop('box', hat, 0, y + 1.42, 0, w, 0.38, d),
    ...[-1, 1].flatMap((s) => [at('#ffffff', s * 0.52, 0.72, 0, 0.62, 0.56), at(BLACK, s * 0.52 + (kind === 3 && !grumpy ? s * -0.16 : ball * 0.14), 0.78, 0.08, 0.26, 0.3), ...(grumpy ? [at(tone, s * 0.52, 0.72 + 0.56 - lash, 0.1, 0.7, 0.3, 0.16)] : [])]),
    prop('bead', shadow, 0, y + 0.5, front * (d / 2), 0.4, 0.38, 0.4),
    ...(grumpy ? [at('#3a2430', 0, 1.14, 0.12, 1.7, 0.18, 0.24), at('#7a1c34', 0, 0.26, 0, 0.8, 0.12), ...[-1, 1].map((s) => at('#7a1c34', s * 0.46, 0.14, 0, 0.14, 0.2))]
      : [at('#7a1430', 0, 0.08, 0, kind === 1 ? 0.5 : 1, 0.42), at('#ffffff', 0, 0.4, 0.02, kind === 1 ? 0.3 : 0.8, 0.1), at('#f07898', 0, 0.08, 0.02, 0.44, 0.14)]),
    ...(grumpy ? [] : [
      () => [prop('box', hat, 0, y + 1.42, front * (d / 2 + 0.1), 1.9, 0.14, 0.5)], // a cap
      () => [-1, 1].map((s) => prop('bead', shadow, s * (w / 2), y + 0.4, 0, 0.5, 0.8, 0.6)), // ears
      () => [at('#4a2c30', 0, 0.5, 0.04, 1.3, 0.2, 0.3)], // a moustache
      () => [-1, 1].map((s) => at(scarf, s * 0.88, 0.2, -0.04, 0.34, 0.36)), // painted cheeks, and a squint
      () => [...[-1, 1].map((s) => at(BLACK, s * 0.52, 0.62, -0.05, 0.84, 0.76)), at(BLACK, 0, 0.94, 0, 0.4, 0.12)], // glasses
      () => [prop('box', '#5a3a30', 0, y - 0.1, front * (d / 2 - 0.1), w - 0.5, 0.22, 0.5)], // a beard
    ][kind]()),
  ];
}
/** Both arms up, from the shoulders at height y. */
const arms = (b: Box, y: number): Prop[] => { const { shirt, skin: tone, front } = fanAt(b); return [-1, 1].flatMap((s) => [prop('plain', shirt, s * 1.44, y - 1.7, front * 0.7, 0.42, 1.3, 0.5), prop('plain', tone, s * 1.44, y - 0.4, front * 0.7, 0.5, 0.5, 0.56)]); };
/** One of the players before a free kick, from the side of the ball: he is afraid, and holds his hands where it hurts most. */
function kicker(z: number, w: number, h: number, wide: number, i: number): Prop[] {
  const tone = TONES[(i * 2) % 5], f = w / 2, on = (color: string, y: number, dz: number, high: number, deep: number, out = 0.02): Prop => prop('plain', color, f + out, y, z + dz, 0.16, high, deep);
  return [
    ...[-1, 1].flatMap((s) => [prop('box', tone, 0, 0.7, z + s * 0.62, w - 0.1, 1, 0.9), prop('box', '#f4f0e4', 0, 0, z + s * 0.62, w, 0.75, 0.96)]),
    prop('box', '#3a2a5c', 0, 1.45, z, w, 0.85, wide - 0.1), prop('box', '#ecdc50', 0, 2.25, z, w, 1.45, wide - 0.04), prop('box', tone, 0, 3.7, z, w - 0.08, h - 4.05, wide - 0.5), prop('box', HATS[(i * 3) % 5], 0, h - 0.4, z, w, 0.4, wide - 0.4),
    ...[-1, 1].flatMap((s) => [on('#ecdc50', 1.75, s * 0.86, 1.3, 0.4, 0.1), on('#ffffff', 4.35, s * 0.42, 0.5, 0.5), on(BLACK, 4.42, s * 0.42, 0.24, 0.2, 0.08)]), prop('soft', tone, f + 0.14, 1.5, z, 0.42, 0.52, 1),
    on('#7a1430', 3.85, 0, 0.3, 0.36), prop('plain', '#3a2a5c', -f - 0.02, 2.45, z - 0.3, 0.1, 1, 0.24), prop('plain', '#3a2a5c', -f - 0.02, 2.45, z + 0.3, 0.1, 1, 0.24), // number 11, all of them
  ];
}

const SNOW = '#d6ccc4', SUIT = '#d01c38', LIT = '#ffe27a', BRICK = '#9a3448', LOG = '#7a4a34';
/** Stuck Again: the houses of both teams have other colours, those in the middle are the same for both. */
const plaster = ({ min, max }: Box): string => { const mid = min.x + max.x; return mid > -8 && mid < 8 ? (max.y > 8 ? '#a8963a' : '#5a3a8a') : max.y > 6 ? (mid < 0 ? '#a83048' : '#2f7a4e') : mid < 0 ? '#7a4aa0' : '#8a7a2c'; };

const ICING = '#d2c6b0', SPONGE = ['#58b45c', '#d8d23e', '#dc4a90', '#9a6cd8', '#dc4a90'];
/** The layers of a birthday cake up to its top, with cream between them. From above, so that what is hidden costs no time: this takes a quarter off a picture. */
const sponge = ({ w, h, d }: Parameters<Skin['parts']>[0]): Prop[] => times(Math.round(h / 1.9), (i) => [prop('plain', ICING, 0, i * 1.9 + 1.65, 0, w - 0.02, 0.24, d - 0.02), prop('plain', SPONGE[i], 0, i * 1.9, 0, w + 0.02, 1.66, d + 0.02)]).reverse();

const BONE = '#d8ccaa', FALLS = '#c8183c', GLOVE = '#cfc8dc', PIPS = ['#d02848', '#2f8a4a', '#7a3ad0', '#c03a90', '#8a6a10', '#1f7a7a', '#a01a3a'];
/** Where the pips of 1 to 6 are, from the middle of a square. */
const DOTS: [number, number][][] = [[[0, 0]], [[-1, -1], [1, 1]], [[-1, -1], [0, 0], [1, 1]], [[-1, -1], [1, 1], [-1, 1], [1, -1]], [[-1, -1], [1, 1], [-1, 1], [1, -1], [0, 0]], [[-1, -1], [1, 1], [-1, 1], [1, -1], [-1, 0], [1, 0]]];
/** A domino that stands, with a light top. Both broad sides have a line and pips. The higher, the more. */
const domino = (color: string, top: string, ink: (n: number) => string): Skin['parts'] => ({ w, h, d }, { max }) => {
  const s = Math.min(d, (h - 0.3) / 2), n = Math.min(6, Math.max(1, Math.round((max.y - 1.5) / 1.65) + 1)), c = ink(n);
  return [
    prop('box', color, 0, 0, 0, w, h - 0.2, d), prop('box', top, 0, h - 0.3, 0, w + 0.06, 0.3, d + 0.06), prop('box', c, 0, h - s - 0.08, 0, w + 0.08, 0.14, d * 0.84),
    ...[-1, 1].flatMap((side) => [n, Math.max(1, n - 1)].flatMap((many, half) => DOTS[many - 1].map(([a, b]) => prop('spot', c, side * (w / 2), h - s * (half + 0.5) + b * s * 0.27 - s * 0.1, a * s * 0.27, 0.1, s * 0.2, s * 0.2, 'x')))),
  ];
};

/** Flying Trapeze */
const VELVET = '#a01440', SATIN = '#d8ccb0', MIDNIGHT = '#2c2c72', PALE = '#cfc6b0', BRASS = '#e8c440', ROPE = '#cfc6ae';
/** A drum of the circus: cream stripes around it, a rim of brass above and below, and a pale top that says: jump here. */
const drummed = (color: string, top: string, every: number): Skin['parts'] => (size) => {
  const { w, h, d } = size;
  return [
    prop('box', color, 0, 0, 0, w, h - 0.04, d), ...around(size, SATIN, 0.3, every * 0.42, h - 0.62, every), prop('box', BRASS, 0, 0, 0, w + 0.14, 0.22, d + 0.14), prop('box', BRASS, 0, h - 0.3, 0, w + 0.14, 0.28, d + 0.14),
    prop('box', top, 0, h - 0.06, 0, w - 0.3, 0.07, d - 0.3),
  ];
};
/** A star of three bars, painted on the ground. */
const star = (x: number, y: number, z: number, w: number): Prop[] => [prop('spot', MIDNIGHT, x, y, z, w, 0.03, w), prop('spot', BRASS, x, y, z, w * 0.72, 0.05, w * 0.72), prop('spot', MIDNIGHT, x, y, z, w * 0.4, 0.07, w * 0.4)];

const PLUM = '#7a2a4a', TIMBER = '#74483c', LEMON = '#dcc658', LIME = '#7fce3e', MOSS = '#57a03c', PISTACHIO = '#e2efa0', CANDY = '#ff6ab8', LINEN = '#ddd2b8', YOLK = '#ffd94a';
/** Lines between the boards of a deck, and a band around it below its edge. */
const boards = ({ w, h, d }: Parameters<Skin['parts']>[0]): Prop[] => [
  ...times(Math.floor(w / 1.25), (i) => [prop('plain', '#86654f', (i + 0.5 - Math.floor(w / 1.25) / 2) * 1.25, h - 0.03, 0, 0.07, 0.045, d - 0.3)]), prop('box', YOLK, 0, h - 0.92, 0, w + 0.12, 0.16, d + 0.12),
];
/** A window with light in it, on the sides that look along x. */
const lit = (w: number, y: number, z: number, wide = 0.9, high = 0.9): Prop[] => [prop('plain', TIMBER, 0, y - 0.1, z, w + 0.1, high + 0.2, wide + 0.2), prop('plain', '#ffe9a0', 0, y, z, w + 0.16, high, wide), prop('plain', TIMBER, 0, y, z, w + 0.2, high, 0.08)];
const heart = (x: number, y: number, z: number, s: number): Prop[] => [...[-1, 1].map((k) => prop('bead', '#ff4f8a', x + k * 0.2 * s, y + 0.3 * s, z, 0.5 * s, 0.5 * s, 0.14)), prop('bead', '#ff4f8a', x, y, z, 0.5 * s, 0.6 * s, 0.14)];

/** Belly Flop: every height has its colour, on the signs, on the platforms and on the boards. */
const HEIGHTS: Record<number, string> = { 3: '#14707a', 6: '#b8306a', 9: '#6a34c0' }, STRIPE = '#f0e8d4';
/** Digits, three wide and five high, from above. */
const DIGITS: Record<number, string> = { 0: '111101101101111', 1: '010110010010111', 2: '111001111100111', 3: '111001111001111', 6: '111100111101111', 9: '111101111001111' };
/** The bars of a digit, first those that stand: how far right and up its middle is, how wide and how high, for digits of this height. */
const strokes = (n: number, high: number): [number, number, number, number][] => {
  const s = high / 5, column = (c: number): string => [0, 1, 2, 3, 4].map((r) => DIGITS[n][r * 3 + c]).join(''), left = [...DIGITS[n]];
  const stand = [0, 1, 2].flatMap((c) => [...column(c).matchAll(/11+/g)].map(({ index, 0: { length } }): [number, number, number, number] => {
    for (let r = index; r < index + length; r++) left[r * 3 + c] = '0';
    return [(c - 1) * s, (2 - index - (length - 1) / 2) * s, s, length * s];
  }));
  return [...stand, ...[0, 1, 2, 3, 4].flatMap((r) => [...left.slice(r * 3, r * 3 + 3).join('').matchAll(/1+/g)].map(({ index, 0: { length } }): [number, number, number, number] => [(index + (length - 3) / 2) * s, (2 - r) * s, length * s, s]))];
};
/** A penguin that looks along x or z, towards s. score: what its card says. Without one it holds on to itself. */
const penguin = ({ w, h }: Parameters<Skin['parts']>[0], along: 'x' | 'z', s: number, score?: number): Prop[] => {
  const at = (shape: Prop['shape'], c: string, front: number, right: number, y: number, deep: number, high: number, wide: number): Prop => (along === 'x' ? prop(shape, c, s * front, y, s * right, deep, high, wide) : prop(shape, c, -s * right, y, s * front, wide, high, deep));
  const coat = '#2c2444', shut = score === undefined;
  return [
    at('ball', coat, -0.05, 0, 0.04, w * 1.06, h * 0.8, w * 1.12), at('ball', '#f2ecdc', 0.16, 0, 0.1, w * 0.9, h * 0.66, w * 0.84), at('ball', coat, 0, 0, h * 0.58, 0.96, h * 0.42, 1),
    ...[-1, 1].flatMap((k) => [
      at('bead', '#f2ecdc', 0.26, k * 0.2, h * 0.68, 0.5, 0.42, 0.4), at('bead', INK, 0.47, k * 0.2, shut ? h * 0.7 : h * 0.75, 0.12, 0.18, 0.14), at('bead', '#e8c81e', 0.34, k * 0.3, 0, 0.7, 0.16, 0.42),
      at('bead', coat, shut ? 0.42 : 0.3, k * (shut ? 0.42 : 0.72), h * (shut ? 0.3 : 0.24), 0.36, 0.72, 0.34),
    ]),
    at('cone', '#e8c81e', 0.5, 0, h * 0.62, 0.42, 0.2, 0.3),
    ...(shut ? [] : [at('box', '#fbf6e6', 0.72, 0, 0.32, 0.08, 0.96, 1), ...strokes(score!, 0.74).map(([x, y, wide, high]) => at('plain', '#c8204a', 0.75, x, 0.8 + y - high / 2, 0.08, high, wide))]),
  ];
};

export const SKINS: Record<string, Skin> = {
  // Doll Shop
  doll: { instead: true, parts: () => [] }, // drawn with the players, see dolls.ts
  gift: { parts: ({ w, h, d }) => [prop('box', CERAMIC, 0, 0.02, 0, w + 0.05, h + 0.02, 0.4), prop('box', CERAMIC, 0, 0.02, 0, 0.4, h + 0.02, d + 0.05), ...[-1, 1].map((s) => prop('ball', CERAMIC, s * 0.24, h + 0.01, 0, 0.5, 0.12, 0.34))] },
  stage: { parts: ({ w, h, d }) => [prop('box', '#e8559a', 0, h - 0.03, 0, w - 1.6, 0.06, d - 1.6)] },
  // Occupied
  wall: { parts: () => [] }, // see pieces in arena.ts
  cistern: { instead: true, parts: ({ w, h, d }) => [prop('box', CERAMIC, 0, 0, 0, w, h - 0.14, d), prop('box', '#d8d2c0', 0, h - 0.18, 0, w + 0.08, 0.18, d + 0.06), prop('tube', GREY, 0, h - 0.02, 0, 0.3, 0.06, 0.3)] },
  door: {
    instead: true,
    parts: ({ w, h, d }) => [
      prop('box', RED, 0, 0, 0, w, h, d * 0.6), ...[0.14, 1.02].flatMap((y) => [prop('box', MAROON, 0, y, 0, w - 0.5, 0.74, d * 0.7)]),
      ...[-1, 1].flatMap((s) => [prop('box', GREY, s * (w / 2 - 0.06), h - 0.5, 0, 0.12, 0.3, d), prop('box', GREY, s * (w / 2 - 0.06), 0.2, 0, 0.12, 0.3, d)]),
      prop('ball', CERAMIC, w / 2 - 0.3, h / 2 - 0.1, 0, 0.2, 0.2, d),
    ],
  },
  basin: {
    instead: true,
    parts: ({ w, h, d }) => [
      prop('box', GREY, 0, 0, 0, w - 0.4, h - 0.3, d - 0.4), prop('box', CERAMIC, 0, h - 0.3, 0, w, 0.3, d),
      ...[-1, 0, 1].flatMap((i) => [-1, 1].flatMap((s) => [prop('tube', MIRROR, i * w * 0.32, h - 0.02, s * 0.42, 0.8, 0.04, 0.4), prop('box', GREY, i * w * 0.32, h, s * 0.24, 0.08, 0.3, 0.08)])),
    ],
  },
  mirror: { instead: true, parts: ({ w, h, d }) => [prop('box', GREY, 0, 0, 0, w, h, d * 0.7), prop('box', MIRROR, 0, 0.12, 0, w - 0.24, h - 0.24, d)] },
  cupboard: { parts: ({ w, d }) => [...[-1, 1].map((s) => prop('ball', CERAMIC, w / 2, 1.1, s * 0.3, 0.16, 0.16, 0.16)), prop('box', INK, w / 2, 0.1, 0, 0.04, 1.8, 0.06), ...[-1, 0, 1].map((i) => prop('tube', CERAMIC, i * 0.7, 2.4, d / 2 - 0.5, 0.5, 0.1, 0.5))] },
  sign: { instead: true, parts: ({ w, h, d }) => [...[-1, 1].flatMap((s) => [prop('box', YELLOW, 0, 0, s * 0.2, w, 0.5, 0.1), prop('box', YELLOW, 0, 0.45, s * 0.13, w * 0.9, 0.45, 0.1), prop('box', INK, 0, 0.35, s * 0.17, 0.12, 0.5, 0.12)]), prop('box', YELLOW, 0, 0.85, 0, w * 0.8, h - 0.85, d * 0.5)] },
  bus: {
    parts: ({ w, h, d }) => {
      const many = Math.floor((d - 1) / 1.7), rows = h > 3 ? [1.25, 2.85] : [1.25];
      return [
        ...rows.flatMap((y) => [
          ...times(many, (i) => [prop('box', PANE, 0, y, (i - (many - 1) / 2) * 1.7, w + 0.08, 0.85, 1.35)]),
          ...[-1, 1].map((s) => prop('box', PANE, 0, y, (s * d) / 2, w - 0.5, 0.85, 0.08)),
        ]),
        ...[-0.3, 0.3].flatMap((f) => [prop('tube', DARK, 0, 0, f * d, w + 0.3, 1.1, 1.1, 'x'), prop('tube', WHITE, 0, 0.3, f * d, w + 0.4, 0.5, 0.5, 'x')]),
        ...[-1, 1].flatMap((s) => [
          prop('box', DARK, 0, 0.15, (s * d) / 2, w - 0.1, 0.3, 0.3),
          ...[-1, 1].map((k) => prop('ball', s > 0 ? SIGN : '#ff5a6a', k * (w / 2 - 0.45), 0.6, (s * d) / 2, 0.5, 0.4, 0.3)),
        ]),
        prop('box', SIGN, 0, rows.at(-1)! + 0.88, d / 2, 1.7, 0.28, 0.14),
      ];
    },
  },
  pawn: {
    instead: true,
    parts: ({ w, h }, b) => [prop('tube', side(b), 0, 0, 0, w + 0.2, 0.35, w + 0.2), prop('taper', side(b), 0, 0.3, 0, w, h - 1, w), prop('tube', side(b), 0, h - 1.05, 0, w * 0.85, 0.16, w * 0.85), prop('ball', side(b), 0, h - 1.2, 0, w * 0.76, 1.2, w * 0.76)],
  },
  queen: {
    instead: true,
    parts: ({ w, h }, b) => [
      prop('tube', side(b), 0, 0, 0, w + 0.3, 0.4, w + 0.3), prop('taper', side(b), 0, 0.35, 0, w, h - 1.2, w), prop('tube', side(b), 0, h - 1.15, 0, w, 0.2, w), prop('ball', side(b), 0, h - 1.2, 0, w * 0.8, 1.1, w * 0.8),
      ...times(8, (i) => [prop('ball', GOLD, Math.cos(i * 0.7854) * w * 0.4, h - 0.55, Math.sin(i * 0.7854) * w * 0.4, 0.3, 0.3, 0.3)]), prop('ball', GOLD, 0, h - 0.25, 0, 0.4, 0.4, 0.4),
    ],
  },
  rook: {
    instead: true,
    parts: ({ w, h }, b) => [
      prop('tube', side(b), 0, 0, 0, w + 0.3, 0.4, w + 0.3), prop('tube', side(b), 0, 0.3, 0, w * 0.9, h - 1.1, w * 0.9), prop('tube', side(b), 0, h - 0.95, 0, w + 0.2, 0.6, w + 0.2),
      ...times(6, (i) => [prop('box', side(b), Math.cos(i * 1.0472) * w * 0.4, h - 0.45, Math.sin(i * 1.0472) * w * 0.4, 0.62, 0.45, 0.62)]),
    ],
  },
  // Clear in the middle, because everybody has to see who stands below.
  plate: {
    parts: ({ w, h }, { min, max }) => {
      const color = ['#b48aff', '#ff86c6', '#f6e04a'][Math.round(max.y / 3.7) - 1], food = Math.round(min.x * 3 + min.z * 5 + max.y);
      return [
        prop('ring', color, 0, h - 0.24, 0, w * 0.97, 0.32, w * 0.97), prop('ring', color, 0, h - 0.06, 0, w * 0.6, 0.09, w * 0.6),
        ...(food % 3 ? [] : [[0.9, 0.5], [0.4, 1], [1.2, 1.1]].map(([x, z]) => prop('ball', '#7ad03a', x, h - 0.02, z, 0.34, 0.3, 0.34))),
      ];
    },
  },
  cups: {
    instead: true,
    parts: ({ w, h }) => times(5, (i) => { const y = (i * h) / 5, c = i % 2 ? '#8a4ae0' : '#d02a6a'; return [prop('tube', c, 0, y, 0, w * 0.96, h / 5 - 0.25, w * 0.96), prop('ring', '#e8dcc0', 0, y + h / 5 - 0.35, 0, w * 1.08, 0.35, w * 1.08)]; }),
  },
  bottle: {
    instead: true,
    parts: ({ w, h }) => [prop('tube', '#4f9a2a', 0, 0, 0, w * 1.06, h - 0.9, w * 1.06), prop('tube', '#e8dcc0', 0, h - 0.95, 0, w * 0.8, 0.95, w * 0.8), ...[1.6, 5.4, 9.2].map((y) => prop('tube', '#e8dcc0', 0, y, 0, w * 1.1, 1, w * 1.1))],
  },
  pot: { parts: ({ w, h }) => [...[-1, 1].map((s) => prop('tube', DARK, (s * w) / 2, h - 1.5, 0, 0.6, 0.35, 1.8, 'z')), prop('box', '#c0304a', 0, 0.8, 0, w + 0.1, 0.8, w + 0.1)] },
  sponge: { parts: ({ w, h, d }) => [prop('box', '#2f8a4a', 0, h - 0.35, 0, w + 0.12, 0.4, d + 0.12)] },
  // Holes on both large sides
  cheese: { parts: ({ w, h, d }) => { const thin = w < d; return [[-0.3, 0.25, 0.7], [0.1, 0.6, 0.5], [0.32, 0.2, 0.45], [-0.15, 0.72, 0.35]].map(([a, y, r]) => prop('tube', '#a8a030', thin ? 0 : a * w, y * h, thin ? a * d : 0, thin ? w + 0.05 : r, r, thin ? r : d + 0.05, thin ? 'x' : 'z')); } },
  // A wavy rim
  leaf: { parts: ({ w, h, d }) => { const thin = w < d, n = 6; return times(n, (i) => { const at = ((i + 0.5) / n - 0.5) * Math.max(w, d), out = i % 2 ? 0.16 : -0.16; return [prop('ball', '#7fd04a', thin ? out : at, h - 0.35, thin ? at : out, 0.8, 0.62, 0.8)]; }); } },
  tomato: {
    instead: true,
    parts: ({ w, h }) => [
      prop('tube', '#b8304a', 0, 0, 0, w * 1.12, h, w * 1.12), prop('tube', '#e8687a', 0, h, 0, w * 0.92, 0.03, w * 0.92),
      ...times(5, (i) => [prop('ball', '#e8d070', Math.cos(i * 1.2566) * w * 0.3, h, Math.sin(i * 1.2566) * w * 0.3, 0.34, 0.09, 0.34)]),
    ],
  },
  // The Archive: books on both sides and a wheel at each end
  shelf: {
    parts: ({ w, d }) => {
      const thin = w < d, long = Math.max(w, d), put = (shape: Prop['shape'], color: string, at: number, y: number, high: number, wide: number, deep: number): Prop =>
        prop(shape, color, thin ? 0 : at, y, thin ? at : 0, thin ? deep : wide, high, thin ? wide : deep, shape === 'tube' ? (thin ? 'z' : 'x') : undefined);
      return [
        ...times(3, (row) => { let at = 0.35 - long / 2; const list: Prop[] = []; for (let i = row * 3; at < long / 2 - 0.7; i++) { const wide = 0.42 + ((i * 7) % 5) * 0.11; if (i % 8 !== 5) list.push(put('plain', BOOKS[(i * 5 + row) % BOOKS.length], at + wide / 2, 0.3 + row * 1.08, 0.66 + ((i * 3) % 4) * 0.07, wide - 0.04, Math.min(w, d) + 0.14)); at += wide; } return list; }),
        ...[-1, 1].flatMap((s) => [put('tube', DARK, s * (long / 2 + 0.06), 0.75, 1.1, 0.12, 1.1), put('tube', GOLD, s * (long / 2 + 0.1), 1.12, 0.36, 0.16, 0.36), put('box', GOLD, s * (long / 2 + 0.1), 1.24, 0.12, 0.1, 0.9), put('box', CREAM, s * (long / 2 + 0.02), 2.4, 0.5, 0.08, 0.8)]),
      ];
    },
  },
  globe: { instead: true, parts: ({ w, h }) => [prop('tube', WOOD, 0, 0, 0, w * 0.8, 0.2, w * 0.8), prop('tube', WOOD, 0, 0.1, 0, 0.3, 0.6, 0.3), prop('ball', '#2f8a7a', 0, h - w, 0, w, w, w), prop('ring', GOLD, 0, h - w / 2 - 0.1, 0, w * 1.12, 0.2, w * 1.12), ...[[0.55, 0.3, 1.1], [-0.6, 0.1, 0.7], [-0.1, -0.62, 1.3], [0.2, 0.62, 0.55]].map(([x, z, y]) => prop('ball', '#d8c860', x, h - w + y - 0.35, z, 0.75, 0.7, 0.75))] },
  desk: {
    instead: true,
    parts: ({ w, h, d }) => [
      prop('box', WOOD, 0, h - 0.24, 0, w, 0.24, d), ...[-1, 1].map((s) => prop('box', '#6a3a2a', s * (w / 2 - 0.55), 0, 0, 0.9, h - 0.2, d - 0.2)), prop('box', '#5a3024', 0, 0, 0, w - 0.4, h - 0.3, 0.3),
      ...[-1, 1].flatMap((s) => [prop('box', CREAM, s * w * 0.18, h - 0.01, s * 0.3, 0.8, 0.05, 0.6), prop('tube', GOLD, s * w * 0.36, h - 0.02, -s * 0.35, 0.14, 0.3, 0.14), prop('taper', '#2fa86a', s * w * 0.36, h + 0.14, -s * 0.35, 0.7, 0.24, 0.5)]),
    ],
  },
  pile: { instead: true, parts: ({ w, h, d }) => { const n = Math.round(h / 0.35); return times(n, (i) => { const out = [0, 0.16, -0.1, 0.05][i % 4]; return [prop('box', BOOKS[(i * 3) % BOOKS.length], out / 2, (i * h) / n, 0, w - Math.abs(out), h / n - 0.02, d - Math.abs(out)), prop('box', CREAM, out / 2, (i * h) / n + 0.06, d * 0.04, w - 0.3, h / n - 0.14, d)]; }); } },
  // Checkout
  counter: { instead: true, parts: ({ w, h, d }) => [prop('box', '#d8263c', 0, 0, 0, w - 0.1, h - 0.16, d - 0.1), prop('box', '#e8dcc0', 0, h - 0.16, 0, w, 0.16, d), prop('box', GOLD, 0, 0.4, 0, w - 0.06, 0.2, d - 0.06), prop('box', INK, -w * 0.28, h - 0.01, 0, 1, 0.05, d - 0.3), prop('box', GREY, -w * 0.05, h, 0.35, 0.3, 0.22, 0.4)] },
  screen: { instead: true, parts: ({ w, h, d }) => [prop('box', GREY, 0, 0, 0, 0.3, 0.4, 0.3), prop('box', INK, 0, 0.3, 0, w, h - 0.3, d), ...[0.45, 0.65, 0.85].map((y, i) => prop('box', i ? '#5fe08a' : GOLD, 0.05 * i, y, 0, w - 0.4 - i * 0.12, 0.1, d + 0.04))] },
  sweets: {
    instead: true,
    parts: ({ w, h, d }) => [
      prop('box', '#7b45c4', 0, 0, 0, w * 0.3, h, d), prop('box', GOLD, 0, h - 0.4, 0, w * 0.5, 0.4, d), ...[0, 0.68, 1.36].flatMap((y, k) => [
        prop('box', '#e8dcc0', 0, y, 0, w, 0.12, d), ...times(5, (i) => [-1, 1].map((s) => prop('plain', ['#e8407a', '#5fc04a', '#f0d030', '#b48aff', '#40c0a0'][(i * 2 + k) % 5], s * 0.28, y + 0.1, (i - 2) * 0.4, 0.3, 0.4, 0.3))),
      ]),
    ],
  },
  milk: { instead: true, parts: ({ w, h, d }) => [prop('box', '#e8e4d4', 0, 0, 0, w, h - 0.7, d), prop('box', '#3fae49', 0, 0.5, 0, w + 0.04, 0.8, d + 0.04), prop('ball', '#e8e4d4', 0, 0.6, 0, 0.6, 0.6, d + 0.1), prop('box', '#3fae49', 0, h - 0.75, 0, w - 0.3, 0.45, d), prop('box', '#e8e4d4', 0, h - 0.4, 0, 0.24, 0.4, d), prop('tube', '#d8263c', w * 0.42, h - 0.75, 0, 0.5, 0.5, 0.5)] },
  flakes: { instead: true, parts: ({ w, h, d }) => [prop('box', '#7b45c4', 0, 0, 0, w, h, d), prop('box', GOLD, 0, h - 0.8, 0, w - 0.4, 0.5, d + 0.04), prop('ball', '#e8e4d4', 0, 0.3, 0, w * 0.66, 0.9, d + 0.12), prop('box', '#7b45c4', 0, 0.75, 0, w * 0.7, 0.55, d + 0.02), ...[-0.5, 0, 0.5].map((x, i) => prop('ring', '#e8b030', x, 0.72 + (i % 2) * 0.16, 0, 0.44, 0.2, d + 0.1))] },
  tin: { instead: true, parts: ({ w, h }) => [prop('tube', '#c0304a', 0, 0.08, 0, w * 1.08, h - 0.16, w * 1.08), ...[0, h - 0.12].map((y) => prop('tube', STEEL, 0, y, 0, w * 1.12, 0.12, w * 1.12)), prop('tube', '#e8dcc0', 0, 0.42, 0, w * 1.1, 0.5, w * 1.1), prop('ring', GREY, 0.3, h, 0, 0.6, 0.06, 0.4)] },
  pineapple: {
    instead: true,
    parts: ({ w, h }) => [
      prop('ball', '#d8a820', 0, -0.05, 0, w * 1.1, h - 0.7, w * 1.1), ...times(4, (k) => times(8, (i) => { const y = 0.35 + k * 0.42, r = Math.sqrt(1 - ((y - 1.1) / 1.25) ** 2) * w * 0.53, a = (i + (k % 2) / 2) * 0.7854; return [prop('plain', '#a86a18', Math.cos(a) * r, y, Math.sin(a) * r, 0.2, 0.2, 0.2)]; })),
      ...times(7, (i) => [prop('cone', i % 2 ? '#3a8a2a' : '#5fb03a', i ? Math.cos(i * 1.0472) * 0.36 : 0, h - 0.95, i ? Math.sin(i * 1.0472) * 0.36 : 0, 0.5, i ? 0.75 : 0.95, 0.5)]),
    ],
  },
  offer: { parts: ({ w, h, d }) => times(Math.round(d), (i) => [prop('box', i % 2 ? GOLD : '#d8263c', 0, 0.2, i + 0.5 - d / 2, w + 0.05, h - 0.4, 0.9)]) },
  // Overpacked
  parcel: {
    parts: ({ w, d }) => {
      const thin = w < d, long = Math.max(w, d), put = (color: string, at: number, y: number, wide: number, high: number): Prop => prop('box', color, thin ? 0 : at, y, thin ? at : 0, thin ? 0.46 : wide, high, thin ? wide : 0.46);
      return [put('#c8a878', 0, 0, long, 0.3), put('#d02048', 0, 1.9, long, 0.26), ...[-0.55, 0.2].flatMap((x) => [put('#5a3a24', x, 0.5, 0.16, 0.6), { ...put('#5a3a24', x, 1, 0.56, 0.5), shape: 'cone' as const }])];
    },
  },
  paper: {
    parts: ({ w, h, d }, b) => {
      const c = b.max.y < 1 ? '#5a3ab0' : b.max.y < 2 ? '#c81e4e' : '#1f8a5a';
      return [prop('box', c, 0, h - 0.03, 0, w - 1, 0.05, d - 1), prop('box', GOLD, 0, h - 0.02, 0, 0.7, 0.05, d - 1), prop('box', GOLD, 0, h - 0.02, 0, w - 1, 0.05, 0.7)];
    },
  },
  flap: { parts: ({ w, h, d }) => { const thin = w < d; return [prop('box', '#e0d0a0', 0, h - 0.03, 0, thin ? w - 1 : 1.6, 0.05, thin ? 1.6 : d - 1), ...[-1, 1].map((s) => prop('box', '#7a5a3a', thin ? w * 0.3 : s * w * 0.3, h - 0.03, thin ? s * d * 0.32 : -d * 0.25, thin ? 0.5 : 3, 0.05, thin ? 3 : 0.5))]; } },
  peanut: {
    instead: true,
    parts: ({ w, h, d }) => {
      const thin = w < d, long = Math.max(w, d);
      return [[-1, 0.12], [0, -0.14], [1, 0.12]].map(([s, off]) => { const at = s * (long / 2 - 0.62); return prop('ball', s ? '#e4dcc4' : '#d4ccb0', thin ? off : at, 0, thin ? at : off, 1.5, h, 1.5); });
    },
  },
  foam: { instead: true, parts: ({ w, h, d }) => [prop('box', '#e4dcc4', 0, 0, 0, w, h, d), ...[0.5, 1.2, 1.9].map((y) => prop('box', '#b8dcc0', 0, y, 0, w + 0.04, 0.24, d + 0.04))] },
  box: { parts: ({ w, h }) => [prop('box', '#e0d0a0', 0, 0.02, 0, w + 0.05, h + 0.02, 0.6)] },
  duck: {
    instead: true,
    parts: ({ w, h, d }) => [
      prop('ball', '#ffe03a', -0.1, 0, 0, w * 0.92, h * 0.6, d * 0.98), prop('ball', '#ffe03a', w * 0.2, h * 0.42, 0, 0.95, h * 0.58, 0.95), prop('cone', '#ffe03a', -w * 0.42, h * 0.3, 0, 0.5, 0.6, 0.5),
      prop('ball', '#d8263c', w * 0.46, h * 0.6, 0, 0.5, 0.2, 0.45), ...[-1, 1].flatMap((s) => [prop('ball', INK, w * 0.36, h * 0.74, s * 0.28, 0.2, 0.22, 0.2), prop('ball', '#e8c020', -0.15, h * 0.2, s * d * 0.44, 0.9, 0.5, 0.3)]),
    ],
  },
  // Bad Neighbours. Each house has a wallpaper of its own
  house: {
    instead: true,
    parts: ({ w, h, d }, b) => {
      const left = b.min.x + b.max.x < 0, thin = w < d, long = Math.max(w, d), n = Math.round(long / 1.3), floors = h > 5 ? [1.2, 5.2] : [0];
      return [
        prop('box', left ? '#8a3f72' : '#5f7a34', 0, 0, 0, w, h, d), ...times(n, (i) => { const at = ((i + 0.5) / n - 0.5) * long; return [prop('plain', left ? '#b86a98' : '#8fa850', thin ? 0 : at, 0.02, thin ? at : 0, thin ? w + 0.05 : 0.45, h - 0.04, thin ? 0.45 : d + 0.05)]; }),
        ...floors.map((y) => prop('box', CREAM, 0, y, 0, w + 0.1, 0.3, d + 0.1)), ...(h > 5 ? [prop('box', CREAM, 0, h - 0.2, 0, w + 0.2, 0.24, d + 0.2)] : [prop('box', GOLD, 0, 1.3, long * 0.2, w + 0.16, 1.1, 1.5), prop('box', left ? '#5fa83a' : '#d03a6a', 0, 1.42, long * 0.2, w + 0.2, 0.86, 1.26), prop('ball', CREAM, 0, 1.55, long * 0.2, w + 0.26, 0.6, 0.6)]),
      ];
    },
  },
  fence: {
    instead: true,
    parts: ({ w, h, d }) => { const thin = w < d, long = Math.max(w, d), n = Math.round(long / 0.8); return [...[1.5, 3.1].map((y) => prop('box', '#8a7a58', 0, y, 0, w, 0.3, d)), prop('box', '#b8a888', 0, 0, 0, thin ? w - 0.2 : w, h - 0.3, thin ? d : d - 0.2), ...times(n, (i) => { const at = ((i + 0.5) / n - 0.5) * long; return [prop('plain', '#c8bc9c', thin ? 0 : at, 1.1, thin ? at : 0, thin ? w - 0.1 : 0.56, h - 1.1 - (i % 2) * 0.2, thin ? 0.56 : d - 0.1)]; })]; },
  },
  // The garden behind the rooms
  lawn: { parts: ({ w, h, d }) => { const wide = d > 20 ? 4.6 : 4; return times(Math.round(d / 1.5), (i) => [prop('box', i % 2 ? '#4f8a3a' : '#5f9a44', wide / 2 - w / 2 + 0.05, h - 0.02, (i + 0.5) * (d / Math.round(d / 1.5)) - d / 2, wide - 0.4, 0.05, d / Math.round(d / 1.5))]); } },
  gnome: {
    instead: true,
    parts: ({ w, h, d }) => [
      prop('tube', '#7a5ad0', 0, 0, 0, w, 0.75, d * 0.95), prop('tube', INK, 0, 0.42, 0, w * 1.02, 0.14, d * 0.98), prop('ball', '#e8b8a0', 0, 0.55, 0, w * 0.75, 0.7, d * 0.75), prop('ball', '#e8e0d0', w * 0.16, 0.35, 0, w * 0.66, 0.65, d * 0.8),
      prop('ball', '#e09080', w * 0.4, 0.85, 0, 0.24, 0.22, 0.24), ...[-1, 1].map((s) => prop('ball', INK, w * 0.33, 1.02, s * 0.17, 0.1, 0.12, 0.1)), prop('cone', '#d02040', 0, 1.08, 0, w * 0.86, h - 1.08, d * 0.86),
    ],
  },
  window: { parts: ({ w, h, d }) => [...[0, h - 0.16].map((y) => prop('box', CREAM, 0, y, 0, w + 0.06, 0.16, d)), ...[-0.5, 0, 0.5].map((f) => prop('box', CREAM, 0, 0, f * (d - 0.14), w + 0.06, h, 0.14)), prop('box', CREAM, 0, h * 0.55, 0, w + 0.04, 0.12, d)] },
  tiles: { parts: ({ w, h, d }) => { const n = Math.floor(d - 0.6); return times(n, (i) => [prop('plain', i % 2 ? '#7a3a4a' : '#8f4a58', 0, h - 0.03, i + 0.5 - n / 2, w - 0.8, 0.05, 0.94)]); } },
  plank: { parts: ({ w, h, d }) => [prop('box', WOOD, 0, 0.02, 0, w - 0.1, h, d - 0.2), ...[-1, 1].flatMap((s) => [-0.4, 0.4].map((z) => prop('tube', STEEL, s * (w / 2 - 0.4), h, z, 0.16, 0.05, 0.16)))] },
  // Its back to the street
  sofa: {
    instead: true,
    parts: ({ w, h, d }, b) => {
      const c = b.min.x + b.max.x < 0 ? '#2f9a7a' : '#c02a50', light = b.min.x + b.max.x < 0 ? '#5fc09a' : '#e06080';
      return [prop('box', c, 0, 0, 0, w, 0.5, d), prop('box', c, w / 2 - 0.25, 0, 0, 0.5, h, d), ...[-1, 1].flatMap((s) => [prop('box', c, 0, 0, s * (d / 2 - 0.2), w, 1.25, 0.4), prop('box', light, -0.25, 0.45, s * 0.67, w - 0.5, 0.65, 1.26), prop('box', light, w / 2 - 0.55, 0.65, s * 0.67, 0.3, 0.7, 1.2)]), prop('box', GOLD, w / 2 - 0.75, 1.05, -0.8, 0.5, 0.3, 0.5)];
    },
  },
  wardrobe: { instead: true, parts: ({ w, h, d }) => [prop('box', WOOD, 0, 0.1, 0, w - 0.06, h - 0.2, d - 0.06), prop('box', '#6a3a2a', 0, h - 0.16, 0, w, 0.16, d), prop('box', '#6a3a2a', 0, 0, 0, w, 0.14, d), ...[-1, 1].flatMap((s) => [prop('box', '#a86a48', 0, 0.3, s * d * 0.24, w, h - 0.65, d * 0.4), prop('ball', GOLD, 0, 1.2, s * 0.12, w + 0.12, 0.14, 0.14)])] },
  fridge: { instead: true, parts: ({ w, h, d }) => [prop('box', '#dcd8c8', 0, 0, 0, w, h, d), prop('box', INK, 0, h * 0.62, 0, w + 0.02, 0.05, d + 0.02), ...[0.5, 0.72].map((f) => prop('box', GREY, -w / 2 - 0.04, h * f - 0.2, -d * 0.32, 0.1, 0.44, 0.1)), ...[[0.3, 2, '#e8407a'], [0, 2.15, '#5fc04a'], [0.35, 1.3, GOLD]].map(([z, y, c]) => prop('box', c as string, -w / 2, y as number, z as number, 0.06, 0.18, 0.18))] },
  bath: {
    instead: true,
    parts: ({ w, h, d }) => [prop('box', '#e4dccc', 0, 0.15, 0, w - 0.1, h - 0.35, d - 0.1), prop('box', '#f0e8d8', 0, h - 0.24, 0, w, 0.24, d), prop('box', '#8fdcc0', 0, h - 0.03, 0, w - 0.4, 0.05, d - 0.4), ...[-1, 1].flatMap((s) => [-1, 1].map((t) => prop('plain', GOLD, s * (w / 2 - 0.3), 0, t * (d / 2 - 0.4), 0.35, 0.35, 0.35))), ...[[0.2, 0.5, 0.7], [-0.25, 0.9, 0.55], [0.1, 1.1, 0.5]].map(([x, z, r]) => prop('ball', '#ffffff', x, h - 0.12, z, r, r * 0.6, r)), prop('tube', GOLD, 0, h, -d / 2 + 0.15, 0.12, 0.35, 0.12)],
  },
  // Turned up, and aimed at the other house
  speaker: { instead: true, parts: ({ w, h, d }) => [prop('box', '#3a3248', 0, 0, 0, w, h, d), ...[[0.12, 1.5], [1.62, 0.8]].flatMap(([y, r]) => [prop('tube', GOLD, w / 2, y, 0, 0.1, r, r, 'x'), prop('tube', '#1c1828', w / 2 + 0.03, y + r * 0.08, 0, 0.1, r * 0.84, r * 0.84, 'x'), prop('ball', '#ff4f9a', w / 2 + 0.05, y + r * 0.32, 0, 0.3, r * 0.36, r * 0.36)])] },
  chimney: { instead: true, parts: ({ w, h, d }) => [...times(5, (i) => [prop('box', i % 2 ? '#a04a4a' : '#8a3a40', 0, (i * (h - 0.4)) / 5, 0, w - (i % 2) * 0.08, (h - 0.4) / 5, d - (i % 2) * 0.08)]), prop('box', CREAM, 0, h - 0.4, 0, w + 0.1, 0.25, d + 0.1), ...[-1, 1].map((s) => prop('tube', '#a04a4a', s * 0.42, h - 0.2, 0, 0.55, 0.4, 0.55))] },
  hedge: { instead: true, parts: ({ w, h, d }) => times(4, (i) => [prop('ball', i % 2 ? '#3f8a34' : '#4f9f3e', 0, -0.1, (i - 1.5) * (d - 1.1) / 3, w * 1.25, h + 0.1, 1.3)]) },
  // Say Aaah
  flesh: { parts: () => [] }, palate: { parts: () => [] }, cheek: { parts: () => [] }, // see pieces in arena.ts
  tooth: { instead: true, parts: (size, b) => [...tooth(size, b, '#f2e6c8'), ...(Math.round(b.min.x + b.max.z) % 3 ? [] : [prop('soft', '#4fa838', size.w * 0.22, size.h * 0.5, size.d / 2, 0.7, 0.5, 0.2)])] }, // spinach
  gold: { instead: true, parts: (size, b) => tooth(size, b, '#ffc81a') },
  rotten: { instead: true, parts: (size, b) => [...tooth(size, b, '#e6d9a8'), ...[-1, 1].map((s) => prop('ball', '#3a1c10', 0.25 * s, size.h * 0.42, (s * size.d) / 2, 1, 0.95, 0.24)), prop('ball', '#3a1c10', 0.3, size.h - 0.12, 0, 0.9, 0.22, 0.8)] },
  // The first team starts at the throat, the second one behind the front teeth.
  tonsil: {
    instead: true,
    parts: (size, b) => (b.min.x > 0 ? tooth(size, b, '#f2e6c8') : [prop('soft', '#d84468', 0, 0, 0, size.w, size.h, size.d), ...[-0.7, 0.1, 0.8].map((z) => prop('ball', '#a82850', size.w / 2, size.h * (0.2 + Math.abs(z) * 0.15), z, 0.14, size.h * 0.55, 0.22))]),
  },
  tongue: { parts: ({ w, h, d }) => (h > 2 ? [prop('box', '#a82850', 0, h - 0.02, 0, w - 1.2, 0.05, 0.3), ...times(14, (i) => [prop('ball', '#ff86a4', ((i * 0.618) % 1 - 0.5) * (w - 1.6), h - 0.03, (i % 2 ? 1 : -1) * (0.8 + ((i * 0.37) % 1) * (d / 2 - 1.6)), 0.4, 0.08, 0.4)])] : []) },
  pill: { instead: true, parts: ({ w, h }) => [prop('tube', '#48c890', 0, 0, 0, w, h / 2, w), prop('tube', '#fff6e8', 0, h / 2, 0, w, h / 2, w), prop('box', '#c8c0b0', 0, h - 0.02, 0, w * 0.7, 0.05, 0.14)] },
  // Pop-up Book
  book: { parts: ({ w, d }) => [prop('box', '#c02048', 0, -0.35, 0, w + 0.7, 0.6, d + 0.7), ...times(9, (i) => [prop('box', i % 2 ? '#a89468' : '#f0e4c4', 0, 0.6 + i * 0.72, 0, w + 0.02, 0.14, d + 0.02)])] },
  tower: { instead: true, parts: (s) => [...cut(STONE, s), ...around(s, '#6a4ca4', 0.9, 0.9, 0.3, 1.5), ...around(s, '#2a1a4a', s.h - 2, 0.5, 1, 9), ...around(s, '#6a4ca4', s.h - 0.7, 0.9, 0.3, 1.5)] },
  stone: { instead: true, parts: (s) => cut('#a88cdc', s) },
  rampart: { instead: true, parts: (s) => [...cut(STONE, s), ...around(s, '#6a4ca4', s.h * 0.3, 0.8, 0.28, 1.6), ...around(s, '#a88cdc', s.h - 0.55, 0.7, 0.4, 1.4)] },
  // Three layers of paper with a crest of foam
  wave: {
    instead: true,
    parts: ({ w, h, d }) => { const n = Math.round(d / 1.25); return [prop('box', SEA, 0, 0, 0, w, h - 0.35, d), ...times(n, (i) => { const z = ((i + 0.5) / n - 0.5) * d; return [prop('tube', SEA, 0, h - 1.1, z, w - 0.04, 1.08, d / n, 'x'), prop('tube', FOAM, 0, h - 0.62, z, w + 0.08, 0.62, 0.62, 'x'), prop('tube', '#2f9a80', 0, h - 1.25, z + (i % 2 ? 0.2 : -0.2), w + 0.05, 0.4, 0.4, 'x')]; })]; },
  },
  hull: { instead: true, parts: (s) => [...cut(BOAT, s), prop('box', PAPER, 0, 0.5, 0, s.w, 0.16, s.d + 0.06), prop('box', '#c8a868', 0, s.h, 0, s.w - 0.6, 0.04, s.d - 0.6), ...times(3, (i) => [prop('tube', PAPER, (i - 1) * 1.7, 0.75, 0, 0.6, 0.6, s.d + 0.08, 'z'), prop('tube', '#3a1430', (i - 1) * 1.7, 0.85, 0, 0.4, 0.4, s.d + 0.12, 'z')])] },
  bow: { instead: true, parts: (s) => [...cut(BOAT, s), prop('box', PAPER, 0, 0.5, 0, s.w + 0.06, 0.16, s.d + 0.06)] },
  sail: { instead: true, parts: (s) => [...cut(PAPER, s), ...[0.45, 1.45, 2.45].map((y) => prop('box', '#c8304a', 0, y, 0, s.w - 0.02, 0.45, s.d + 0.04))] },
  mast: { instead: true, parts: ({ w, h, d }) => [prop('box', '#5a3020', 0, 0, 0, w, h, d)] },
  whale: { instead: true, parts: (s) => [prop('soft', WHALE, 0, 0, 0, s.w, s.h, s.d), prop('soft', '#c8b8e8', 0.1, 0, 0, s.w - 0.1, 0.5, s.d + 0.06), ...[-1, 1].flatMap((k) => [prop('ball', PAPER, s.w / 2 - 0.7, 1, (k * s.d) / 2, 0.5, 0.5, 0.16), prop('ball', '#20103a', s.w / 2 - 0.6, 1.05, (k * s.d) / 2, 0.24, 0.3, 0.24), prop('box', PAPER, s.w / 2 - 0.9, 0.7, (k * s.d) / 2, 1.5, 0.12, 0.08)]), prop('ball', FOAM, 0.2, s.h - 0.1, 0, 0.8, 0.45, 0.8)] },
  tail: { instead: true, parts: (s) => [prop('soft', WHALE, 0, 0, 0, s.w, s.h - 0.1, s.d - 0.3), prop('soft', '#8a5fe0', 0, s.h - 0.7, 0, s.w + 0.1, 0.7, s.d + 0.5)] },
  // What a doctor holds the tongue down with
  stick: { parts: ({ w, h, d }) => [prop('box', '#dcc894', 0, h - 0.04, 0, w - 0.9, 0.07, d - 0.9), ...[-0.9, -0.2, 0.6].map((x) => prop('box', '#b89c60', x, h - 0.03, 0, 0.06, 0.07, d - 2))] },
  // Plughole
  enamel: { parts: ({ w, h, d }) => [prop('box', '#d8dcc8', 0, 0, 0, w + 0.06, h - 0.45, d + 0.06)] },
  floater: {
    instead: true,
    parts: ({ w, h, d }) => [
      prop('box', DUCK, 0, 0.1, 0, w, h - 0.1, d), prop('tube', DUCK, 0, 0, 0, w + 0.5, h - 0.25, d + 0.5), prop('box', '#fff28a', 0, h - 0.03, 0, w - 0.7, 0.05, d - 0.7),
      ...[-1, 1].map((s) => prop('ball', '#d8c820', -0.7, 0.35, s * (d / 2), 2.2, 0.7, 0.5)), prop('cone', DUCK, -w / 2 + 0.1, h - 0.5, 0, 0.9, 0.7, 1),
    ],
  },
  beak: {
    instead: true,
    parts: ({ w, h, d }) => [
      prop('ball', DUCK, 0, 0, 0, w + 0.2, h, d + 0.2), prop('ball', RED, w / 2 + 0.05, h * 0.36, 0, 0.6, 0.34, 0.9), ...[-1, 1].map((s) => prop('ball', INK, w * 0.36, h * 0.62, s * 0.5, 0.3, 0.34, 0.3)),
    ],
  },
  soap: { instead: true, parts: ({ w, h, d }) => [prop('box', '#f27ac0', 0, 0, 0, w, h, d), prop('box', '#ffa8da', 0, h - 0.02, 0, w - 0.8, 0.05, d - 0.8), prop('ball', '#ffffff', w / 2 - 0.4, h - 0.1, d / 2 - 0.5, 0.6, 0.3, 0.6), prop('ball', '#ffffff', w / 2 - 0.9, h - 0.1, d / 2 - 0.3, 0.4, 0.24, 0.4)] },
  // A row of bottles
  shampoo: {
    instead: true,
    parts: ({ w, h, d }) => {
      const thin = w < d, long = Math.max(w, d), n = Math.round(long);
      return times(n, (i) => {
        const at = ((i + 0.5) / n - 0.5) * long, c = ['#8a4ae0', '#5ac83a', '#e83a7a'][i % 3], one = (color: string, y: number, high: number, wide: number): Prop => prop('box', color, thin ? 0 : at, y, thin ? at : 0, wide, high, wide);
        return [one(c, 0, h - 0.5, 0.96), one(WHITE, 0.5, 0.6, 0.98), one(WHITE, h - 0.5, 0.5, 0.7)];
      });
    },
  },
  valves: {
    instead: true,
    parts: ({ w, h, d }) => [
      prop('box', STEEL, 0, 0.5, 0, w - 0.6, 0.7, d * 0.7), prop('tube', STEEL, 0, 0, 0, d, h, d),
      ...[-1, 1].flatMap((s) => [prop('tube', STEEL, s * (w / 2 - 0.5), 0, 0, 0.9, 1.3, 0.9), prop('tube', s < 0 ? RED : '#5ac83a', s * (w / 2 - 0.5), 1.3, 0, 1, h - 1.35, 1)]),
    ],
  },
  spout: { instead: true, parts: ({ w, h, d }) => [prop('box', '#c4c4d2', 0, 0, 0, w, h, d), prop('box', '#e4e4ee', 0, h - 0.02, 0, w - 0.5, 0.04, d - 0.5)] },
  // Kitchen Scales
  pan: {
    instead: true,
    parts: ({ w, h, d }, b) => [
      prop('box', '#8c90a8', 0, 0, 0, w - 0.4, h - 0.3, d - 0.4), prop('box', '#9c9cb0', 0, h - 0.5, 0, w, 0.5, d),
      ...[-1, 1].flatMap((s) => [prop('box', scale(b), s * (w / 2 - 0.2), h - 0.62, 0, 0.5, 0.66, d + 0.1), prop('box', scale(b), 0, h - 0.62, s * (d / 2 - 0.2), w + 0.1, 0.66, 0.5)]),
      prop('ring', scale(b), 0, h - 0.01, 0, 5, 0.04, 5),
    ],
  },
  beam: { instead: true, parts: ({ w, h, d }, b) => [prop('box', scale(b), 0, 0, 0, w, h, d)] },
  // The needle never moves: the pans show enough.
  dial: {
    instead: true,
    parts: ({ w, h, d }, b) => [
      prop('box', scale(b), 0, 0, 0, w, h, d), prop('tube', CERAMIC, 0, 0.55, 0, w + 0.1, 2.5, 2.5, 'x'), prop('box', RED, 0, 1.75, 0, w + 0.16, 1.05, 0.16), prop('tube', INK, 0, 1.62, 0, w + 0.2, 0.36, 0.36, 'x'),
      ...times(8, (i) => [prop('box', INK, 0, 1.72 + Math.cos(i * 0.7854) * 1.02, Math.sin(i * 0.7854) * 1.02, w + 0.14, 0.16, 0.16)]),
    ],
  },
  weight: { instead: true, parts: ({ w, h }) => [prop('tube', '#7a4ad0', 0, 0, 0, w, h - 0.6, w), prop('tube', '#a47af0', 0, h - 0.62, 0, w * 0.86, 0.1, w * 0.86), prop('tube', '#7a4ad0', 0, h - 0.6, 0, w * 0.3, 0.3, w * 0.3), prop('ball', '#7a4ad0', 0, h - 0.5, 0, w * 0.6, 0.5, w * 0.6)] },
  apple: { instead: true, parts: ({ w, h }) => [prop('ball', '#c2d83a', 0, 0, 0, w + 0.1, h - 0.1, w + 0.1), prop('box', '#5a3a2a', 0, h - 0.3, 0, 0.12, 0.45, 0.12), prop('ball', '#3a8a2a', 0.3, h - 0.1, 0, 0.6, 0.1, 0.3)] },
  // Hourglass
  bulb: { parts: () => [] }, // see clear in arena.ts
  waist: { // from outside one sees that the glass is narrow in the middle
    instead: true,
    parts: ({ w, h, d }) => [prop('box', '#c8b888', 0, 0, 0, w, 0.8, d), w < d ? prop('box', '#e8dca8', w / 2 - 0.34, 0, 0, 0.6, h, d) : prop('box', '#e8dca8', 0, 0, d / 2 - 0.34, w, h, 0.6)],
  },
  // Going Up
  carpet: { parts: ({ w, h, d }, b) => [prop('box', tapestry(b.max.y), 0, h - 0.03, 0, w - 1.6, 0.05, d - 1.6)] },
  // Its other side gets the same windows and stripes.
  storey: {
    instead: true,
    parts: ({ w, h, d }, b) => [
      prop('box', wallpaper(b.min.y), 0, 0, 0, w, h, d), prop('box', IVORY, 0, 0, 0, w + 0.08, 0.3, d + 0.06), prop('box', IVORY, 0, h - 0.24, 0, w + 0.08, 0.26, d + 0.06),
      ...(h > 3 ? times(Math.floor(d / 2.6), (i) => { const z = ((i + 0.5) / Math.floor(d / 2.6) - 0.5) * d; return [prop('box', IVORY, 0, 1.4, z, w + 0.06, 1.7, 1.5), prop('box', '#ffe890', 0, 1.52, z, w + 0.1, 1.46, 1.26), prop('box', IVORY, 0, 1.4, z, w + 0.12, 1.7, 0.1)]; }) : []),
    ],
  },
  lift: { parts: ({ w, h, d }) => [-1, 1].flatMap((x) => [-1, 1].map((z) => prop('box', GOLD, x * (w / 2 - 0.3), h, z * (d / 2 - 0.3), 0.3, 0.08, 0.3))) }, // where its cables end, see cables in arena.ts
  pit: { parts: () => [] }, // the plate in the shaft, drawn like a platform that moves
  winch: { instead: true, parts: ({ w, h, d }) => [prop('box', GOLD, 0, 0, 0, w, h, d), ...(w > 3 ? [prop('tube', INK, 0, -0.38, 0, 1.4, 1.2, 1.2, 'x')] : [])] },
  crate: { instead: true, parts: ({ w, h, d }) => [prop('box', '#b89a6a', 0, 0, 0, w, h, d), prop('box', RED, 0, 0, 0, 0.3, h + 0.02, d + 0.04), prop('box', IVORY, 0.7, h - 0.01, 0.2, 0.7, 0.04, 0.5)] },
  bed: { instead: true, parts: ({ w, h, d }) => [prop('box', '#7a4a2a', 0, 0, 0, w, h * 0.45, d), prop('box', IVORY, 0, h * 0.4, 0, w - 0.1, h * 0.45, d - 0.1), prop('box', '#8a5ae0', 0, h * 0.42, d * 0.14, w + 0.04, h * 0.5, d * 0.7), prop('box', '#ffffff', 0, h * 0.82, -d * 0.36, w * 0.75, h * 0.18, 0.8)] },
  plant: { instead: true, parts: ({ w, h }) => [prop('taper', '#a83a5a', 0, 0, 0, w * 0.8, 0.8, w * 0.8), ...[[0, 0.55, 0, 1], [0.3, 1.1, 0.2, 0.7], [-0.3, 1, -0.2, 0.75], [0.1, 1.5, -0.2, 0.6]].map(([x, y, z, s]) => prop('ball', '#4aa83a', x, y, z, w * s, (h - 1.5) * 1.02, w * s))] },
  // Cheese: round dents all over
  gouda: {
    parts: ({ w, h, d }) => {
      // A light rim makes them look shallow, so nobody takes them for a way through.
      const at = (long: number, one: (color: string, a: number, y: number, s: number, out: number) => Prop): Prop[] => times(Math.round(long / 2.6), (i) => {
        const s = [1.5, 0.8, 1.15, 0.6][i % 4], a = ((i + 0.5) / Math.round(long / 2.6) - 0.5) * (long - 0.6), y = 0.5 + ((i * 1.9 + long) % (h - s - 0.8));
        return [one('#f4eeb0', a, y, s, 0.04), one('#d6cc62', a, y + 0.14, s - 0.14, 0.07)];
      });
      return [...at(d, (c, a, y, s, out) => prop('spot', c, 0, y, a, w + out, s, s, 'x')), ...at(w, (c, a, y, s, out) => prop('spot', c, a, y, 0, s, s, d + out, 'z'))];
    },
  },
  // Its underside is the ceiling of a tunnel. The ground of the upper tunnels is paler than the walls.
  slice: { parts: ({ w, h, d }, b) => {
    const above = b.max.y > 6;
    return [
      prop('box', '#fff2c4', 0, -0.03, 0, w - 0.1, 0.4, d - 0.1), ...(above ? [] : [prop('box', '#ece2bc', 0, h - 0.03, 0, w - 0.3, 0.04, d - 0.3)]),
      ...times(Math.round((w * d) / (above ? 14 : 28)), (i) => { const s = [1.7, 0.8, 1.2][i % 3]; return [prop('spot', above ? ['#b8b254', '#aca648'][i % 2] : '#dcd0a0', (((i * 0.618 + 0.3) % 1) - 0.5) * (w - s - 0.8), h - 0.02, (((i * 0.383 + 0.2) % 1) - 0.5) * (d - s - 0.8), s, 0.04, s)]; }),
    ];
  } },
  grapes: {
    instead: true,
    parts: ({ w, h, d }) => {
      const nx = Math.max(1, Math.round(w / 0.85)), nz = Math.max(1, Math.round(d / 0.85)), s = 0.98;
      return times(3, (k) => times(nx * nz, (i) => { const x = ((i % nx) + 0.5) / nx - 0.5, z = (Math.floor(i / nx) + 0.5) / nz - 0.5; return [prop('bead', ['#6a2a9a', '#7c38b0', '#5a2088'][(i + k) % 3], x * w * (1 - k * 0.04), (k * (h - s)) / 2, z * d * (1 - k * 0.04), w / nx + 0.14, s, d / nz + 0.14)]; }))
        .concat(prop('tube', '#6a8a2a', 0, h - 0.2, 0, 0.16, 0.5, 0.16), prop('ball', '#5aa03a', 0.2, h - 0.08, 0, 0.8, 0.12, 0.5));
    },
  },
  board: { parts: ({ w, h, d }) => [prop('box', '#b89c8c', 0, 0.05, 0, w + 0.08, h - 0.03, d + 0.08), ...times(9, (i) => [prop('box', '#a08474', 0, h, ((i + 0.5) / 9 - 0.5) * d, w - 1, 0.03, 0.12)])] },
  mouse: {
    instead: true,
    parts: ({ w, h, d }) => [
      prop('ball', '#a8a0b8', 0, 0, 0.1, w, h, d), prop('cone', '#a8a0b8', 0, 0.15, -d / 2, 0.6, 0.6, 0.6), prop('ball', '#e87898', 0, 0.3, -d / 2 - 0.2, 0.22, 0.22, 0.22),
      ...[-1, 1].flatMap((s) => [prop('ball', '#e8a0b8', s * 0.4, h - 0.35, -0.3, 0.55, 0.6, 0.2), prop('ball', INK, s * 0.26, 0.62, -d / 2 + 0.1, 0.16, 0.16, 0.16)]),
    ],
  },
  // Big Numbers: the rounds of the own team are green on every screen, see partsOf
  first: { parts: painted('#7cc42e') },
  second: { parts: painted('#dc3f92') },
  dot: { parts: painted('#eae0c0') },
  trophy: {
    instead: true,
    parts: ({ w, h }) => [
      prop('box', DARK, 0, 0, 0, w, 0.35, w), prop('tube', GOLD, 0, 0.35, 0, w * 0.55, 0.14, w * 0.55), prop('tube', GOLD, 0, 0.4, 0, 0.28, 0.5, 0.28),
      prop('ball', GOLD, 0, 0.7, 0, w * 0.96, 1.5, w * 0.96), prop('tube', GOLD, 0, 1.4, 0, w * 0.96, h - 1.4, w * 0.96), prop('tube', '#a8801a', 0, h - 0.02, 0, w * 0.8, 0.03, w * 0.8),
      ...[-1, 1].map((s) => prop('ring', GOLD, s * 0.6, 1.2, 0, 0.7, 0.12, 0.7)),
    ],
  },
  // The Cat
  paw: { instead: true, parts: () => [] }, // drawn with the cat, see cat.ts
  cloth: { parts: checked },
  dish: {
    parts: ({ w, h, d }) => {
      const r = Math.min(w, d) - 1.4, toe = (a: number): Prop => prop('ball', '#b48aa8', Math.sin(a) * r * 0.24, h - 0.02, -Math.cos(a) * r * 0.24, r * 0.12, 0.08, r * 0.15);
      return [prop('tube', '#f2ece4', 0, h - 0.04, 0, r, 0.08, r), prop('ring', '#c23a66', 0, h, 0, r, 0.06, r), prop('ball', '#b48aa8', 0, h - 0.02, 0, r * 0.3, 0.08, r * 0.24), ...[-1.05, -0.35, 0.35, 1.05].map(toe)];
    },
  },
  cake: {
    parts: ({ w, h }) => [
      prop('box', '#6a2f3c', 0, 0, 0, w + 0.02, h - 0.3, w + 0.02), prop('box', CERAMIC, 0, h * 0.4, 0, w + 0.05, 0.2, w + 0.05), prop('box', '#f0a4c0', 0, h - 0.34, 0, w + 0.06, 0.36, w + 0.06),
      ...[-1, 1].flatMap((s) => times(Math.round(w / 1.8), (i) => { const at = (i + 0.5) * 1.8 - w / 2, long = 0.35 + ((i * 7) % 4) * 0.14; return [prop('ball', '#f0a4c0', at, h - 0.2 - long, s * w / 2, 0.9, long + 0.2, 0.24), prop('ball', '#f0a4c0', s * w / 2, h - 0.2 - long, at, 0.24, long + 0.2, 0.9)]; })),
      ...[-1, 1].flatMap((s) => times(Math.round(w / 1.8), (i) => { const at = (i + 0.5) * 1.8 - w / 2, y = h - 0.05, e = s * (w / 2 - 0.25); return [prop('ball', CERAMIC, at, y, e, 0.6, 0.3, 0.6), prop('ball', CERAMIC, e, y, at, 0.6, 0.3, 0.6)]; })),
    ],
  },
  cherry: { instead: true, parts: ({ w, h }) => [prop('ball', '#c8203c', 0, -0.1, 0, w * 1.08, h, w * 1.08), prop('ball', '#ffb0c0', -0.42, h * 0.66, 0.5, 0.36, 0.26, 0.2), prop('tube', '#4a7a2a', 0, h - 0.2, 0, 0.12, 0.5, 0.12)] },
  mug: {
    instead: true,
    parts: ({ w, h }, { min, max }) => {
      const c = min.x * max.x > 0 && Math.round(Math.abs(min.x)) % 2 ? '#b8305a' : '#6d44b8';
      return [
        prop('tube', c, 0, 0, 0, w * 1.04, h - 0.08, w * 1.04), prop('ring', CERAMIC, 0, h - 0.2, 0, w * 1.08, 0.24, w * 1.08), prop('tube', '#5a3324', 0, h - 0.16, 0, w * 0.84, 0.12, w * 0.84), prop('tube', CERAMIC, 0, 0.5, 0, w * 1.06, 0.3, w * 1.06),
        prop('box', c, 0, 0.75, w / 2 + 0.28, 0.4, 1, 0.16), ...[0.75, 1.55].map((y) => prop('box', c, 0, y, w / 2 + 0.16, 0.4, 0.2, 0.3)),
      ];
    },
  },
  shaker: {
    instead: true,
    parts: ({ w, h }) => [prop('tube', '#2a8a6a', 0, 0, 0, w * 1.05, h - 0.55, w * 1.05), prop('tube', CERAMIC, 0, 0.35, 0, w * 1.07, 0.45, w * 1.07), prop('ball', STEEL, 0, h - 1.05, 0, w * 1.05, 1.05, w * 1.05), ...times(5, (i) => [prop('ball', INK, Math.cos(i * 1.2566) * 0.3, h - 0.14, Math.sin(i * 1.2566) * 0.3, 0.12, 0.1, 0.12)])],
  },
  /** With a fish on both large sides: cat food. */
  carton: {
    parts: ({ w, h, d }) => {
      const thin = w < d, flat = (shape: Prop['shape'], c: string, a: number, y: number, long: number, tall: number): Prop[] => [-1, 1].map((s) => (thin ? prop(shape, c, s * w / 2, y, a, 0.08, tall, long) : prop(shape, c, a, y, s * d / 2, long, tall, 0.08)));
      return [prop('box', CERAMIC, 0, h - 0.5, 0, w + 0.03, 0.3, d + 0.03), ...flat('ball', '#ffd6e0', -0.15, 0.7, 1.5, 0.8), ...flat('ball', '#ffd6e0', 0.75, 0.75, 0.5, 0.7), ...flat('ball', INK, -0.55, 1.1, 0.16, 0.16)];
    },
  },
  napkin: { parts: ({ w, h, d }) => [prop('box', '#7cc0a4', 0, h - 0.25, 0, w + 0.03, 0.27, d + 0.03), ...[-1, 1].flatMap((s) => [prop('box', CERAMIC, s * (w / 2 - 0.6), h, 0, 0.3, 0.05, d), prop('box', CERAMIC, 0, h, s * (d / 2 - 0.6), w, 0.05, 0.3)])] },
  knife: { parts: ({ w, h, d }) => [prop('box', STEEL, w * 0.14, 0.02, 0, w * 0.72, h, d + 0.02), prop('box', '#6d44b8', -w * 0.36, 0, 0, w * 0.28, h + 0.03, d + 0.04), ...[-0.44, -0.3].map((k) => prop('ball', CERAMIC, w * k, h - 0.04, 0, 0.3, 0.1, 0.3))] },
  // Waffle
  // One square for each hole, so that the pattern goes on where the edge between two is missing.
  crumb: { parts: ({ w, h, d }) => { const n = Math.round(w / d); return times(n, (i) => [prop('box', '#4e3018', (i - (n - 1) / 2) * d, h - 0.03, 0, d - 1.6, 0.05, d - 1.6)]); } },
  butter: {
    instead: true,
    parts: ({ w, h, d }) => [
      prop('box', '#e8d860', 0, 0, 0, w, h, d),
      ...[-1, 1].flatMap((s) => [[-0.3, 0.9], [0.12, 1.3], [0.36, 0.7]].map(([a, long]) => prop('ball', '#e8d860', s * a * w, h - 0.1 - long, (s * d) / 2, 0.7, long, 0.4))),
    ],
  },
  blueberry: { instead: true, parts: ({ w, h }) => [prop('ball', '#5a3a9a', 0, -0.05, 0, w * 1.1, h + 0.05, w * 1.1), prop('ring', '#3a2470', 0, h - 0.14, 0, w * 0.45, 0.16, w * 0.45)] },
  raspberry: {
    instead: true,
    parts: ({ w, h }) => [prop('tube', '#c81a4a', 0, 0, 0, w * 0.8, h - 0.1, w * 0.8), ...[[0, 0.94, 5], [0.36, 0.94, 5], [0.72, 0.6, 3]].flatMap(([y, wide, n], k) => times(n, (i) => { const a = ((i + k / 2) * 2 * Math.PI) / n; return [prop('ball', '#d8245a', Math.cos(a) * w * wide * 0.4, y * h, Math.sin(a) * w * wide * 0.4, 0.94, 0.52, 0.94)]; }))],
  },
  cream: {
    instead: true,
    parts: ({ w, h }) => [prop('ball', '#d8cebc', 0, -0.15, 0, w * 1.12, 0.95, w * 1.12), prop('ball', '#d8cebc', 0, 0.4, 0, w * 0.86, 0.8, w * 0.86), prop('ball', '#d8cebc', 0, 0.8, 0, w * 0.58, 0.7, w * 0.58), prop('ball', '#d8245a', 0, h - 0.45, 0, 0.6, 0.55, 0.6)],
  },
  // Under the Bed
  rug: { // two light stripes all around, and nothing over the rest, because it fills most of the picture
    parts: ({ w, h, d }) => [[1.4, 0.8], [3, 0.4]].flatMap(([far, wide]) => [-1, 1].flatMap((s) => [prop('box', '#c890b0', 0, h - 0.03, s * (d / 2 - far), w - 2 * far + wide, 0.05, wide), prop('box', '#c890b0', s * (w / 2 - far), h - 0.03, 0, wide, 0.05, d - 2 * far - wide)])),
  },
  // A white sheet, and one blanket over all pieces around the middle
  mattress: {
    parts: ({ w, h, d }, { min, max }) => {
      const mid = -Math.abs(min.x + max.x) / 2, [sheet, blanket, stripe] = ['#c8bca8', '#2a9a8a', '#e8d44a'];
      return ([[-99, -6.8, sheet], [-6.8, -5.8, blanket], [-5.8, -5, stripe], [-5, 5, blanket], [5, 5.8, stripe], [5.8, 6.8, blanket], [6.8, 99, sheet]] as [number, number, string][]).flatMap(([from, to, color]) => {
        const a = Math.max(-w / 2, from - mid), b = Math.min(w / 2, to - mid);
        return b - a > 0.05 ? [prop('box', color, (a + b) / 2, h - 0.03, 0, b - a, 0.05, d - 0.01)] : [];
      });
    },
  },
  bedboard: { instead: true, parts: ({ w, h, d }) => [prop('box', '#7a3a2a', 0, 0, 0, w * 0.7, h - 0.2, d), prop('box', '#94503a', 0, h - 0.4, 0, w, 0.4, d + 0.1), prop('box', '#94503a', 0, 0, 0, w, 0.4, d), ...times(Math.floor(d / 2.6), (i) => [prop('box', '#94503a', 0, 0.3, (i - (Math.floor(d / 2.6) - 1) / 2) * 2.6, w * 0.9, h - 0.6, 0.5)])] },
  leg: { instead: true, parts: ({ w, h, d }) => [prop('box', '#7a3a2a', 0, 0, 0, w, h, d), prop('box', '#94503a', 0, 0, 0, w + 0.2, 0.4, d + 0.2)] },
  sole: { instead: true, parts: ({ w, h, d }) => [prop('box', '#c83058', 0, 0, 0, w, h * 0.6, d), prop('box', '#d8ccc0', 0, h * 0.5, 0, w - 0.1, h * 0.5, d - 0.1)] },
  toes: { instead: true, parts: ({ w, h, d }) => [prop('box', '#c83058', 0.1, 0, 0, w - 0.2, h * 0.6, d), prop('tube', '#c83058', 0, h * 0.1, 0, w, h * 0.9, d, 'x'), prop('tube', '#d8ccc0', -w / 2 + 0.1, h * 0.05, 0, 0.4, h * 0.95, d, 'x'), prop('ball', '#e8d44a', 0.2, h - 0.25, 0, 0.6, 0.5, 0.6)] },
  // Dust, with ears and eyes
  bunny: {
    instead: true,
    parts: ({ w, h }) => [
      prop('ball', '#8a8298', 0, -0.15, 0, w * 1.12, h + 0.1, w * 1.12), ...times(3, (i) => [prop('ball', '#9a92a8', Math.cos(i * 2.0944 + 1) * 0.6, 0.1 + (i % 2) * 0.4, Math.sin(i * 2.0944 + 1) * 0.6, 1, 0.8, 1)]),
      ...[-1, 1].flatMap((s) => [prop('ball', '#9a92a8', 0, h - 0.45, s * 0.36, 0.3, 0.8, 0.4), prop('ball', '#ffffff', w * 0.46, h * 0.5, s * 0.3, 0.3, 0.42, 0.4), prop('plain', INK, w * 0.54, h * 0.56, s * 0.3, 0.12, 0.18, 0.18)]),
    ],
  },
  toys: { parts: ({ w, h, d }) => [prop('box', '#e8d44a', 0, h - 0.5, 0, w + 0.12, 0.3, d + 0.12), ...[-1, 1].map((s) => prop('box', '#e8d44a', 0, 0.02, s * d * 0.3, w + 0.08, h - 0.3, 0.3))] },
  nightstand: { parts: ({ w, h, d }) => [0.4, 2].flatMap((y) => [-1, 1].flatMap((s) => [prop('box', '#94503a', (s * w) / 2, y, 0, 0.12, 1.2, d - 0.8), prop('ball', GOLD, (s * w) / 2, y + 0.5, 0, 0.4, 0.3, 0.3)])).concat(prop('box', '#94503a', 0, h - 0.03, 0, w - 0.2, 0.05, d - 0.2)) },
  lamp: { instead: true, parts: ({ w, h }) => [prop('tube', GOLD, 0, 0, 0, w * 0.8, 0.2, w * 0.8), prop('tube', GOLD, 0, 0.1, 0, w * 0.4, h - 1, w * 0.4), prop('taper', '#ffe8b0', 0, h - 1.3, 0, w * 1.1, 1.3, w * 1.1)] },
  // Squeeze Box: red ridges with golden corners, and between them the steps of the folds, light and dark in turn
  ridge: { parts: ({ w, h, d }) => [prop('box', '#c01a3a', 0, h - 0.03, 0, w - 0.06, 0.05, d - 0.06), ...[-1, 1].map((s) => prop('box', GOLD, 0, h - 0.45, s * (d / 2 - 0.25), w + 0.06, 0.5, 0.56))] },
  // The deeper, the shorter, or the ends of all steps would flicker in the same place.
  fold: { instead: true, parts: ({ w, h, d }, { max }) => { const k = Math.round((1.55 - max.y) / 0.28); return [prop('box', k % 2 ? '#d8ccb0' : '#8e1830', 0, 0, 0, w, h, d - k * 0.03)]; } },
  // White keys, and the red frame around them
  keys: {
    parts: ({ w, h, d }) => { const n = Math.round(d / 1.7); return [prop('box', INK, 0, h - 0.03, 0, w - 0.1, 0.04, d - 0.1), ...times(n, (i) => [prop('box', '#d8d0bc', 0.45, h - 0.02, (i - (n - 1) / 2) * (d / n), w - 1.1, 0.06, d / n - 0.12)]), prop('box', '#c01a3a', 0.35 - w / 2, h - 0.02, 0, 0.6, 0.06, d - 0.1), ...[-1, 1].map((s) => prop('box', GOLD, 0, h - 0.5, s * (d / 2 - 0.2), w + 0.06, 0.4, 0.46))]; },
  },
  sharp: { instead: true, parts: ({ w, h, d }) => [prop('box', INK, 0, 0, 0, w, h, d), prop('box', '#4a4a60', 0, h - 0.02, 0, w - 0.3, 0.05, d - 0.3)] },
  grille: { instead: true, parts: ({ w, h, d }) => [prop('box', '#c01a3a', 0, 0.05, 0, w * 0.7, h - 0.1, d - 0.1), prop('box', GOLD, 0, h - 0.2, 0, w, 0.2, d), prop('box', GOLD, 0, 0, 0, w, 0.2, d), ...times(Math.round(d / 0.6), (i) => [prop('box', GOLD, 0, 0.1, (i - (Math.round(d / 0.6) - 1) / 2) * 0.6, w * 0.95, h - 0.2, 0.16)])] },
  knob: { instead: true, parts: ({ w, h, d }) => [prop('box', GOLD, 0, 0, 0, w, h, d), prop('box', '#7a1a8c', 0, 0.25, 0, w + 0.08, h - 0.5, d - 0.5)] },
  metronome: { instead: true, parts: ({ w, h }) => [prop('box', '#7a3a2a', 0, 0, 0, w, 0.5, w), prop('taper', '#94503a', 0, 0.4, 0, w, h - 0.5, w), prop('box', GOLD, 0, 0.7, 0, 0.14, h - 0.9, w * 0.8), prop('ball', GOLD, 0, h - 0.5, 0, 0.6, 0.5, 0.6)] },
  // Sock Drawer. No two socks of a pair are alike.
  drawer: {
    parts: ({ w, h, d }, { min, max }) => {
      const front = SOCKS[Math.round(max.y + Math.abs(min.z)) % SOCKS.length];
      return [
        prop('box', LINING, 0, h - 0.03, 0, w - 1.7, 0.05, d - 1.5), ...flatSock(-1.5, h, -0.6, 0, 1), ...flatSock(1.4, h, 0.7, 3, -1),
        ...[-1, 1].flatMap((s) => [
          prop('box', front, (s * w) / 2, 0.02, 0, 0.3, h + 0.12, d), prop('box', CERAMIC, s * (w / 2 + 0.13), 0.2, 0, 0.08, h - 0.3, d - 0.7), prop('box', front, s * (w / 2 + 0.16), 0.27, 0, 0.08, h - 0.44, d - 0.84),
          prop('ball', GOLD, s * (w / 2 + 0.2), h / 2 - 0.2, 0, 0.36, 0.4, 0.4),
        ]),
      ];
    },
  },
  // A row of small drawers that are shut runs around below its top.
  chest: {
    parts: ({ w, h, d }) => [
      prop('box', PINE, 0, 0.05, 0, w + 0.16, h - 0.5, d + 0.16), prop('box', PINE, 0, h - 0.03, 0, w - 1.6, 0.05, d - 1.6), ...flatSock(0.6, h, -4, 2, 1), ...flatSock(-0.7, h, 3.4, 5, -1),
      ...times(6, (i) => [-1, 1].flatMap((s) => {
        const z = (i - 2.5) * 3.5, k = i + (s > 0 ? 0 : 3);
        return [prop('box', SOCKS[k % SOCKS.length], s * (w / 2 + 0.08), 0.3, z, 0.24, 1.1, 3.1), prop('ball', GOLD, s * (w / 2 + 0.22), 0.7, z, 0.3, 0.3, 0.3), ...(i === (s > 0 ? 1 : 4) ? [prop('box', SOCKS[k - 1], s * (w / 2 + 0.26), 0.45, z + 0.8, 0.12, 0.95, 0.5), prop('box', CERAMIC, s * (w / 2 + 0.26), 0.7, z + 0.8, 0.14, 0.14, 0.52)] : [])];
      })),
    ],
  },
  post: { instead: true, parts: ({ w, h, d }) => [prop('box', PINE, 0, 0, 0, w, h, d), prop('box', OAK, 0, 0, 0, w + 0.14, 0.5, d + 0.14), prop('box', OAK, 0, h - 0.3, 0, w + 0.14, 0.32, d + 0.14)] },
  shut: { instead: true, parts: ({ w, h, d }) => [prop('box', PINE, 0, 0, 0, w, h, d), ...[-1, 1].map((s) => prop('box', OAK, (s * w) / 2, 0.12, 0, 0.1, h - 0.24, d - 0.2))] },
  socks: {
    instead: true,
    parts: ({ w, h, d }, b) => {
      const n = Math.round(Math.abs(b.min.x + b.min.z * 3)), c = SOCKS[n % SOCKS.length], s = SOCKS[(n + 2) % SOCKS.length];
      return [prop('ball', c, 0, 0, 0, w * 1.12, h * 0.98, d * 1.12), prop('tube', c, 0, 0.12, 0, w * 0.95, h * 0.62, d * 0.95), prop('ring', s, 0, h * 0.28, 0, w * 1.16, 0.3, d * 1.16), prop('ring', s, 0, h * 0.62, 0, w * 1.02, 0.26, d * 1.02), prop('tube', s, 0, h - 0.14, 0, w * 0.55, 0.16, d * 0.55)];
    },
  },
  // Jumpers, folded and put on top of each other
  folded: { instead: true, parts: ({ w, h, d }, b) => times(4, (i) => { const c = SOCKS[(i + Math.round(Math.abs(b.min.x + b.min.z))) % SOCKS.length], y = (i * h) / 4; return [prop('box', c, 0, y, 0, w + (i % 2) * 0.1, h / 4 - 0.04, d - (i % 2) * 0.14), prop('box', CERAMIC, 0, y + h / 8 - 0.05, 0, w + 0.12, 0.08, d + 0.02)]; }) },
  // Snack Machine
  pane: { parts: () => [] }, // glass, see view.ts
  // Price signs along the front and the back
  rack: { parts: ({ w, h, d }) => { const n = Math.max(2, Math.round(w / 2.6)); return times(n, (i) => [-1, 1].flatMap((s) => priceTag(((i + 0.5) / n - 0.5) * w, h - 0.46, s * (d / 2 + 0.05), i, s))); } },
  foot: {
    parts: ({ w, h, d }) => [
      prop('box', BODYWORK, 0, 0, 0, w, h - 0.42, d + 0.3),
      ...[-1, 1].flatMap((s) => [
        prop('box', INK, 0, 0.7, s * (d / 2 + 0.14), w * 0.42, 1.3, 0.2), prop('box', STEEL, 0, 0.75, s * (d / 2 + 0.22), w * 0.4, 0.75, 0.12), prop('box', INK, 0, 1.0, s * (d / 2 + 0.28), w * 0.16, 0.22, 0.08), prop('box', STEEL, 0, 1.95, s * (d / 2 + 0.2), w * 0.44, 0.14, 0.2),
        ...times(6, (i) => priceTag(((i + 0.5) / 6 - 0.5) * w * 0.94, h - 0.46, s * (d / 2 + 0.2), i, s)),
      ]),
    ],
  },
  lintel: {
    instead: true,
    parts: ({ w, h, d }) => [prop('box', BODYWORK, 0, 0, 0, w, h, d), prop('box', '#ffe9a0', 0, 0.2, 0.06, w - 1.4, h - 0.4, d), ...times(Math.round(w / 3.2), (i) => {
      const n = Math.round(w / 3.2), x = ((i + 0.5) / n - 0.5) * (w - 2);
      return [prop('ball', SNACKS[i % SNACKS.length], x, 0.35, 0.1, 1.5, h - 0.7, d + 0.1), prop('box', '#ffe9a0', x, h / 2 - 0.08, 0.14, 0.9, 0.16, d + 0.1)];
    })],
  },
  // The one on the right of whoever looks at the front takes the coins.
  side: {
    instead: true,
    parts: ({ w, h, d }) => [
      prop('box', BODYWORK, 0, 0, 0, w, h, d), ...[-1, 1].flatMap((s) => [
        prop('box', INK, 0, h * 0.42, s * (d / 2 + 0.02), 0.8, 3.4, 0.16), prop('box', '#8affb0', 0, h * 0.42 + 2.6, s * (d / 2 + 0.08), 0.6, 0.5, 0.12), ...times(9, (i) => [prop('box', STEEL, (i % 3 - 1) * 0.2, h * 0.42 + 1.5 + Math.floor(i / 3) * 0.3, s * (d / 2 + 0.08), 0.14, 0.2, 0.14)]),
        prop('box', GOLD, 0, h * 0.42 + 0.5, s * (d / 2 + 0.1), 0.1, 0.6, 0.14),
      ]),
    ],
  },
  can: {
    instead: true,
    parts: ({ w, h }, b) => {
      const c = snack(b);
      return [prop('tube', c, 0, 0.12, 0, w * 1.08, h - 0.24, w * 1.08), prop('tube', STEEL, 0, 0, 0, w * 0.96, 0.14, w * 0.96), prop('tube', STEEL, 0, h - 0.14, 0, w * 0.96, 0.14, w * 0.96), prop('tube', CERAMIC, 0, h * 0.3, 0, w * 1.1, h * 0.3, w * 1.1), prop('ball', GOLD, 0, h * 0.34, 0, w * 1.14, 0.5, 0.6), prop('ball', INK, 0.2, h - 0.02, 0, 0.5, 0.05, 0.3), ...coil(w, w)];
    },
  },
  crisps: {
    instead: true,
    parts: ({ w, h, d }, b) => {
      const c = snack(b), thin = w < d, l = Math.max(w, d), box = (color: string, y: number, long: number, high: number, deep: number): Prop => prop('box', color, 0, y, 0, thin ? deep : long, high, thin ? long : deep), m = Math.min(w, d);
      return [box(c, 0.12, l, h - 0.24, m * 0.7), prop('ball', c, 0, 0.1, 0, thin ? m * 1.2 : l * 1.02, h - 0.2, thin ? l * 1.02 : m * 1.2), box(CERAMIC, 0, l, 0.16, m * 0.5), box(CERAMIC, h - 0.18, l, 0.18, m * 0.5), prop('ball', GOLD, 0, h * 0.3, 0, thin ? m * 1.3 : l * 0.6, h * 0.42, thin ? l * 0.6 : m * 1.3)];
    },
  },
  bar: {
    instead: true,
    parts: ({ w, h, d }, b) => {
      const c = snack(b);
      return [prop('box', '#5a2f22', 0, 0, 0, w, h - 0.5, d), prop('box', c, 0, 0, 0, w + 0.08, h * 0.62, d + 0.06), prop('box', CERAMIC, 0, h * 0.2, 0, w + 0.12, h * 0.22, d + 0.02), ...times(3, (i) => [prop('box', '#6e3c2a', 0, h - 0.62, (i - 1) * d * 0.32, w - 0.06, 0.6, d * 0.28)])];
    },
  },
  // Laundry Day
  basket: {
    instead: true,
    parts: ({ w, h }, b) => {
      const c = CLOTHES[Math.round(Math.abs(b.min.x)) % CLOTHES.length], d = CLOTHES[(Math.round(Math.abs(b.min.x)) + 2) % CLOTHES.length];
      return [
        prop('tube', WICKER, 0, 0, 0, w, h * 0.72, w), ...[0.12, 0.36].map((y) => prop('ring', '#7a5230', 0, y * h, 0, w * 1.08, 0.16, w * 1.08)), prop('ring', '#7a5230', 0, h * 0.62, 0, w * 1.14, 0.26, w * 1.14),
        prop('ball', c, -0.1, h * 0.36, 0.1, w * 0.92, h * 0.64, w * 0.92), prop('ball', d, w * 0.2, h * 0.5, -w * 0.16, w * 0.5, h * 0.48, w * 0.44), prop('ball', CERAMIC, -w * 0.24, h * 0.52, -w * 0.14, w * 0.42, h * 0.44, w * 0.46),
      ];
    },
  },
  // Round windows on all four sides, because nobody knows where one comes from
  washer: {
    instead: true,
    parts: ({ w, h, d }) => [
      prop('box', '#c8ccd0', 0, 0, 0, w, h, d), prop('box', '#8f96a4', 0, h - 0.62, 0, w + 0.1, 0.08, d + 0.1),
      ...[-1, 1].flatMap((s) => [
        prop('tube', '#8f96a4', s * (w / 2 + 0.03), 0.28, 0, 0.16, 1.36, 1.36, 'x'), prop('tube', '#2a3a5a', s * (w / 2 + 0.07), 0.42, 0, 0.16, 1.08, 1.08, 'x'), prop('ball', '#e8559a', s * (w / 2 + 0.04), 0.48, 0.12, 0.26, 0.5, 0.7),
        prop('tube', '#8f96a4', 0, 0.28, s * (d / 2 + 0.03), 1.36, 1.36, 0.16, 'z'), prop('tube', '#2a3a5a', 0, 0.42, s * (d / 2 + 0.07), 1.08, 1.08, 0.16, 'z'), prop('ball', GOLD, 0.12, 0.48, s * (d / 2 + 0.04), 0.7, 0.5, 0.26),
        prop('tube', INK, s * (w / 2 + 0.03), h - 0.46, 0.7, 0.14, 0.34, 0.34, 'x'), prop('tube', INK, 0.7, h - 0.46, s * (d / 2 + 0.03), 0.34, 0.34, 0.14, 'z'), prop('box', '#5fd08a', s * (w / 2 + 0.03), h - 0.42, -0.5, 0.1, 0.24, 0.8), prop('box', '#5fd08a', -0.5, h - 0.42, s * (d / 2 + 0.03), 0.8, 0.24, 0.1),
      ]),
    ],
  },
  powder: {
    instead: true,
    parts: ({ w, h, d }) => {
      const thin = w < d, l = Math.max(w, d), m = Math.min(w, d), at = (c: string, shape: Prop['shape'], a: number, y: number, long: number, high: number, deep: number): Prop => prop(shape, c, thin ? 0 : a, y, thin ? a : 0, thin ? deep : long, high, thin ? long : deep);
      return [at('#6a3ab8', 'box', 0, 0, l, h, m), at('#e8c83a', 'box', 0, h * 0.62, l + 0.06, 0.24, m + 0.06), at('#d8d2c0', 'ball', 0, h * 0.18, l * 0.62, h * 0.44, m + 0.3), at('#e8307a', 'ball', 0, h * 0.27, l * 0.4, h * 0.26, m + 0.4), ...[-0.32, 0, 0.32].map((k) => at('#d8d2c0', 'ball', k * l, h * 0.78, 0.4, 0.34, m + 0.12))];
    },
  },
  // The Carpet Is Lava
  couch: {
    parts: (size) => {
      const { w, h, d } = size, n = Math.round(d / 5);
      return [
        ...dressed(COUCH, LILAC, size), ...times(n - 1, (i) => [prop('box', COUCH, 0, h, ((i + 1) / n - 0.5) * d, w - 0.1, 0.05, 0.16)]), prop('box', COUCH, -w / 2 + 0.5, h, 0, 0.1, 0.05, d - 0.2),
        prop('box', INK, 0.6, h, d * 0.2, 0.5, 0.1, 1.6), ...times(4, (i) => [prop('spot', i ? '#b8d83a' : '#e8509a', 0.6, h + 0.08, d * 0.2 - 0.55 + i * 0.32, 0.18, 0.04, 0.18)]), // what everybody looks for
      ];
    },
  },
  backrest: { parts: (size) => [...dressed(COUCH, LILAC, size), ...times(Math.round(size.d / 2.5), (i) => [1, 2].map((k) => prop('bead', LILAC, size.w / 2, size.h - 0.6 - k * 1.3, ((i + 0.25 + k / 4) / Math.round(size.d / 2.5) - 0.5) * size.d, 0.2, 0.3, 0.3)))] },
  armrest: { parts: (size) => dressed(COUCH, LILAC, size) },
  pouf: {
    parts: (size) => {
      const { w, h, d } = size;
      return [...dressed('#a89a20', '#e8e050', size), ...around(size, '#e8e050', 2.7, 0.3, h - 3.4, 1.1).map(plain), prop('spot', '#a89a20', 0, h, 0, 0.7, 0.06, 0.7), prop('box', '#a89a20', 0, h, 0, w - 0.6, 0.04, 0.1), prop('box', '#a89a20', 0, h, 0, 0.1, 0.04, d - 0.6)];
    },
  },
  pillows: {
    instead: true,
    parts: ({ w, h, d }, { min, max }) => {
      const n = 5, first = Math.round(Math.abs(min.x + max.x));
      return times(n, (i) => [prop(i === n - 1 ? 'soft' : 'box', PILLOWS[(first + n - 1 - i) % 3], 0, (i * h) / n, 0, w - (i === n - 1 ? 0 : 0.16 * ((i * 2 + first) % 3)), h / n + 0.05, d - (i === n - 1 ? 0 : 0.14 * ((i + first) % 3)))]);
    },
  },
  sidetable: { parts: (size, b) => { const { w, h, d } = size, s = inward(b); return [...dressed(OAKEN, HONEY, size), prop('box', HONEY, 0, h - 2.4, (s * d) / 2, w - 0.5, 1.3, 0.14), prop('bead', GOLD, 0, h - 1.9, s * (d / 2 + 0.12), 0.3, 0.3, 0.2)]; } },
  bookcase: {
    parts: (size, b) => {
      const { w, h, d } = size, s = inward(b), rows = Math.floor((h - 3) / 2.1), n = Math.floor((w - 0.5) / 0.5);
      return [...dressed(OAKEN, HONEY, size), ...times(rows, (r) => {
        const y = h - 0.75 - (r + 1) * 2.1;
        return [prop('plain', '#2a1a1c', 0, y, (s * d) / 2, w - 0.4, 1.9, 0.08), prop('plain', HONEY, 0, y - 0.16, (s * d) / 2, w - 0.1, 0.16, 0.5), ...times(n, (i) => ((i * 5 + r * 3 + n) % 9 ? [prop('plain', BOOKS[(i * 3 + r * 2 + n) % BOOKS.length], ((i + 0.5) / n - 0.5) * (w - 0.5), y, (s * d) / 2, 0.42, 1.2 + 0.14 * ((i * 7 + r * 5) % 5), 0.36)] : []))];
      })];
    },
  },
  telly: {
    instead: true,
    parts: ({ w, h, d }, b) => { const s = inward(b); return [prop('box', INK, 0, 0.2, 0, w, h - 0.2, d), prop('box', INK, 0, 0, 0, w * 0.5, 0.2, d), ...['#e8e0c8', '#e8d84a', '#4ac8a0', '#5ab84a', '#d050c0', '#c83a5a'].map((c, i) => prop('plain', c, ((i + 0.5) / 6 - 0.5) * (w - 0.3), 0.35, (s * d) / 2, (w - 0.3) / 6, h - 0.5, 0.08))]; },
  },
  coffee: {
    parts: ({ w, h, d }) => [
      prop('box', HONEY, 0, h - 0.3, 0, w + 0.02, 0.32, d + 0.02), ...[-1, 1].map((s) => prop('box', OAKEN, s * (w / 2 - 0.35), h + 0.01, 0, 0.14, 0.03, d - 0.7)), ...[-1, 1].map((s) => prop('box', OAKEN, 0, h + 0.01, s * (d / 2 - 0.35), w - 0.7, 0.03, 0.14)),
      ...[-1, 1].flatMap((s) => [prop('spot', '#c8c0aa', s * w * 0.3, h + 0.01, s * d * 0.28, 1.3, 0.08, 1.3), prop('spot', '#e0a030', s * w * 0.3, h + 0.06, s * d * 0.28, 0.8, 0.06, 0.8)]), // somebody has not finished eating
    ],
  },
  lavalamp: {
    instead: true,
    parts: ({ w, h }) => [
      prop('tube', STEEL, 0, 0, 0, w, h * 0.24, w), prop('tube', '#6a2ad8', 0, h * 0.22, 0, w * 0.86, h * 0.62, w * 0.86), prop('tube', STEEL, 0, h * 0.82, 0, w * 0.9, h * 0.18, w * 0.9),
      ...times(9, (i) => { const a = i * 2.4, s = 0.28 + 0.1 * (i % 3); return [prop('ball', '#ff5fa8', Math.cos(a) * w * 0.4, h * (0.26 + 0.055 * i), Math.sin(a) * w * 0.4, s, s * 1.25, s)]; }),
    ],
  },
  novels: { instead: true, parts: ({ w, h, d }) => times(4, (i) => [prop('plain', BOOKS[(i * 2 + 1) % BOOKS.length], 0, (i * h) / 4, 0, w - 0.12 * (i % 2), h / 4 - 0.02, d - 0.14 * ((i + 1) % 2)), prop('plain', IVORY, 0.05, (i * h) / 4 + 0.07, 0, w - 0.1 * (i % 2), h / 4 - 0.16, d - 0.1 - 0.14 * ((i + 1) % 2))]) },
  shade: { parts: (size) => [...dressed('#c8b878', '#d8d0a0', size, -0.02), prop('box', '#e8509a', 0, 0.12, 0, size.w + 0.08, 0.2, size.d + 0.08), prop('spot', GOLD, 0, size.h, 0, 0.6, 0.1, 0.6)] },
  easy: { parts: (size) => [...dressed(GREEN, LEAFY, size), prop('box', GREEN, 0, size.h, 0, size.w - 0.7, 0.04, 0.1), ...[-1, 1].map((s) => prop('bead', LEAFY, s * size.w * 0.25, size.h - 1.6, size.d / 2, 0.3, 0.3, 0.2))] },
  diner: { parts: (size) => [...dressed('#5f7a20', '#a8c83a', size), ...around(size, '#a8c83a', 2.8, 0.2, size.h - 3.6, 0.8).map(plain)] },
  // It has put boots on.
  robot: {
    instead: true,
    parts: ({ w, h, d }) => [
      prop('soft', '#b8b0ac', 0, h - 0.8, 0, w, 0.8, d), prop('box', INK, 0, h - 0.95, 0, w - 0.3, 0.3, d - 0.3), prop('box', INK, w / 2 - 0.05, h - 0.62, 0, 0.16, 0.34, d - 1),
      prop('tube', '#5dffa8', -0.4, h - 0.02, 0, 1, 0.07, 1), prop('tube', '#b8b0ac', -0.4, h, 0, 0.7, 0.07, 0.7),
      ...[-1, 1].flatMap((s) => [
        prop('ball', '#d8d8d0', w / 2 - 0.35, h - 0.45, s * 0.55, 0.8, 0.8, 0.8), prop('ball', INK, w / 2 - 0.05, h - 0.28, s * 0.5, 0.34, 0.42, 0.42),
        ...[-1, 1].flatMap((k) => [prop('spot', STEEL, k * 0.8, 1.4, s * 0.95, 0.34, h - 2.2, 0.34), prop('tube', YELLOW, k * 0.8, 0, s * 0.95, 0.9, 2, 0.9), prop('tube', '#d8c890', k * 0.8, 1.9, s * 0.95, 1, 0.22, 1), prop('soft', YELLOW, k * 0.8 + 0.3, 0, s * 0.95, 1.3, 0.7, 0.9)]),
      ]),
    ],
  },
  // Flamingo Crossing. One leg stands in the water and the other one is bent. Both are far enough from the leaves below.
  flamingo: {
    instead: true,
    beyond: (_, { min }) => {
      const long = min.y + 9.5, knee = -long * 0.45, leg = (x: number, y: number, z: number, high: number): Prop => prop('tube', '#e0327e', x, y, z, 0.2, high, 0.2);
      return [leg(-0.35, -long, 0.4, long), leg(0.35, knee, -0.3, -knee), prop('tube', '#e0327e', 0.35, knee, -0.95, 0.2, 0.2, 1.5, 'z'), ...[[-0.35, 0.4], [0.35, -0.3]].map(([x, z]) => prop('bead', '#c02468', x, knee - 0.12, z, 0.42, 0.42, 0.42))];
    },
    parts: ({ w, h, d }) => [
      prop('soft', PINK, 0, 0, 0, w, h, d), prop('box', '#ff9cc8', 0, h - 0.05, -0.35, w - 0.7, 0.08, d - 1.3), ...[-1, 0, 1].map((k) => prop('box', '#f27ab0', k * 0.95, h - 0.04, -1.1, 0.12, 0.09, 2.2)),
      ...[-1, 1].flatMap((s) => [prop('ball', '#d83a88', s * (w / 2 - 0.1), 0.02, -0.4, 0.8, h - 0.1, d * 0.72), prop('bead', '#3a2030', s * (w / 2 - 0.12), 0.2, -d / 2 + 0.75, 0.6, 0.36, 1.5)]), prop('ball', '#ff9cc8', 0, 0.2, -d / 2 + 0.05, 1.7, 0.7, 0.8),
    ],
  },
  neck: {
    instead: true,
    beyond: () => [prop('soft', '#fff0d4', 0, 1.8, 0.95, 0.5, 0.48, 0.7), prop('soft', '#201420', 0, 1.45, 1.42, 0.48, 0.66, 0.48)],
    parts: ({ w, h, d }) => [
      prop('soft', '#ffd2e4', 0, -0.1, 0.02, w, 1.1, d - 0.05), prop('soft', '#ffd2e4', 0, 0.75, -0.08, w - 0.1, 1.1, d - 0.2), prop('soft', PINK, 0, 1.6, 0, w, h - 1.6, d),
      ...[-1, 1].flatMap((s) => [prop('bead', '#ffffff', s * w * 0.46, 1.95, 0.22, 0.34, 0.5, 0.5), prop('bead', '#181018', s * (w * 0.46 + 0.12), 2.08, 0.27, 0.16, 0.22, 0.22)]),
    ],
  },
  lily: { instead: true, parts: ({ w, h, d }, { min }) => [
    ...plate(LILY, w, h - 0.03, d), ...plate('#8ed668', w - 0.7, h, d - 0.7), ...[-1, 1].flatMap((s) => [prop('box', LILY, s * 0.75, h - 0.02, 0, 0.9, 0.04, 0.1), prop('box', LILY, 0, h - 0.02, s * 0.75, 0.1, 0.04, 0.9)]), prop('spot', LILY, 0, h - 0.03, 0, 0.6, 0.05, 0.6),
    ...(Math.abs(min.z) % 2 > 1 ? [prop('bead', '#fff8ec', w / 2 - 0.6, h - 0.06, d / 2 - 0.6, 0.9, 0.36, 0.9), prop('bead', '#ffe23d', w / 2 - 0.6, h + 0.1, d / 2 - 0.6, 0.4, 0.26, 0.4)] : []),
  ] },
  bush: { instead: true, parts: ({ w, h, d }) => [
    prop('soft', '#3f8a3a', 0, 0, 0, w, h, d), ...times(Math.round(d / 0.85), (i) => { const z = ((i + 0.5) / Math.round(d / 0.85) - 0.5) * d, s = i % 2 ? 1 : -1; return [prop('bead', i % 3 ? '#4f9c42' : '#347a34', s * w * 0.42, 0.15 + (i % 3) * 0.3, z, 0.8, 0.8, 1), prop('bead', '#5fae4c', -s * w * 0.4, 0.55 - (i % 2) * 0.35, z, 0.75, 0.75, 0.95), prop('bead', '#ffe85a', s * w * 0.62, 0.5 + (i % 2) * 0.4, z + 0.2, 0.22, 0.22, 0.22)]; }),
  ] },
  // A trunk and a zebra crossing at once
  trunk: { instead: true, parts: ({ w, h, d }) => [prop('box', '#7a5c48', 0, 0, 0, w, h - 0.02, d), ...[0.2, 0.55].map((y) => prop('box', '#644838', 0, y, 0, w - 0.3, 0.1, d + 0.06)), prop('box', '#94765c', 0, h - 0.06, 0, w - 0.02, 0.06, d - 0.3), ...times(Math.floor(w / 2), (i) => [prop('box', '#c4c0b2', (i - (Math.floor(w / 2) - 1) / 2) * 2, h - 0.04, 0, 1, 0.06, d - 0.6)])] },
  stump: { instead: true, parts: ({ w, h, d }) => [prop('tube', '#7a5c48', 0, 0, 0, w, h - 0.02, d), prop('tube', '#c8b08a', 0, h - 0.06, 0, w - 0.2, 0.07, d - 0.2), prop('ring', '#94765c', 0, h - 0.02, 0, w * 0.6, 0.05, d * 0.6), prop('tube', '#644838', 0, 0, 0, w + 0.24, 0.24, d + 0.24)] },
  nest: { instead: true, parts: ({ w, h, d }) => [
    prop('soft', '#a89e64', 0, 0, 0, w, h - 0.02, d), ...times(5, (i) => [prop('ring', i % 2 ? '#8e7c4a' : '#c8b478', 0, (i / 5) * h, 0, w + 0.5 - i * 0.03, 0.2, d + 0.5 - i * 0.03)]), prop('tube', '#6e6040', 0, h - 0.06, 0, w - 0.3, 0.08, d - 0.3), prop('ball', '#fff4f4', 0, h - 0.95, 0, 1.3, 1.33, 1.15), ...[[-0.32, 0.15], [0.34, -0.1], [0.05, 0.36], [0, -0.38]].map(([x, z]) => prop('bead', '#ff8abc', x, h + 0.08, z, 0.24, 0.2, 0.24)),
  ] },
  palm: { instead: true, parts: ({ w, h, d }) => times(7, (i) => [prop('taper', i % 2 ? '#8a705a' : '#735a48', 0, (i / 7) * h, 0, w + 0.1, h / 7 + 0.02, d + 0.1)]) },
  fronds: { instead: true, parts: ({ w, h, d }) => [
    ...plate('#46a852', w - 0.2, h - 0.03, d - 0.2), ...[-1, 1].flatMap((s) => [prop('ball', '#46a852', s * w * 0.3, -0.2, 0, w * 0.6, h, 1.5), prop('ball', '#46a852', 0, -0.2, s * d * 0.3, 1.5, h, d * 0.6)]),
    prop('box', '#7cc455', 0, h - 0.05, 0, w - 0.5, 0.06, 0.7), prop('box', '#7cc455', 0, h - 0.05, 0, 0.7, 0.07, d - 0.5), ...[-1, 1].flatMap((s) => [-1, 1].map((k) => prop('box', '#5aa84c', s * w * 0.27, h - 0.05, k * d * 0.27, w * 0.32, 0.05, d * 0.32))),
    ...[[-0.6, 0.3], [0.5, 0.5], [0.2, -0.65]].map(([x, z]) => prop('bead', '#5a4034', x, -0.38, z, 0.6, 0.6, 0.6)),
  ] },
  // The Wave
  pitch: {
    parts: ({ w, h, d }) => {
      const n = 2 * Math.round(w / 7) + 1, line = (x: number, z: number, wide: number, deep: number): Prop => prop('plain', '#f0f8dc', x, h - 0.02, z, wide, 0.06, deep);
      return [
        prop('box', '#2f9c4c', 0, h - 0.3, 0, w + 0.02, 0.32, d + 0.02), ...times(n, (i) => (i % 2 ? [prop('plain', '#48b45c', ((i + 0.5) / n - 0.5) * w, h - 0.02, 0, w / n, 0.05, d)] : [])),
        line(0, 0, 0.2, d - 0.6), prop('ring', '#f0f8dc', 0, h - 0.02, 0, 7.4, 0.06, 7.4), ...[-1, 1].flatMap((s) => [line(s * (w / 2 - 5), 0, 0.2, 10), ...[-5, 5].map((z) => line(s * (w / 2 - 2.6), z, 5, 0.2)), line(0, s * (d / 2 - 0.4), w - 1, 0.2)]),
      ];
    },
  },
  fan: { instead: true, parts: ({ w, h, d }, b) => torso(b, w, h, d), ahead: { parts: ({ h }, b) => arms(b, h), far: 2.2 } },
  face: { instead: true, parts: ({ w, h, d }, b) => [prop('plain', fanAt(b).shirt, 0, 0, 0, w - 0.2, h - 1.8, d - 0.2), ...face(b, h - 1.8, w, d)] },
  grump: { instead: true, parts: ({ w, h, d }, b) => torso(b, w, h, d, true) },
  frown: { instead: true, parts: ({ w, d }, b) => face(b, 0, w, d, true) },
  fanatic: { instead: true, parts: ({ w, h, d }, b) => [...torso(b, w + 0.3, h - 1.8, d), ...face(b, h - 1.8, w, d)], ahead: { parts: ({ h }, b) => arms(b, h - 1.8), far: 2.2 } },
  grouch: { instead: true, parts: ({ w, h, d }, b) => [...torso(b, w + 0.3, h - 1.8, d, true), ...face(b, h - 1.8, w, d, true)] },
  banner: { instead: true, parts: ({ w, h, d }, b) => { const n = Math.round(w / 3), [shirt, scarf] = CLUBS[b.min.z < 0 ? 0 : 1]; return [prop('box', '#8a7a86', 0, 0, 0, w, h - 0.3, d - 0.1), prop('box', scarf, 0, h - 0.3, 0, w, 0.3, d), ...times(n, (i) => [prop('plain', i % 2 ? scarf : shirt, ((i + 0.5) / n - 0.5) * w, h - 1.5, 0, w / n - 0.3, 1.1, d + 0.04)])]; } },
  // The goal is on the side of the pitch. On the other side arrows lead to the stand whose wave goes to the other goal.
  goal: {
    instead: true,
    parts: ({ w, h, d }) => [
      prop('box', '#6a3a8a', 0, 0, 0, w - 0.1, h, d), prop('plain', '#3a2452', -w / 2 + 0.02, 2.2, 0, 0.1, 2.8, d - 0.8), ...[-1, 1].map((s) => prop('plain', '#fffdf0', w / 2, 0, s * 4, 0.3, 4.2, 0.3)), prop('plain', '#fffdf0', w / 2, 3.95, 0, 0.32, 0.3, 8.2),
      ...times(9, (i) => [prop('plain', '#b8acc0', w / 2, 0, i * 0.88 - 3.52, 0.06, 4, 0.05)]), ...times(4, (i) => [prop('plain', '#b8acc0', w / 2, 0.6 + i * 0.9, 0, 0.06, 0.05, 8)]),
      ...times(3, (i) => [-1, 1].flatMap((s) => times(4, (k) => [prop('plain', GOLD, -w / 2, 3.5 + s * (k * 0.24 + 0.1), 2.6 - i * 2.6 - 0.9 + k * 0.4, 0.1, 0.26, 0.44)]))),
    ],
  },
  kickers: { instead: true, parts: ({ w, h, d }) => { const n = Math.round(d / 2.9); return [prop('box', '#2a2040', 0, 0, 0, w - 0.5, h - 0.1, d), ...times(n, (i) => kicker(((i + 0.5) / n - 0.5) * d, w, h, d / n, i))]; } },
  football: { instead: true, parts: ({ w, h, d }) => [prop('soft', '#f6f2e6', 0, 0, 0, w, h, d), prop('plain', '#2c2440', 0, h * 0.33, 0, w + 0.04, h * 0.34, w * 0.34), prop('plain', '#2c2440', 0, h * 0.33, 0, w * 0.34, h * 0.34, d + 0.04), prop('plain', '#2c2440', 0, h - 0.02, 0, w * 0.34, 0.05, w * 0.34)] },
  // Flat on his back, with a hand on his knee and an eye on the referee
  faker: {
    instead: true,
    parts: ({ w, h, d }) => {
      const e = d / 2, tone = TONES[0];
      return [
        prop('box', tone, 0, 0, 0.6 - e, w - 0.2, h - 0.2, 1.2), prop('box', HATS[0], 0, 0, 0.1 - e, w, h - 0.1, 0.4), prop('soft', '#f4f0f4', 0, 0, 1.75 - e, w, 1, 1.3), prop('box', '#c02058', 0, 0, 2.65 - e, w, 0.9, 0.7), ...[-1, 1].map((s) => prop('box', tone, s * 0.4, 0, e - 0.4, 0.6, s > 0 ? h : 0.6, 0.8)),
        prop('box', tone, 0.4, h - 0.25, e - 0.5, 0.75, 0.3, 0.5), prop('box', '#f4f0f4', 0.42, 0.85, 2.2 - e, 0.36, 0.36, 1.6),
        ...[-1, 1].flatMap((s) => [prop('plain', '#ffffff', s * 0.32, h - 0.24, 0.5 - e, 0.42, 0.1, 0.4), prop('plain', BLACK, s * 0.32 + 0.08, h - 0.18, 0.52 - e, 0.18, 0.08, 0.2), prop('bead', '#7ad8d8', s * 0.52, h - 0.28, 0.86 - e, 0.2, 0.16, 0.34)]), prop('plain', '#7a1430', 0, h - 0.24, 0.95 - e, 0.7, 0.08, 0.36),
      ];
    },
  },
  // Stuck Again
  home: { parts: ({ w, h, d }, b) => [prop('box', plaster(b), 0, 0, 0, w, h - 0.5, d)] },
  mantel: {
    parts: ({ w, h, d }, b) => [
      prop('box', plaster(b), 0, 0, 0, w, h - 0.5, d), prop('box', CREAM, -0.2, -0.04, 0, w + 0.3, 0.3, d + 0.7), prop('box', CREAM, -0.24, 1, 0, w + 0.3, 0.2, d + 0.7),
      ...[SUIT, '#3fae5a', '#8a4ad8', '#e8559a'].flatMap((c, i) => { const z = (i - 1.5) * 0.85; return [prop('tube', c, -w / 2 - 0.12, 0.42, z, 0.22, 0.52, 0.3), prop('box', c, -w / 2 - 0.12, 0.3, z + 0.12, 0.22, 0.24, 0.5), prop('tube', SNOW, -w / 2 - 0.12, 0.84, z, 0.28, 0.16, 0.36)]; }),
    ],
  },
  rim: { instead: true, parts: ({ w, h, d }) => [prop('box', BRICK, 0, 0, 0, w, h - 0.12, d), ...[0.22, 0.62, 1.02].filter((y) => y < h - 0.2).map((y) => prop('box', '#c88a90', 0, y, 0, w + 0.02, 0.05, d + 0.02)), prop('box', SNOW, 0, h - 0.14, 0, w + 0.06, 0.14, d + 0.06)] },
  // Head first, and no further. The white and the black ring are the hem and the belt of a coat.
  stuck: {
    instead: true,
    parts: ({ w, h }) => [
      prop('tube', '#ffffff', 0, -0.06, 0, 1.8, 0.26, 1.7), prop('tube', SUIT, 0, 0, 0, 1.45, 0.5, 1.35), prop('tube', INK, 0, 0.2, 0, 1.52, 0.16, 1.42), prop('box', SUIT, 0, 0, 0, w - 0.4, 0.1, 0.6),
      ...[-1, 1].flatMap((s) => {
        const y = s > 0 ? 0.3 : 0, leg = times(9, (i) => [prop('bead', SUIT, s * (0.42 + i * 0.043), 0.8 + i * (0.09 + y * 0.12), 0, 0.68 - i * 0.012, 0.62, 0.68 - i * 0.012)]), top = 1.62 + y;
        return [prop('ball', SUIT, s * 0.36, 0.3, 0.02, 0.98, 1, 1.35), ...leg, prop('tube', '#ffffff', s * 0.78, top, 0, 0.72, 0.22, 0.72), prop('tube', INK, s * 0.8, top + 0.2, 0, 0.5, 0.42, 0.5), prop('soft', INK, s * 0.84, top + 0.5, s * 0.22, 0.52, 0.3, 1.1), prop('box', '#6a5a60', s * 0.84, top + 0.78, s * 0.22, 0.54, 0.08, 1.12)];
      }),
      prop('box', GOLD, 0.42, 0.62, 0.64, 0.38, 0.36, 0.1), prop('box', GOLD, -0.42, 0.62, -0.64, 0.38, 0.36, 0.1),
    ],
  },
  present: { parts: ({ w, h, d }, b) => [prop('box', b.min.x + b.max.x < 0 ? '#c83a8a' : '#6a3fc0', 0, 0, 0, w, h - 0.48, d), prop('box', GOLD, 0, 0, 0, w + 0.05, h + 0.02, 0.4), prop('box', GOLD, 0, 0, 0, 0.4, h + 0.02, d + 0.05), ...[-1, 1].map((s) => prop('ball', GOLD, s * 0.3, h, 0, 0.6, 0.12, 0.4))] },
  street: { parts: ({ w, h, d }) => [prop('box', '#625c86', 0, h - 0.03, 0, w - 1.6, 0.05, d - 1.6)] },
  shed: { parts: ({ w, h, d }) => [prop('box', '#5e3a30', 0, 0, 0, w - 0.06, h - 0.5, d), ...times(Math.round(d / 0.5), (i) => [prop('plain', LOG, 0, 0, ((i + 0.5) / Math.round(d / 0.5) - 0.5) * d, w, h - 0.5, 0.4)])] },
  balcony: { parts: ({ w, h, d }) => [prop('box', LOG, 0, 0, 0, w, h - 0.34, d), ...[-1, 1].map((s) => prop('box', LOG, w / 2 - 0.3, -0.38, s * (d / 2 - 0.4), 0.5, 0.4, 0.2))] },
  boat: { parts: ({ w, h, d }) => [prop('box', LOG, 0, 0, 0, w, h - 0.5, d), prop('box', GOLD, 0, 0.2, 0, w + 0.04, 0.14, d + 0.04)] },
  snowman: {
    instead: true,
    parts: ({ w, h, d }) => [
      prop('ball', SNOW, 0, -0.1, 0, w, 1.2, d), prop('ball', SNOW, 0, 0.75, 0, w * 0.74, 0.95, d * 0.74), prop('ball', SNOW, 0, 1.4, 0, w * 0.5, 0.66, d * 0.5), prop('tube', '#8a4ad8', 0, 1.36, 0, w * 0.5, 0.16, d * 0.5),
      prop('tube', INK, 0, 1.92, 0, 0.9, 0.08, 0.9), prop('tube', INK, 0, 1.92, 0, 0.58, h - 1.92, 0.58), prop('tube', '#c83a1a', 0.42, 1.66, 0, 0.5, 0.13, 0.13, 'x'),
      ...[-1, 1].map((s) => prop('bead', INK, 0.36, 1.8, s * 0.15, 0.12, 0.12, 0.12)), ...[0.95, 1.2].map((y) => prop('bead', INK, 0.6, y, 0, 0.13, 0.13, 0.13)), ...[-1, 1].map((s) => prop('box', LOG, 0, 1.2, s * 0.72, 0.09, 0.09, 0.5)),
    ],
  },
  fir: {
    instead: true,
    parts: ({ w, h, d }) => [
      prop('tube', LOG, 0, 0, 0, 0.5, 0.5, 0.5), ...[0, 1, 2].flatMap((i) => { const y = 0.28 + i * 0.6, k = 1 - i * 0.24; return [prop('cone', '#2a7a48', 0, y, 0, w * k, 1.05, d * k), prop('cone', SNOW, 0, y + 0.52, 0, w * k * 0.54, 0.55, d * k * 0.54)]; }),
      ...times(9, (i) => { const a = i * 2.4, r = 0.8 - i * 0.065, y = 0.42 + i * 0.17; return [prop('bead', [GOLD, '#ff4f9a', '#ffffff'][i % 3], Math.cos(a) * r * w * 0.5, y, Math.sin(a) * r * d * 0.5, 0.17, 0.17, 0.17)]; }),
      prop('bead', GOLD, 0, h - 0.32, 0, 0.34, 0.34, 0.34),
    ],
  },
  sack: {
    instead: true,
    parts: ({ w, h, d }) => [
      prop('soft', '#8a6048', 0, 0, 0, w, h - 0.4, d), prop('ball', '#8a6048', 0, h - 0.75, 0, w * 0.85, 0.5, d * 0.85), prop('box', '#e8559a', 0.35, h - 0.5, 0.3, 0.6, 0.45, 0.6), prop('box', SNOW, 0.35, h - 0.5, 0.3, 0.64, 0.47, 0.14),
      prop('box', '#3fae5a', -0.4, h - 0.55, -0.1, 0.55, 0.55, 0.6), prop('box', GOLD, -0.4, h - 0.55, -0.1, 0.58, 0.57, 0.14), prop('ball', '#8a4ad8', 0.25, h - 0.5, -0.45, 0.5, 0.45, 0.5), prop('ball', SNOW, w / 2 - 0.12, 0.35, 0, 0.3, 0.5, 0.7),
    ],
  },
  // Who Ate the Middle?: every layer has its own colour, so that one sees how deep one is
  cakeplate: { parts: ({ w, h, d }) => [prop('plain', '#8f6cc8', 0, h - 0.3, 0, w + 0.02, 0.32, d + 0.02), prop('plain', ICING, 0, 0.05, 0, w + 0.5, 0.45, d + 0.5)] },
  layers: { parts: ({ w, h, d }) => [prop('plain', h > 7 ? ICING : SPONGE[Math.round(h / 1.9) - 1], 0, h - 0.32, 0, w + 0.02, 0.34, d + 0.02), ...sponge({ w, h, d })] },
  lastpiece: {
    parts: ({ w, h, d }) => [
      ...sponge({ w, h, d }), prop('plain', ICING, 0, h - 0.32, 0, w + 0.02, 0.34, d + 0.02),
      ...[-1, 1].flatMap((s) => times(4, (i) => { const at = ((i + 0.5) / 4 - 0.5) * w, long = 0.5 + ((i * 7) % 4) * 0.2; return [prop('bead', ICING, at, h - 0.2 - long, (s * d) / 2, 1, long + 0.2, 0.24), prop('bead', ICING, (s * w) / 2, h - 0.2 - long, at, 0.24, long + 0.2, 1)]; })),
    ],
  },
  candle: {
    instead: true,
    parts: ({ w, h }, { min, max }) => {
      const c = ['#e8489a', '#d8d23e', '#a070e8', '#4fc07a'][Math.round(Math.abs(min.x + max.x) / 2 + Math.abs(min.z + max.z)) % 4], r = w * 1.1;
      return [
        prop('tube', c, 0, 0, 0, r, h - 0.02, r), ...times(Math.floor(h / 1.5), (i) => [prop('tube', '#dcd2c0', 0, h - 1.4 - i * 1.5, 0, r + 0.06, 0.55, r + 0.06)]),
        prop('tube', '#dcd2c0', 0, h - 0.34, 0, r + 0.1, 0.36, r + 0.1), prop('tube', c, 0, h, 0, r - 0.5, 0.04, r - 0.5), prop('tube', INK, 0, h, 0, 0.14, 0.38, 0.14),
        ...times(5, (i) => [prop('bead', '#dcd2c0', Math.cos(i * 1.2566) * r * 0.48, h - 0.75 - (i % 3) * 0.25, Math.sin(i * 1.2566) * r * 0.48, 0.42, 0.9, 0.42)]),
      ];
    },
  },
  wafer: { parts: ({ w, h, d }) => [...times(Math.round(d / 0.8) - 1, (i) => [prop('plain', '#a8743c', 0, 0.12, ((i + 1) / Math.round(d / 0.8) - 0.5) * d, w + 0.05, h - 0.24, 0.1)]), ...[1, 2].map((i) => prop('plain', '#a8743c', 0, (i * h) / 3, 0, w + 0.05, 0.1, d - 0.2))] },
  chocolate: { parts: ({ w, h, d }) => { const n = Math.max(1, Math.round(w / 0.9)), m = Math.max(1, Math.round(d / 0.9)); return times(n * m, (i) => [prop('plain', '#74442a', (((i % n) + 0.5) / n - 0.5) * w, h - 0.06, ((Math.floor(i / n) + 0.5) / m - 0.5) * d, w / n - 0.16, 0.16, d / m - 0.16)]); } },
  // Domino Effect
  domino: { instead: true, parts: domino(BONE, '#ddd2b2', (n) => PIPS[n]) },
  falling: { instead: true, parts: domino(FALLS, '#ff6a80', () => '#fff4e0') },
  lowerpart: { instead: true, parts: ({ w, h, d }) => [prop('box', FALLS, 0, 0, 0, w - 0.04, h, d - 0.04)] },
  fallen: { instead: true, parts: ({ w, h, d }) => [prop('box', '#a8946a', 0, 0, 0, w, h, d), prop('box', INK, 0, h - 0.04, 0, 0.1, 0.06, d * 0.84), ...[-1, 1].flatMap((s) => DOTS[s + 2].map(([a, b]) => prop('spot', INK, s * w * 0.25 + a * w * 0.12, h - 0.04, b * d * 0.26, 0.4, 0.06, 0.4)))] },
  net: { parts: painted('#2c4a3c') },
  // A white glove, as in old cartoons, with a finger that points along x
  fist: {
    instead: true,
    parts: ({ w, h, d }) => [
      prop('soft', GLOVE, 0.1, 0.1, 0, w - 0.2, h - 0.1, d), prop('tube', '#7a3cc0', -w / 2 + 0.2, 0.1, 0, 0.6, h - 0.1, h - 0.1, 'x'),
      ...[-0.36, 0, 0.36].map((k) => prop('soft', GLOVE, w / 2 - 0.35, 0.1, k * d * 0.86, 0.9, 0.8, d * 0.3)), ...[-0.24, 0, 0.24].map((k) => prop('box', INK, 0.1, h - 0.06, k * d, 1.1, 0.08, 0.1)),
    ],
  },
  finger: { instead: true, parts: ({ w, h, d }) => [prop('tube', GLOVE, -0.25, 0, 0, w - 0.5, h, d, 'x'), prop('ball', GLOVE, w / 2 - 0.6, 0, 0, 1.2, h, d), ...[-0.5, 0.5].map((x) => prop('box', INK, x, h - 0.03, 0, 0.06, 0.05, 0.5))] },
  die: { instead: true, parts: ({ w, h }) => [
    prop('soft', '#7a3cc0', 0, 0, 0, w, h, w),
    ...DOTS[4].map(([a, b]) => prop('tube', IVORY, a * w * 0.25, h - 0.04, b * w * 0.25, w * 0.18, 0.06, w * 0.18)),
    ...[-1, 1].flatMap((s) => [...DOTS[s + 3].map(([a, b]) => prop('spot', IVORY, s * (w / 2 - 0.01), h * (0.41 + b * 0.25), a * w * 0.25, 0.06, h * 0.18, w * 0.18, 'x')), ...DOTS[s + 1].map(([a, b]) => prop('spot', IVORY, a * w * 0.25, h * (0.41 + b * 0.25), s * (w / 2 - 0.01), w * 0.18, h * 0.18, 0.06, 'z'))]),
  ] },
  toybox: { parts: ({ w, h, d }) => [prop('box', GOLD, 0, h - 0.7, 0, w + 0.08, 0.1, d + 0.08), prop('box', BONE, 0, 0.7, 0, w + 0.08, 1.4, d * 0.6), ...DOTS[5].map(([a, b]) => prop('spot', INK, 0, 1.25 + a * 0.4, b * 0.7, w + 0.14, 0.3, 0.3, 'x'))] },
  // The box they came in, with a double six on both sides
  doubleSix: {
    instead: true,
    parts: ({ w, h, d }) => [
      prop('box', '#5a2a98', 0, 0, 0, w, h - 0.2, d), prop('box', '#ddd2b2', 0, h - 0.3, 0, w + 0.06, 0.3, d + 0.06), prop('box', GOLD, 0, h - 0.9, 0, w + 0.1, 0.14, d + 0.1),
      prop('box', BONE, 0, h - 6.2, 0, w + 0.1, 4.8, 2.4), prop('box', INK, 0, h - 3.86, 0, w + 0.16, 0.12, 2),
      ...[-1, 1].flatMap((s) => [2.6, 5].flatMap((low) => DOTS[5].map(([a, b]) => prop('spot', INK, s * (w / 2 + 0.05), h - low - 0.24 + b * 0.65, a * 0.65, 0.1, 0.48, 0.48, 'x')))),
    ],
  },
  // Flying Trapeze
  safetynet: { instead: true, parts: ({ w, h, d }) => {
    const nx = Math.round(w / 1.3), nz = Math.round(d / 1.3);
    return [
      prop('box', '#3f3a72', 0, 0, 0, w - 0.2, h - 0.08, d - 0.2), ...times(nx - 1, (i) => [prop('plain', ROPE, ((i + 1) / nx - 0.5) * w, h - 0.12, 0, 0.12, 0.11, d - 0.4)]), ...times(nz - 1, (i) => [prop('plain', ROPE, 0, h - 0.12, ((i + 1) / nz - 0.5) * d, w - 0.4, 0.12, 0.12)]),
      ...[-1, 1].flatMap((s) => [prop('box', VELVET, 0, 0, s * (d / 2 - 0.3), w, h, 0.6), prop('box', BRASS, 0, h - 0.04, s * (d / 2 - 0.3), w, 0.06, 0.12), ...times(Math.floor(w / 3), (i) => [prop('plain', SATIN, (i - (Math.floor(w / 3) - 1) / 2) * 3, h - 0.05, s * (d / 2 - 0.3), 1.5, 0.06, 0.62)])]),
    ];
  } },
  stand: { parts: (size) => [...around(size, SATIN, 0.1, 1, size.h - 0.7, 2), prop('box', BRASS, 0, size.h - 0.42, 0, size.w + 0.08, 0.2, size.d + 0.08)] },
  drum: { instead: true, parts: drummed(MIDNIGHT, PALE, 1) },
  stool: { instead: true, parts: (size, b) => [...drummed('#2f8a5a', PALE, 0.8)(size, b), ...star(0, size.h - 0.03, 0, 1.9)] },
  perch: { instead: true, parts: ({ w, h, d }) => [prop('box', MIDNIGHT, 0, 0, 0, w, h - 0.05, d), prop('box', BRASS, 0, 0.14, 0, w + 0.12, 0.26, d + 0.12), prop('box', PALE, 0, h - 0.06, 0, w - 0.24, 0.06, d - 0.24), ...star(0, h - 0.03, 0, 1.7)] },
  pole: { instead: true, parts: ({ w, h, d }) => times(Math.round(h / 0.8), (i) => { const n = Math.round(h / 0.8); return [prop('tube', i % 2 ? SATIN : VELVET, 0, (i / n) * h, 0, w, h / n + 0.01, d)]; }) },
  wire: { instead: true, parts: ({ w, h, d }) => [prop('box', ROPE, 0, 0, 0, w, h - 0.03, d), ...times(Math.floor(w / 1.2), (i) => [prop('plain', BRASS, (i - (Math.floor(w / 1.2) - 1) / 2) * 1.2, 0.02, 0, 0.16, h - 0.02, d + 0.04)])] },
  // Two ropes at the sides, so that none is between the player and the camera on the way across.
  trapeze: {
    instead: true,
    beyond: ({ h, d }) => [-1, 1].map((z) => prop('spot', ROPE, 0, h, z * (d / 2 - 0.12), 0.09, 12, 0.09)),
    parts: ({ w, h, d }) => [
      prop('box', BRASS, 0, 0, 0, w, h - 0.02, d), prop('box', '#e8d890', 0, h - 0.05, 0, w - 0.5, 0.06, d - 0.5), ...[-1, 1].flatMap((s) => [prop('box', VELVET, s * (w / 2 - 0.35), 0.02, 0, 0.4, h, d + 0.02), prop('bead', SATIN, 0, h - 0.1, s * (d / 2 - 0.12), 0.3, 0.3, 0.3)]),
    ],
  },
  popcorn: { instead: true, parts: (size) => {
    const { w, h, d } = size;
    return [
      prop('box', VELVET, 0, 0, 0, w, h - 0.35, d), ...around(size, SATIN, 0.02, 0.24, h - 0.4, 0.48).map((p): Prop => ({ ...p, shape: 'plain' })), prop('box', '#e8dca8', 0, h - 0.5, 0, w - 0.1, 0.3, d - 0.1),
      ...times(16, (i) => { const x = ((i % 4) - 1.5) * 0.48 + (i % 3) * 0.06 - 0.06, z = (Math.floor(i / 4) - 1.5) * 0.48 + (i % 2) * 0.08 - 0.04; return [prop('bead', i % 3 ? '#fbf2d0' : '#f0dc90', x, h - 0.42 + (1 - Math.hypot(x, z) / 1.6) * 0.4, z, 0.62, 0.42, 0.62)]; }),
    ];
  } },
  // It looks towards the other side, with its trunk up and a hat that is too small.
  elephant: { instead: true, parts: ({ w, h, d }) => {
    const grey = '#a99cc4', dark = '#8a7cab', pale = '#c6bbd8', x = w / 2;
    return [
      ...[-x + 0.5, 0.4].flatMap((k) => [-1, 1].flatMap((s) => [prop('tube', dark, k, 0, s * (d / 2 - 0.4), 0.8, 1.1, 0.8), ...[-0.2, 0, 0.2].map((t) => prop('plain', SATIN, k + 0.36, 0, s * (d / 2 - 0.4) + t, 0.16, 0.2, 0.18))])),
      prop('soft', grey, -0.5, 0.55, 0, w - 1, h - 0.75, d), prop('soft', VELVET, -0.55, 0.9, 0, 1.3, h - 1.03, d + 0.1), prop('box', BRASS, -0.55, 0.86, 0, 1.36, 0.14, d + 0.14),
      prop('ball', grey, x - 0.75, 0.95, 0, 1.7, 1.65, 1.6), ...[-1, 1].flatMap((s) => [
        prop('ball', dark, x - 1.05, 0.95, s * 0.98, 0.34, 1.6, 1), prop('ball', '#e8a8bc', x - 0.96, 1.1, s * 1.02, 0.3, 1.24, 0.74), prop('ball', '#ffffff', x - 0.16, 1.95, s * 0.36, 0.3, 0.4, 0.34), prop('bead', '#181424', x - 0.03, 2, s * 0.36, 0.16, 0.24, 0.2),
        prop('ball', SATIN, x - 0.02, 1.02, s * 0.44, 0.66, 0.24, 0.22),
      ]),
      ...[[0, 1.2, 0.5], [0.12, 0.85, 0.46], [0.16, 0.5, 0.42], [0.18, 0.18, 0.4]].map(([k, y, s]) => prop('ball', pale, x - 0.05 + k * 0.6, y, 0, s, 0.56, s)),
      prop('cone', '#3fae6a', x - 0.8, h - 0.28, 0, 0.75, 0.62, 0.75), prop('bead', BRASS, x - 0.8, h + 0.18, 0, 0.2, 0.2, 0.2), prop('tube', dark, -x + 0.03, 1, 0, 0.14, 1.1, 0.14), prop('bead', '#4a3a5a', -x + 0.03, 0.8, 0, 0.26, 0.4, 0.26),
    ];
  } },
  ball: { instead: true, parts: ({ w, h, d }) => [prop('ball', '#2f8a5a', 0, 0, 0, w * 1.04, h, d * 1.04), prop('ball', SATIN, 0, -0.02, 0, w * 1.06, h + 0.04, d * 0.36), prop('ball', SATIN, 0, -0.02, 0, w * 0.36, h + 0.04, d * 1.06), ...star(0, h - 0.04, 0, 0.7), prop('tube', MIDNIGHT, 0, 0, 0, w * 0.86, 0.3, d * 0.86)] },
  // Walk the Plank. Towards more x is the sea between the ships.
  galleon: {
    parts: ({ w, h, d }) => [
      ...boards({ w, h, d }), prop('box', PLUM, 0, h - 2.5, 0, w + 0.08, 1.2, d + 0.08),
      ...times(Math.floor(d / 4), (i) => {
        const z = (i + 0.5 - Math.floor(d / 4) / 2) * 4, eyes = i % 3 === 1;
        return [
          prop('plain', YOLK, 0, h - 4.2, z, w + 0.14, 1.3, 1.5), prop('plain', INK, 0, h - 4.05, z, w + 0.2, 1, 1.2),
          ...[-1, 1].flatMap((s) => (eyes ? [-0.26, 0.26].flatMap((k) => [prop('spot', '#ffffff', s * (w / 2 + 0.08), h - 3.78, z + k, 0.2, 0.4, 0.4, 'x'), prop('spot', INK, s * (w / 2 + 0.17), h - 3.68, z + k * 0.8, 0.1, 0.18, 0.18, 'x')])
            : [prop('spot', STEEL, s * (w / 2 + 0.05), h - 3.85, z, 0.6, 0.6, 0.6, 'x'), prop('spot', INK, s * (w / 2 + 0.06), h - 3.75, z, 0.62, 0.4, 0.4, 'x')])),
        ];
      }),
      prop('plain', '#f0b8a0', 0, h - 5.7, 2, w + 0.12, 0.5, 2), prop('plain', '#f0b8a0', 0, h - 6.45, 2, w + 0.16, 2, 0.5), // a plaster over a hole
    ],
  },
  prow: { parts: (s) => boards(s) },
  // The ship has a face
  nose: {
    parts: ({ w, h, d }) => [
      ...boards({ w, h, d }), prop('box', '#4a0a20', 0, h - 5.4, -d / 2, w - 1.2, 1.7, 0.2), ...times(5, (i) => [prop('box', i === 3 ? YOLK : CERAMIC, (i - 2) * 0.86, i % 2 ? h - 5.35 : h - 4.5, -d / 2 - 0.05, 0.72, 0.75, 0.26)]),
      ...[-1, 1].flatMap((s) => [prop('ball', s < 0 ? INK : '#ffffff', s * 1.1, h - 3.3, -d / 2, 1.5, 1.6, 0.6)]), prop('ball', INK, 1, h - 3, -d / 2 - 0.22, 0.6, 0.7, 0.3), prop('box', INK, 0, h - 2, -d / 2, w + 0.1, 0.2, 0.16),
    ],
  },
  quarter: {
    parts: ({ w, h, d }) => [
      ...boards({ w, h, d }), prop('box', PLUM, 0, 0.1, 0, w + 0.06, h - 1.12, d + 0.06), ...lit(w, 0.45, 0),
      ...times(4, (i) => [prop('plain', TIMBER, (i - 1.5) * 2.6, 0.3, 0, 1.4, 1.1, d + 0.12), prop('plain', '#ffe9a0', (i - 1.5) * 2.6, 0.4, 0, 1.2, 0.9, d + 0.18), prop('plain', TIMBER, (i - 1.5) * 2.6, 0.4, 0, 0.08, 0.9, d + 0.22)]),
    ],
  },
  bulwark: { instead: true, parts: ({ w, h, d }) => [prop('plain', '#93304e', 0, 0, 0, w - 0.1, h - 0.1, d - 0.1), prop('box', '#c89a72', 0, h - 0.2, 0, w + 0.1, 0.2, d), ...times(Math.max(2, Math.round(d / 1.3)), (i) => [prop('plain', '#5a2038', 0, 0, (i / (Math.max(2, Math.round(d / 1.3)) - 1) - 0.5) * (d - 0.24), w, h - 0.15, 0.24)])] },
  cabin: {
    parts: ({ w, h, d }) => [
      prop('box', '#a8788c', 0, 0, 0, w + 0.04, h - 0.5, d + 0.04), prop('box', '#c4647e', 0, h - 0.3, 0, w + 0.02, 0.32, d + 0.02),
      ...[-0.3, 0.3].flatMap((k) => lit(w, 0.85, k * d, 1.3)), prop('plain', TIMBER, 0, 0, 0, w + 0.1, 1.9, 1.2), ...[-1, 1].flatMap((s) => [prop('bead', YOLK, s * (w / 2 + 0.08), 0.9, 0.38, 0.18, 0.18, 0.18), prop('plain', '#ffffff', s * (w / 2 + 0.05), 1.35, 0, 0.06, 0.34, 0.7), prop('plain', INK, s * (w / 2 + 0.06), 1.48, 0, 0.08, 0.06, 0.5)]),
      // A treasure map, with a cross that marks the spot
      prop('plain', '#f2e2b0', 0.3, h + 0.02, d * 0.28, 2.4, 0.03, 1.8), ...times(5, (i) => [prop('plain', '#8a5236', -0.6 + i * 0.32, h + 0.04, d * 0.28 - 0.5 + Math.sin(i * 1.4) * 0.2, 0.2, 0.03, 0.09)]),
      prop('plain', RED, 1, h + 0.04, d * 0.28 + 0.35, 0.8, 0.035, 0.18), prop('plain', RED, 1, h + 0.04, d * 0.28 + 0.35, 0.18, 0.04, 0.8),
    ],
  },
  timber: { instead: true, parts: ({ w, h, d }) => [prop('tube', TIMBER, 0, 0, 0, w, h, d), ...[0.3, 1.7, 3.4].map((y) => prop('spot', '#d8b070', 0, y, 0, w * 1.16, 0.22, d * 1.16)), prop('plain', CERAMIC, 0, 2.2, 0, w + 0.1, 0.7, 0.8), prop('plain', RED, 0, 2.35, 0, w + 0.14, 0.4, 0.14)] },
  crowsnest: { parts: ({ w, h, d }) => [prop('box', '#dca86e', 0, h - 0.3, 0, w + 0.02, 0.32, d + 0.02), prop('tube', TIMBER, 0, -0.38, 0, w * 0.86, 0.4, d * 0.86), prop('spot', '#d8b070', 0, -0.2, 0, w * 0.96, 0.16, d * 0.96)] },
  // A sail is rolled up below it
  yard: {
    parts: ({ w, h, d }) => {
      const long = Math.max(w, d), n = Math.round(long / 1.6), at = (shape: Prop['shape'], c: string, a: number, y: number, l: number, high: number, deep: number): Prop => (w > d ? prop(shape, c, a, y, 0, l, high, deep) : prop(shape, c, 0, y, a, deep, high, l));
      return [
        at('box', LEMON, 0, h - 0.3, long + 0.02, 0.32, Math.min(w, d) + 0.02), at('plain', LINEN, 0, -0.38, long - 0.4, 0.5, 0.9),
        ...times(n - 1, (i) => [at('plain', PLUM, ((i + 1) / n - 0.5) * (long - 0.4), -0.39, 0.16, 0.5, 1)]), ...(w > d ? [at('box', RED, w / 2 - 0.5, h - 0.29, 0.5, 0.33, d + 0.05)] : []),
      ];
    },
  },
  // What the monster left of it: the ends are bitten off, with the marks of its teeth
  gangplank: {
    instead: true,
    parts: ({ w, h, d }) => [
      ...[0, 0.26, 0.1].map((off, i) => prop('box', i % 2 ? '#cdb54a' : LEMON, -off / 2, 0, ((i - 1) * d) / 3, w - off, h, d / 3 - 0.03)),
      prop('box', RED, w / 2 - 0.95, h - 0.2, 0, 0.35, 0.215, d + 0.03), ...times(5, (i) => [prop('spot', '#8a5236', w / 2 - 0.42 - (i % 2) * 0.12, h - 0.02, (i - 2) * 0.34, 0.2, 0.035, 0.2)]),
      ...[-1, 1].map((s) => prop('spot', STEEL, -w / 2 + 0.3, h - 0.01, s * 0.55, 0.2, 0.04, 0.2)), prop('plain', TIMBER, -w * 0.12, -0.24, 0, w * 0.72, 0.26, 0.4),
    ],
  },
  hump: {
    parts: ({ w, h, d }) => [
      prop('box', LIME, 0, h - 0.3, 0, w + 0.02, 0.32, d + 0.02), prop('box', MOSS, 0, 0, 0, w + 0.04, h - 0.55, d + 0.04), prop('ball', LIME, 0, 0.6, 0, w + 0.76, h - 1.1, d * 0.8), prop('ball', LIME, 0, 0.6, 0, w * 0.8, h - 1.1, d + 0.76),
      ...(w > 6.5 ? times(Math.floor(d / 1.1), (i) => [prop('cone', CANDY, 0, h, (i + 0.5 - Math.floor(d / 1.1) / 2) * 1.1, 0.5, 0.36, 0.8)]) : []), // a crest, but not where a blowhole is
      ...[[-0.33, -0.3, 0.9], [0.34, -0.36, 0.6], [0.36, 0.3, 1], [-0.36, 0.34, 0.55], [-0.38, 0.06, 0.4]].map(([x, z, s]) => prop('spot', CANDY, x * w, h + 0.02, z * d, s, 0.03, s)),
    ],
  },
  spine: { parts: ({ w, h, d }) => [prop('box', MOSS, 0, 0, 0, w + 0.04, h - 0.55, d + 0.04), prop('box', MOSS, 0, h - 0.3, 0, w + 0.02, 0.32, d + 0.02)] },
  // Its head with half a plank between the teeth, and at the other end its tail. Both look towards the middle.
  monster: {
    parts: ({ w, h, d }, { min }) => {
      const front = d / 2;
      if (min.z > 0) return [
        prop('box', LIME, 0, h - 0.3, 0, w + 0.02, 0.32, d + 0.02), prop('box', MOSS, 0, 0, 0, w + 0.06, h - 0.5, d + 0.06), ...times(4, (i) => [prop('box', i % 2 ? LIME : CANDY, 0, h - 2.1 - i * 1.3, 0, w + 0.12, 0.55, d + 0.12)]),
        ...[-1, 1].flatMap((s) => [prop('box', CANDY, s * w * 0.3, h + 0.02, 0, 0.3, 0.05, d - 0.8), prop('box', CANDY, s * w * 0.14, h + 0.02, 0.3, 0.2, 0.05, d - 1.6)]),
      ];
      const teeth = Math.floor((w - 0.8) / 0.72);
      return [
        prop('box', LIME, 0, h - 0.3, 0, w + 0.02, 0.32, d + 0.02), prop('box', LIME, 0, h - 3.9, 0, w + 0.1, 3.4, d + 0.1), prop('box', MOSS, 0, 0, 0, w + 0.04, h - 3.8, d + 0.04), ...times(3, (i) => [prop('ball', CANDY, (i - 1) * w * 0.3, h - 2.4 - (i % 2) * 0.8, -front, 1, 1, 0.4)]), prop('ball', PISTACHIO, 0, 0, front - 0.2, w * 0.7, h - 3.6, 0.8),
        prop('box', '#6a1030', 0, h - 3.3, front, w - 0.5, 1.5, 0.3), prop('ball', CANDY, 0, h - 3.25, front + 0.05, w * 0.5, 0.5, 0.6), ...times(teeth, (i) => [-1, 1].map((s) => prop('box', '#ffffff', (i - (teeth - 1) / 2) * 0.72, s > 0 ? h - 2.35 : h - 3.35, front + 0.08, 0.5, 0.5, 0.36))),
        prop('box', LEMON, 0, h - 2.78, front + 0.16, w + 0.7, 0.36, 0.42), prop('box', RED, w * 0.36, h - 2.8, front + 0.16, 0.35, 0.4, 0.46),
        ...[-1, 1].flatMap((s) => [
          prop('ball', '#ffffff', s * w * 0.24, h - 1.45, front - 0.2, w * 0.42, 1.75, 1.1), prop('ball', INK, s * w * 0.17, h - 1, front + 0.25, 0.62, 0.8, 0.28), prop('ball', CANDY, s * (w / 2), h - 2.4, front - 1, 0.7, 0.8, 1), prop('bead', MOSS, s * 0.24, h - 1.75, front + 0.1, 0.24, 0.24, 0.3),
          prop('spot', CANDY, s * w * 0.3, h + 0.02, -d * 0.2, 1, 0.03, 1), prop('spot', CANDY, s * w * 0.12, h + 0.02, -d * 0.36, 0.6, 0.03, 0.6),
        ]),
        // It has put on a bib
        prop('soft', '#ffffff', 0, h - 6.3, front, w * 0.66, 2.3, 0.4), prop('box', '#ff4f8a', 0, h - 6.2, front + 0.2, w * 0.56, 0.14, 0.06), ...heart(0, h - 5.5, front + 0.24, 1.3),
      ];
    },
  },
  dinghy: {
    parts: ({ w, h, d }) => [
      prop('box', '#e0406e', 0, 0, 0, w + 0.06, h - 0.5, d + 0.06), prop('box', '#f0a0b8', 0, h - 0.3, 0, w + 0.02, 0.33, d + 0.02), prop('box', '#c8b088', 0, h - 0.28, 0, w - 0.5, 0.33, d - 0.5), ...times(Math.round(d / 1.6), (i) => [prop('plain', TIMBER, 0, h - 0.27, (i + 0.5 - Math.round(d / 1.6) / 2) * 1.6, w - 0.5, 0.36, 0.4)]),
      ...[-1, 1].flatMap((s) => (d > 9 ? [-3.4, 3.4] : [0]).flatMap((z) => [prop('plain', LEMON, s * 0.75, h + 0.08, z, 0.12, 0.06, 3), prop('plain', LEMON, s * 0.75, h + 0.08, z + 1.6, 0.4, 0.06, 0.7)])), prop('ball', DUCK, 0, h + 0.05, -1.7, 0.5, 0.3, 0.6), prop('bead', DUCK, 0, h + 0.2, -1.45, 0.3, 0.2, 0.3),
    ],
  },
  cannon: {
    instead: true,
    parts: ({ w, h, d }) => [
      prop('box', TIMBER, -0.1, 0.2, 0, w - 0.3, 0.45, d - 0.5), ...[-0.5, 0.5].map((x) => prop('spot', '#a86a4a', x, 0, 0, 0.7, 0.7, d, 'z')), prop('tube', INK, 0.05, 0.42, 0, w - 0.1, 0.84, 0.84, 'x'), prop('bead', INK, -w / 2 + 0.3, 0.4, 0, 0.7, 0.88, 0.88),
      ...[-0.35, 0.3].map((x) => prop('spot', YOLK, x, 0.39, 0, 0.14, 0.9, 0.9, 'x')), prop('spot', YOLK, w / 2 - 0.14, 0.37, 0, 0.24, 0.94, 0.94, 'x'), prop('bead', INK, -0.4, h - 0.12, 0, 0.2, 0.14, 0.2),
      // Somebody has put a flower into it
      ...times(6, (i) => [prop('spot', '#ffffff', w / 2 + 0.1, 0.72 + 0.24 * Math.sin(i * 1.047), 0.24 * Math.cos(i * 1.047), 0.12, 0.26, 0.26, 'x')]), prop('bead', YOLK, w / 2 + 0.18, 0.72, 0, 0.18, 0.26, 0.26),
    ],
  },
  keg: {
    instead: true,
    parts: ({ w, h, d }) => [
      prop('spot', '#9a5a46', 0, 0, 0, w * 0.94, h - 0.06, d * 0.94), prop('ball', '#9a5a46', 0, 0.1, 0, w * 1.1, h - 0.2, d * 1.1), ...[0.2, h - 0.42].map((y) => prop('spot', STEEL, 0, y, 0, w * 1.03, 0.16, d * 1.03)),
      // Juice, with a small umbrella
      ...[-1, 1].flatMap((s) => [prop('bead', CERAMIC, s * w * 0.52, h * 0.32, 0, 0.16, 0.7, 0.8), prop('bead', '#8ac83a', s * w * 0.57, h * 0.4, 0, 0.12, 0.42, 0.44)]), prop('spot', CERAMIC, -0.15, h - 0.06, 0, 0.07, 0.24, 0.07), prop('cone', CANDY, -0.15, h + 0.12, 0, 0.9, 0.24, 0.9),
    ],
  },
  loot: {
    instead: true,
    parts: ({ w, h, d }) => [
      prop('box', '#8a4a34', 0, 0, 0, w, h * 0.55, d), prop('soft', '#8a4a34', 0, h * 0.5, -0.05, w, h * 0.5, d), prop('bead', YOLK, 0, h * 0.4, 0, w + 0.24, 0.42, d - 0.1), ...[-0.36, 0.36].map((k) => prop('plain', YOLK, 0, 0, k * d, w + 0.06, h - 0.04, 0.2)),
      ...[-1, 1].flatMap((s) => [prop('plain', YOLK, s * w * 0.5, h * 0.42, 0, 0.14, 0.4, 0.36), prop('plain', INK, s * (w * 0.5 + 0.05), h * 0.5, 0, 0.1, 0.18, 0.1)]),
      // The most valuable thing on board
      prop('ball', '#b88a5a', 0, h - 0.3, 0, 0.8, 0.66, 0.8), ...[-1, 1].flatMap((s) => [prop('bead', '#b88a5a', 0, h + 0.1, s * 0.3, 0.2, 0.26, 0.28), ...[-1, 1].map((k) => prop('bead', INK, k * 0.36, h + 0.06, s * 0.14, 0.1, 0.1, 0.1))]),
    ],
  },
  bananas: {
    instead: true,
    parts: ({ w, h, d }) => [
      prop('plain', '#6a3a3a', 0, 0, 0, w - 0.1, h - 0.1, d - 0.1), ...times(Math.round(h / 0.62), (i) => [prop('plain', '#b07a58', 0, i * ((h - 0.1) / Math.round(h / 0.62)) + 0.06, 0, w, (h - 0.1) / Math.round(h / 0.62) - 0.12, d)]),
      ...[-1, 1].flatMap((s) => [-1, 1].map((k) => prop('plain', TIMBER, s * (w / 2 - 0.12), 0, k * (d / 2 - 0.12), 0.3, h - 0.04, 0.3))),
      ...times(5, (i) => [prop('bead', '#ffe84a', ((i % 3) - 1) * w * 0.27, h - 0.14, (i < 3 ? -0.2 : 0.2) * d, 0.4, 0.4, d * 0.42)]),
    ],
  },
  privy: {
    instead: true,
    parts: ({ w, h, d }) => [
      prop('box', '#8f6a86', 0, 0, 0, w - 0.1, h - 0.2, d - 0.1), ...[-0.33, 0, 0.33].map((k) => prop('plain', '#7a5672', 0, 0, k * d, w - 0.04, h - 0.25, 0.06)), prop('soft', '#c4647e', 0, h - 0.32, 0, w + 0.4, 0.34, d + 0.4),
      ...[-1, 1].flatMap((s) => [prop('plain', '#b07a58', 0, 0.05, s * (d / 2 - 0.04), 1.1, 1.85, 0.12), prop('bead', YOLK, 0.4, 0.95, s * (d / 2 + 0.03), 0.14, 0.14, 0.14), ...heart(0, 1.2, s * (d / 2 + 0.02), 0.9)]),
      prop('spot', CERAMIC, 0.35, h, -0.3, 0.46, 0.34, 0.5, 'z'), prop('spot', INK, 0.35, h + 0.1, -0.3, 0.14, 0.14, 0.54, 'z'),
    ],
  },
  // Belly Flop. The green end of a board throws people up.
  pool: { parts: () => [] }, // see swim in surfaces.ts
  springboard: {
    parts: ({ w, h, d }, { max }) => [
      prop('box', '#c8bea4', 0, -0.12, 0, w + 0.04, h + 0.04, d + 0.04), prop('box', '#4ae070', w / 2 - 0.6, h - 0.03, 0, 1.2, 0.06, d), ...[-1, 1].map((s) => prop('box', HEIGHTS[max.y], -0.6, h - 0.03, s * (d / 2 - 0.16), w - 1.2, 0.05, 0.3)),
      ...strokes(max.y, 2.6).map(([x, y, wide, high]) => prop('plain', HEIGHTS[max.y], 2.4 - w / 2 + y, h - 0.03, x, high, 0.05, wide)),
      ...times(w > 7 ? 3 : 0, (i) => [prop('box', '#4ae070', w / 2 - 1.8 - i * 0.9, h - 0.03, 0, 0.3, 0.05, 1.2 - i * 0.3)]),
    ],
  },
  landing: { parts: ({ w, h, d }, { max }) => [prop('box', HEIGHTS[max.y], 0, -0.04, 0, w + 0.06, h - 0.02, d + 0.06)] },
  stair: { parts: ({ w, h, d }) => [prop('box', '#c8a02c', 0, -0.06, 0, w + 0.06, h, d + 0.06)] },
  height: {
    instead: true,
    parts: ({ w, h, d }, { min }) => [prop('box', HEIGHTS[min.y], 0, 0, 0, w, h, d), ...[-1, 1].flatMap((s) => strokes(min.y, 1.55).map(([x, y, wide, high]) => prop('plain', STRIPE, (s * w) / 2, h / 2 + y - high / 2, -s * x, 0.1, high, wide)))],
  },
  pillar: { instead: true, parts: ({ w, h, d }) => [prop('box', '#c4bca4', 0, 0, 0, w, h, d), ...times(Math.floor(h / 1.4), (i) => [prop('box', '#c8304a', 0, i * 1.4 + 0.35, 0, w + 0.06, 0.5, d + 0.06)])] },
  poolside: { parts: ({ w, h, d }) => [prop('box', '#c8304a', w / 2 - 0.3, h - 0.03, 0, 0.5, 0.06, d - 3.2), prop('box', STRIPE, w / 2 - 0.85, h - 0.03, 0, 0.5, 0.05, d - 3.2)] },
  poolrim: { parts: ({ w, h, d }) => times(Math.round(w), (i) => (i % 2 ? [prop('plain', '#c8304a', i + 0.5 - w / 2, h - 0.03, 0, 1, 0.06, d)] : [])) },
  jury: { parts: ({ w, h, d }) => [prop('box', '#6a34c0', 0, 0, 0, w + 0.06, h - 0.16, d + 0.06), prop('box', '#e8c81e', 0, h - 0.3, 0, w + 0.1, 0.18, d + 0.1)] },
  // They have seen better ones.
  penguin: { instead: true, parts: (size, { min, max }) => { const turn = (min.x + max.x || min.z + max.z) > 0 ? -1 : 1, z = turn * (min.z + max.z); return penguin(size, 'z', z > 0 ? -1 : 1, [1, 0, 0][Math.round((Math.abs(min.x + max.x) / 2) / 2.5)]); } },
  // It has been up there since this morning.
  afraid: { instead: true, parts: (size) => penguin(size, 'x', 1) },
  crocodile: {
    instead: true,
    parts: ({ w, h, d }) => [
      prop('soft', '#4f9a34', 0, 0.3, 0, w, h - 0.3, d), prop('soft', '#d8d890', 0, 0, 0, w - 0.3, 0.9, d + 0.1), prop('box', '#6cb848', 0, h - 0.03, 0, w - 1, 0.05, d - 1.4),
      ...[-1, 1].flatMap((s) => [...[-0.32, 0.02, 0.36].map((k) => prop('ball', '#3a7a28', k * w, h - 0.24, s * (d / 2 - 0.3), 0.9, 0.5, 0.36)), prop('ball', '#4f9a34', -w * 0.28, 0.1, s * (d / 2 + 0.05), 1.2, 0.7, 0.6), prop('ball', '#4f9a34', w * 0.3, 0.1, s * (d / 2 + 0.05), 1.2, 0.7, 0.6)]),
    ],
  },
  snout: {
    instead: true,
    parts: ({ w, h, d }) => [
      prop('soft', '#4f9a34', 0, 0.7, 0, w, h - 0.7, d), prop('soft', '#d8d890', 0, 0, 0, w, 0.62, d), prop('box', '#c8304a', 0, 0.5, 0, w - 0.3, 0.4, d - 0.3), ...[-1, 1].map((s) => prop('ball', '#3a7a28', w / 2 - 0.45, h - 0.16, s * 0.5, 0.5, 0.3, 0.42)),
      ...times(5, (i) => [-1, 1].map((s) => prop('cone', '#fbf6e6', (i / 4 - 0.5) * (w - 0.5), 0.5, s * (d / 2 - 0.1), 0.34, 0.4, 0.2))), ...times(4, (i) => [prop('cone', '#fbf6e6', w / 2 - 0.1, 0.5, (i / 3 - 0.5) * (d - 0.7), 0.2, 0.4, 0.34)]),
    ],
  },
  eyes: {
    instead: true,
    parts: ({ w, h, d }) => [prop('soft', '#4f9a34', 0, 0, 0, w, h * 0.6, d), ...[-1, 1].flatMap((s) => [prop('ball', '#4f9a34', -0.05, 0.1, s * d * 0.25, w * 0.95, h - 0.1, d * 0.52), prop('ball', '#fbf6e6', 0.3, h * 0.36, s * d * 0.25, w * 0.62, h * 0.54, d * 0.4), prop('ball', INK, 0.62, h * 0.46, s * d * 0.23, 0.26, h * 0.34, 0.3)])],
  },
  melon: {
    instead: true,
    parts: ({ w, h, d }) => [prop('soft', '#2f8a3a', 0, 0, 0, w, h - 0.1, d), prop('box', '#e8e0b8', 0, h - 0.14, 0, w - 0.3, 0.1, d - 0.3), prop('box', '#d8386a', 0, h - 0.08, 0, w - 0.7, 0.08, d - 0.7), ...times(8, (i) => [prop('bead', INK, ((i % 4) - 1.5) * 0.85, h - 0.02, i < 4 ? -0.5 : 0.5, 0.16, 0.05, 0.3)])],
  },
  // A row of huts to change in, no two next to each other alike
  cabins: {
    instead: true,
    parts: ({ w, h, d }) => {
      const n = Math.round(d / 1.6), one = d / n;
      return times(n, (i) => {
        const z = (i - (n - 1) / 2) * one, c = ['#c8304a', '#6a34c0', '#2a9a62'][i % 3];
        return [prop('plain', STRIPE, 0, 0, z, w - 0.06, h - 0.24, one - 0.02), ...[-0.36, 0, 0.36].map((k) => prop('plain', c, 0, 0, z + k * one, w, h - 0.24, one * 0.18)), prop('box', c, 0, h - 0.3, z, w + 0.2, 0.3, one - 0.06), ...[-1, 1].flatMap((s) => [prop('plain', c, (s * w) / 2, 0.1, z, 0.08, 1.7, one * 0.56), prop('bead', '#e8c81e', s * (w / 2 + 0.05), 0.9, z + one * 0.18, 0.12, 0.14, 0.14)])];
      });
    },
  },
  coolbox: { instead: true, parts: ({ w, h, d }) => [prop('soft', '#c8304a', 0, 0, 0, w, h - 0.3, d), prop('soft', '#cfc6ae', 0, h - 0.42, 0, w + 0.1, 0.42, d + 0.1), prop('box', '#cfc6ae', 0, 0.45, 0, w + 0.05, 0.22, d + 0.05), prop('box', GREY, 0, h * 0.6, 0, w * 0.5, 0.12, d + 0.24)] },
};
/** For the second team, the numbers change their colours. */
const OTHER: Record<string, string> = { first: 'second', second: 'first' };

/** version: 0 the small one or the only one, 1 the large one. */
const arena = (name: string, version = 0): Arena => layouts(ARENAS.find((a) => a.name === name)!)[version];

const stop = (x: number, z: number): Prop[] => twice(prop('tube', DARK, x, 0, z, 0.25, 3.4, 0.25), prop('box', SIGN, x, 3.2, z, 0.2, 1.1, 1.5), prop('box', DARK, x, 3.6, z, 0.24, 0.3, 1.1));
/** White lines on the road from z to -z. */
const dashes = (x: number, z: number, many: number): Prop[] => times(many, (i) => [prop('box', WHITE, x, 0, (i / (many - 1) - 0.5) * 2 * z, 0.3, 0.05, (0.9 * z) / many)]);
/** Two lines beside the way of a bus. */
const lane = (x: number, z: number): Prop[] => twice(...[-1.95, 1.95].map((k) => prop('box', SIGN, x + k, 0, 0, 0.12, 0.04, 2 * z)));
const zebra = (x: number, z: number): Prop[] => twice(...times(4, (i) => [prop('box', WHITE, x, 0, z + (i - 1.5) * 1.5, 5, 0.05, 0.8)]));

/** A knife and a fork on the table. */
const cutlery = (x: number, z: number): Prop[] => twice(
  prop('box', STEEL, x, 0, z, 0.3, 0.06, 3.4), prop('box', DARK, x, 0, z + 1.9, 0.36, 0.09, 1.6),
  prop('box', STEEL, x + 1, 0, z + 0.4, 0.22, 0.06, 2.4), ...[-0.24, 0, 0.24].map((k) => prop('box', STEEL, x + 1 + k, 0, z - 1.2, 0.1, 0.06, 1)), prop('box', STEEL, x + 1, 0, z - 0.75, 0.6, 0.06, 0.2), prop('box', DARK, x + 1, 0, z + 1.9, 0.36, 0.09, 1.6),
);
const drops = (x: number, z: number): Prop[] => twice(...[[0, 0, 1.6], [1.1, 1.2, 0.8], [-0.6, 1.5, 0.5]].map(([a, b, w]) => prop('tube', '#9fd8c8', x + a, 0, z + b, w, 0.03, w)));

/** Lettuce and ham that look out of the side of the bread, too narrow to stand on. */
const filling = (x: number, y: number, z: number, long: number, across = false): Prop[] => twice(...times(Math.round(long / 0.9), (i) => {
  const at = ((i + 0.5) / Math.round(long / 0.9) - 0.5) * long, low = (i % 2) * 0.1;
  return [prop('ball', '#5fb83a', across ? x : x + at, y - 0.42 - low, across ? z + at : z, 1, 0.32, 1), prop('ball', '#e87898', across ? x : x + at, y - 0.72 + low, across ? z + at : z, 0.9, 0.26, 0.9)];
}));

/** Each lift pad becomes the bowl of a toilet, with a seat around the glowing water. */
const toilets = (name: string, version: number): Prop[] => arena(name, version).pads!.flatMap(({ x, z, w }) => [
  prop('tube', CERAMIC, x, 0, z, w + 0.24, 0.16, w + 0.24), prop('ring', CERAMIC, x, 0.12, z, w + 0.5, 0.24, w + 0.5), prop('ring', '#ffffff', x, 0.3, z, w + 0.6, 0.12, w + 0.6),
]);
/** Blows people along the belt below it. */
const dryer = (x: number, z: number): Prop[] => twice(prop('box', GREY, x + 0.25, 1.7, z, 0.5, 0.9, 1.1), prop('tube', INK, x + 0.3, 1.5, z, 0.4, 0.24, 0.4), prop('ball', RED, x + 0.5, 2.2, z, 0.14, 0.14, 0.14));

/** On the floor under a shelf that slides along x or z: its two rails. x, z: the middle of its way. */
const track = (x: number, z: number, long: number, along: 'x' | 'z'): Prop[] => twice(...[-1, 1].map((s) => (along === 'x' ? prop('box', STEEL, x, 0, z + s * (long / 2 - 0.8), 4.4, 0.04, 0.16) : prop('box', STEEL, x + s * (long / 2 - 0.8), 0, z, 0.16, 0.04, 4.4))));
const carpet = (x: number, z: number, w: number, d: number): Prop[] => [prop('box', GOLD, x, -0.02, z, w, 0.035, d), prop('box', '#8a2038', x, -0.01, z, w - 0.4, 0.04, d - 0.4)];

/** A plate between two belts where the till reads the goods, with a red line of light. */
const scanner = (x: number, z: number, w: number, d: number): Prop[] => twice(prop('box', STEEL, x, -0.03, z, w - 0.1, 0.06, d - 0.1), prop('box', INK, x, -0.02, z, 1.5, 0.07, d - 1), prop('box', '#ff3048', x, -0.01, z, 0.14, 0.08, d - 1.2));
/** The rollers at both ends of a lane. */
const rollers = (x: number, z: number, d: number): Prop[] => twice(...[-1, 1].flatMap((s) => [prop('tube', INK, s * x, -0.62, z, 0.7, 0.6, d - 0.3, 'z'), prop('tube', STEEL, s * x, -0.42, z, 0.76, 0.2, d - 0.2, 'z')]));
/** A sign with the number of a till, on a pole beside it. */
const lampAt = (x: number, z: number, color: string): Prop[] => [prop('tube', GREY, x, 0, z, 0.2, 4.4, 0.2), prop('box', color, x, 4.2, z, 0.3, 1.2, 1.2), prop('box', '#fff8e0', x, 4.45, z, 0.3, 0.7, 0.24)];
/** A receipt that somebody dropped. */
const receipt = (x: number, z: number): Prop[] => twice(prop('box', '#f0ead8', x, -0.02, z, 3.4, 0.05, 1.1), ...times(6, (i) => [prop('box', INK, x + 1.3 - i * 0.45, -0.01, z - 0.1 * (i % 2), 0.12, 0.05, 0.8 - 0.2 * (i % 3))]));

/** Bad Neighbours: washing on a line across the street. */
const washing = (y: number, z: number, long: number): Prop[] => [
  prop('box', CREAM, 0, y, z, long, 0.06, 0.06),
  ...[[-1.9, '#e8407a'], [1.7, '#8a5ad0']].flatMap(([x, c]) => [prop('box', c as string, x as number, y - 1.35, z, 0.9, 1.35, 0.14), prop('box', c as string, x as number, y - 0.5, z, 1.6, 0.45, 0.14)]),
  // Underpants with dots
  prop('box', CERAMIC, 0, y - 0.55, z, 1.3, 0.55, 0.14), ...[-0.38, 0.38].map((x) => prop('box', CERAMIC, x, y - 0.95, z, 0.52, 0.45, 0.14)), ...[[-0.4, 0.35], [0.05, 0.2], [0.42, 0.4], [-0.35, 0.8], [0.38, 0.82]].map(([x, low]) => prop('ball', '#e8407a', x, y - low - 0.1, z, 0.2, 0.2, 0.2)),
];
const rug = (color: string, x: number, y: number, z: number, w: number, d: number): Prop[] => twice(prop('box', color, x, y - 0.02, z, w, 0.04, d), prop('box', CREAM, x, y - 0.01, z, w - 0.7, 0.045, d - 0.7), prop('box', color, x, y, z, w - 1.1, 0.045, d - 1.1));

/** Pop-up Book: along the edges of everything that folds, so that one sees where the next thing comes up. */
function cuts(): Prop[] {
  const folds = arena('Pop-up Book').boxes.filter((b) => b.move), feet = folds.filter((b) => Math.abs(Math.max(b.min.y, b.min.y + b.move!.y)) < 0.01);
  return feet.flatMap(({ min, max }) => {
    const x = (min.x + max.x) / 2, z = (min.z + max.z) / 2, w = max.x - min.x, d = max.z - min.z;
    return [-1, 1].flatMap((s) => [prop('box', PAPER, x + s * (w / 2 + 0.08), 0, z, 0.1, 0.03, d + 0.26), prop('box', PAPER, x, 0, z + s * (d / 2 + 0.08), w + 0.26, 0.03, 0.1)]);
  }).filter((p) => !folds.some(({ min, max }) => p.x + p.w / 2 > min.x && p.x - p.w / 2 < max.x && p.z + p.d / 2 > min.z && p.z - p.d / 2 < max.z));
}

/** The throat at the end of the first team, and the lips at the other one, for the daylight between them see pieces in arena.ts. long, wide: size of the mouth. */
function jaws(long: number, wide: number): Prop[] {
  const back = -long / 2, front = long / 2, teeth = Math.floor(wide / 5.4);
  return [
    prop('ball', '#e85a7c', back, 1.4, 0, 0.3, 9.4, 15), prop('ball', '#4a0a20', back, 1.8, 0, 0.4, 8.4, 13.2), prop('ball', '#1c0410', back, 2.4, 0, 0.5, 6.4, 9),
    prop('ball', '#ff8fb0', back, 7.4, 0, 1.1, 3.2, 4.4), prop('tube', '#ff8fb0', back, 5.6, 0, 1.1, 3, 1.3), prop('ball', '#ff8fb0', back, 4.2, 0, 1.16, 2.4, 2),
    prop('ball', '#d8204a', front + 0.4, -1, 0, 1.9, 3.2, wide * 0.8), ...[-1, 1].map((s) => prop('ball', '#d8204a', front + 0.4, 8, s * wide * 0.19, 1.9, 3, wide * 0.46)),
    ...times(teeth, (i) => [prop('soft', '#f2e6c8', front, 6.9 + Math.abs(i - (teeth - 1) / 2) * 0.1, (i - (teeth - 1) / 2) * 2.3, 1, 2.6, 2.15)]),
  ];
}
/** The border of the drain, given by half its size, and the water that runs out of a tap. */
const drain = (x: number, z: number): Prop[] => twice(prop('box', STEEL, -x - 0.3, 0, 0, 0.5, 0.06, 2 * z), prop('box', STEEL, 0, 0, -z - 0.3, 2 * x + 1.1, 0.06, 0.5));
const stream = (x: number, z: number): Prop[] => twice(prop('tube', '#bff0e2', x, 0, z, 0.3, 3.5, 0.3), prop('ring', '#bff0e2', x, 0, z, 1.6, 0.06, 1.6));
/** What the pans hang on, given like in scales: a rod at every corner, and a bar from two of them to the beam. */
const chains = (at: number, x: number, w: number, d: number): Prop[] => twice(...[-at, at].flatMap((z) => [-1, 1].flatMap((s) => [
  ...[-1, 1].flatMap((k) => [prop('tube', STEEL, -x + s * (w / 2 + 0.12), 0, z + k * (d / 2 + 0.12), 0.09, 12.2, 0.09), prop('box', STEEL, -x + s * (w / 2 + 0.12), 12.1, z + k * (d / 4 + 0.32), 0.26, 0.26, d / 2 - 0.2)]),
])));
const MAHOGANY = '#6e3440';
/** The wooden frame of the hourglass, far away from the glass. w, d: half of its rooms. */
const frame = (w: number, d: number): Prop[] => [
  prop('box', MAHOGANY, 0, -5.6, 0, 2 * w + 14, 1.6, 2 * d + 14),
  ...twice(...[-1, 1].flatMap((s) => [prop('tube', MAHOGANY, -w - 5.2, -4, s * (d + 5.2), 0.7, 21.4, 0.7), prop('ball', MAHOGANY, -w - 5.2, 4, s * (d + 5.2), 1.15, 3, 1.15)]), prop('box', MAHOGANY, 0, 17.2, -d - 5.2, 2 * w + 12, 0.5, 0.5), prop('box', MAHOGANY, -w - 5.2, 17.2, 0, 0.5, 0.5, 2 * d + 9.4)),
];
/** Sand that falls through the hole, about as wide as a player. */
const grains = (x: number): Prop[] => times(260, (i) => {
  const far = 0.42 * Math.sqrt((i * 0.618) % 1), s = 0.16 + (i % 4) * 0.04;
  return [prop('plain', ['#fff6d0', '#f2e2a0', '#e8d080'][i % 3], x + Math.sin(i * 2.4) * far, 3 + (i / 260) * 11, Math.cos(i * 2.4) * far, s, s * 1.7, s)];
});

/** Blueberry syrup that runs over an edge of the waffle and down on both sides. x, z: the middle of that edge. */
const syrup = (x: number, z: number, along: 'x' | 'z'): Prop[] => {
  const one = (shape: 'box' | 'ball', a: number, out: number, y: number, w: number, h: number, d: number): Prop => (along === 'x' ? prop(shape, SYRUP, x + a, y, z + out, w, h, d) : prop(shape, SYRUP, x + out, y, z + a, d, h, w));
  return twice(one('box', 0, 0, 2.05, 3.2, 0.41, 1.7), ...[-1, 1].flatMap((s) => [[-1.1, 1.1, 0.9], [0.05, 0.4, 1], [1.15, 1.5, 0.8]].map(([a, y, w]) => one('ball', a, s * 0.8, y, w, 2.3 - y, 0.2))));
};
/** A square where two edges of the waffle cross. */
const crossings = (version: number): Prop[] => {
  const edges = arena('Waffle', version).boxes.filter((b) => b.kind === 'floor' && b.max.y === 2.4), wide = ({ min, max }: Box): boolean => max.x - min.x > max.z - min.z;
  return edges.filter(wide).flatMap((a) => edges.flatMap((b) => {
    const x = (b.min.x + b.max.x) / 2, z = (a.min.z + a.max.z) / 2;
    return !wide(b) && x > a.min.x && x < a.max.x && z > b.min.z && z < b.max.z ? [prop('box', '#86683c', x, 2.38, z, 1.56, 0.05, 1.56)] : [];
  }));
};

/** Each lift pad is a spring of the mattress. */
const springs = (version: number): Prop[] => arena('Under the Bed', version).pads!.flatMap(({ x, y, z, w }) => [0.06, 0.32].map((up) => prop('ring', STEEL, x, y + up, z, w + 0.1, 0.12, w + 0.1)));

/** Music in the air. s: how large. */
const note = (color: string, x: number, y: number, z: number, s: number): Prop[] => twice(prop('ball', color, x, y, z, 1.6 * s, 1.1 * s, 1.1 * s), prop('box', color, x + 0.7 * s, y + 0.5 * s, z, 0.25 * s, 3.4 * s, 0.25 * s), prop('box', color, x + 1.2 * s, y + 3.3 * s, z, 1.2 * s, 0.6 * s, 0.25 * s));

const FRUIT = ['#f4e04a', '#d8203c', '#7ac03a', '#8a3ac0'], FLAGS = ['#d8203c', CREAM, '#8a3ac0', '#f06aa8'];
/** Market Day: a striped cloth over every high block, and fruit in the low ones. The block itself is every other stripe. */
const stalls = (): Prop[] => arena('Market Day').boxes.filter((b) => b.kind === 'cover').flatMap(({ min, max }, k) => {
  const w = max.x - min.x, d = max.z - min.z, x = (min.x + max.x) / 2, z = (min.z + max.z) / 2, long = Math.max(w, d);
  if (max.y - min.y > 2) {
    const n = Math.round(long / 1.1), wide = long / (2 * n + 1);
    return times(n, (i) => { const at = (2 * i - n + 1) * wide; return [w < d ? prop('box', '#fff6e4', x, max.y - 0.5, z + at, w + 0.16, 0.56, wide) : prop('box', '#fff6e4', x + at, max.y - 0.5, z, wide, 0.56, d + 0.16)]; });
  }
  const [cols, rows] = [w, d].map((size) => Math.floor((size - 0.3) / 0.5));
  return times(rows, (j) => times(cols, (i) => [prop('bead', FRUIT[(k + (i < cols / 2 ? 0 : 1)) % 4], x + (i - (cols - 1) / 2) * 0.5, max.y - 0.4, z + (j - (rows - 1) / 2) * 0.5, 0.5, 0.5, 0.5)]));
});
/** A line with small flags high above the square, from one balcony to the other. */
const flags = (x: number): Prop[] => twice(
  prop('box', CREAM, x, 9, 0, 0.05, 0.05, 28), ...[-1, 1].map((s) => prop('tube', CREAM, x, 3.2, s * 14, 0.16, 5.9, 0.16)),
  ...times(26, (i) => [prop('plain', FLAGS[i % 4], x, 8.4, i - 12.5, 0.04, 0.6, 0.5)]),
);

/** The poles, the lines and the pegs that hold the sheets, see sheets.ts. */
const lines = (name: string, version: number): Prop[] => {
  const all = arena(name, version).sheets!, { top } = SHEETS, poles = new Map<string, Prop[]>();
  return [...all.flatMap(({ x, z, w, along }, i) => {
    const at = (t: number): [number, number] => (along === 'x' ? [x + t, z] : [x, z + t]);
    for (const s of [-1, 1]) { const [px, pz] = at(s * (w / 2 + 0.25)); poles.set(`${px.toFixed(1)}/${pz.toFixed(1)}`, [prop('tube', '#c8bfa4', px, 0, pz, 0.26, top + 0.35, 0.26), prop('ball', '#e8307a', px, top + 0.25, pz, 0.3, 0.3, 0.3)]); }
    return [prop('box', '#c8bfa4', x, top, z, along === 'x' ? w + 0.5 : 0.06, 0.06, along === 'x' ? 0.06 : w + 0.5), ...[-0.42, -0.14, 0.14, 0.42].map((k, n) => { const [px, pz] = at(k * w); return prop('box', CLOTHES[(i + n) % CLOTHES.length], px, top - 0.16, pz, 0.12, 0.34, 0.12); })];
  }), ...[...poles.values()].flat()];
};

/** The Carpet Is Lava: thin legs below the tables, the poles of the lamps, and the edge of the room, further away than anybody gets. */
const room = (version: number): Prop[] => [
  ...arena('The Carpet Is Lava', version).boxes.flatMap(({ skin, min, max }) => {
    const x = (min.x + max.x) / 2, z = (min.z + max.z) / 2;
    return skin === 'shade' ? [prop('spot', GOLD, x, -9.5, z, 0.3, min.y + 9.5, 0.3)] : skin === 'coffee' ? [-1, 1].flatMap((a) => [-1, 1].map((b) => prop('spot', GOLD, x + a * ((max.x - min.x) / 2 - 0.5), -9.5, z + b * ((max.z - min.z) / 2 - 0.5), 0.3, min.y + 9.5, 0.3))) : [];
  }),
];

/** Flamingo Crossing: a stalk below each leaf, reeds along both banks, and a sign for whoever does not see what crosses here. bank: its edge. */
const river = (version: number, bank: number, sign: number, ...reeds: number[]): Prop[] => [
  ...arena('Flamingo Crossing', version).boxes.filter((b) => b.skin === 'lily').map(({ min, max }) => prop('tube', '#2f7a3a', (min.x + max.x) / 2, -9.4, (min.z + max.z) / 2, 0.3, 6.95, 0.3)),
  ...twice(
    ...reeds.flatMap((z) => times(6, (i) => { const x = -bank + 0.25 + ((i * 7) % 5) * 0.12, h = 9.4 + 0.5 + (i % 3) * 0.55; return [prop('spot', i % 2 ? '#4a9a3a' : '#6cb048', x, -9.4, z + i * 0.42, 0.12, h, 0.12), prop('spot', '#6a4838', x, h - 9.6, z + i * 0.42, 0.24, 0.65, 0.24)]; })),
    ...[-sign, sign].flatMap((z) => [
      prop('tube', '#a8a8b8', -bank - 0.6, 0, z, 0.16, 2.8, 0.16), prop('tube', '#e02a4a', -bank - 0.6, 2.7, z, 0.14, 1.9, 1.9, 'x'), prop('tube', '#fff8ec', -bank - 0.6, 2.9, z, 0.18, 1.5, 1.5, 'x'),
      ...([['ball', -0.12, 3.42, 0.24, 0.44, 0.8], ['box', 0.2, 3.62, 0.22, 0.56, 0.13], ['ball', 0.28, 4, 0.24, 0.24, 0.36], ['box', -0.08, 3, 0.22, 0.5, 0.09], ['box', -0.22, 3.2, 0.22, 0.09, 0.32]] as const).map(([shape, k, y, w, h, d]) => prop(shape, '#e8307a', -bank - 0.6, y, z + k, w, h, d)),
    ]),
  ),
];

/** Low, or the camera of somebody who comes past the goal looks into one. */
const cornerFlags = (x: number, z: number): Prop[] => twice(...[-1, 1].flatMap((s) => [prop('spot', '#fffdf0', x, 0, s * z, 0.1, 0.9, 0.1), prop('plain', '#ffe23d', x - 0.18, 0.55, s * z, 0.3, 0.32, 0.06)]));

/** Stuck Again: windows, doors and icicles on all houses, and what belongs to a fireplace. */
const village = (version: number): Prop[] => {
  const { boxes, pads } = arena('Stuck Again', version), homes = boxes.filter((b) => b.skin === 'home'), out: Prop[] = [];
  const shaft = (x: number, z: number): boolean => pads!.some((p) => Math.abs(x - p.x) < 2.8 && Math.abs(z - p.z) < 1.9), shut = (x: number, y: number, z: number): boolean => boxes.some(({ min, max }) => x > min.x && x < max.x && z > min.z && z < max.z && y > min.y && y < max.y);
  for (const { min, max } of homes) for (const [nx, nz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const long = nx ? max.z - min.z : max.x - min.x, n = Math.floor((long - 0.4) / 2), ice = Math.round(long / 0.7);
    for (let i = 0; i < ice; i++) {
      const at = ((i + 0.5) / ice - 0.5) * long, h = 0.25 + ((i * 7) % 5) * 0.12, x = nx ? (nx > 0 ? max.x : min.x) + nx * 0.03 : (min.x + max.x) / 2 + at, z = nx ? (min.z + max.z) / 2 + at : (nz > 0 ? max.z : min.z) + nz * 0.03;
      if (!shaft(x + nx * 0.4, z + nz * 0.4) && !shut(x + nx * 0.4, max.y - 0.6, z + nz * 0.4)) out.push(prop('spike', '#e8f0ec', x, max.y - 0.42 - h, z, 0.24, h + 0.1, 0.24));
    }
    for (let i = 0; i < n; i++) for (let k = 0; 1.2 + k * 2.4 < max.y - 1.7; k++) {
      const at = ((i + 0.5) / n - 0.5) * long, y = 1.2 + k * 2.4, x = nx ? (nx > 0 ? max.x : min.x) : (min.x + max.x) / 2 + at, z = nx ? (min.z + max.z) / 2 + at : nz > 0 ? max.z : min.z;
      if (shaft(x + nx * 0.4, z + nz * 0.4) || shut(x + nx * 0.4, y + 0.5, z + nz * 0.4)) continue;
      const one = (shape: Prop['shape'], color: string, low: number, wide: number, high: number, thick: number): Prop => prop(shape, color, x, low, z, nx ? thick : wide, high, nx ? wide : thick);
      if (!k && i === n >> 1 && min.y === 0) out.push(one('plain', LOG, 0, 1.2, 2.3, 0.1), prop('tube', '#2a7a48', x, 1.3, z, nx ? 0.2 : 0.66, 0.66, nx ? 0.66 : 0.2, nx ? 'x' : 'z'), prop('bead', GOLD, x, 1.1, z, 0.16, 0.16, 0.16));
      else out.push(one('plain', (i * 7 + k * 5 + Math.round(Math.abs(x + z))) % 4 ? LIT : '#3a3458', y, 1, 1.2, 0.08), one('plain', CREAM, y + 0.55, 1, 0.08, 0.12), one('plain', CREAM, y, 0.08, 1.2, 0.12), one('plain', SNOW, y - 0.12, 1.24, 0.14, 0.34));
    }
  }
  return [...out, ...pads!.flatMap(({ x, z, w }) => {
    const s = Math.sign(x), front = x + s * (1.9 + 0.8), one = (shape: Prop['shape'], color: string, a: number, y: number, b: number, wide: number, high: number, deep: number): Prop => prop(shape, color, x - s * a, y, z + b, wide, high, deep);
    return [
      ...[-1, 1].map((k) => prop('box', CREAM, front + s * 0.1, 0, z + k * 2.2, 0.4, 4.7, 0.6)), prop('box', '#3a2430', x, -0.02, z, 3.8, 0.05, 3.8),
      one('box', '#3a2430', 1.88, 0, 0, 0.06, 5.6, 3.7), ...[-1, 1].map((k) => one('box', '#3a2430', 0, 0, k * 1.88, 3.7, 5.6, 0.06)), prop('ring', GREY, x, 0, z, w + 0.5, 0.3, w + 0.5),
      prop('tube', LOG, x - s * 1.56, 0.03, z, 0.42, 0.42, 3.2, 'z'), prop('tube', LOG, x - s * 1.58, 0.36, z, 0.36, 0.36, 2.6, 'z'),
      ...[-1.3, -0.8, -0.3, 0.25, 0.75, 1.3].flatMap((k, i) => { const h = [1.3, 2.1, 1.6, 2.4, 1.7, 1.2][i], c = i % 2 ? '#ff3a55' : '#e02a4a'; return [one('bead', c, 1.6, 0.2, k, 0.44, 0.9, 0.8), one('cone', c, 1.6, 0.58, k, 0.44, h, 0.8), one('bead', '#ffe04a', 1.47, 0.25, k, 0.3, 0.5, 0.5), one('cone', '#ffe04a', 1.47, 0.46, k, 0.3, h * 0.6, 0.5)]; }),
    ];
  })];
};

/** Coloured lamps on a line from one house to the next, along z. */
const garland = (x: number, y: number, z: number, z2: number): Prop[] => {
  const n = 2 * Math.round((z2 - z) / 0.6), low = (i: number): number => y - 0.6 * Math.sin((i / n) * Math.PI);
  return twice(...times(n, (i) => [prop('plain', INK, x, Math.min(low(i), low(i + 1)), z + ((i + 0.5) * (z2 - z)) / n, 0.05, 0.05 + Math.abs(low(i) - low(i + 1)), (z2 - z) / n), ...(i % 2 ? [prop('bead', [GOLD, '#ff4f9a', '#5dff9a', '#c08aff'][(i >> 1) % 4], x, low(i) - 0.24, z + (i * (z2 - z)) / n, 0.24, 0.28, 0.24)] : [])]));
};
const lantern = (x: number, z: number): Prop[] => twice(prop('tube', INK, x, 0, z, 0.16, 3.1, 0.16), prop('box', LIT, x, 3.1, z, 0.3, 0.4, 0.3), prop('box', INK, x, 3.5, z, 0.3, 0.1, 0.3), prop('box', SNOW, x, 3.6, z, 0.28, 0.1, 0.28));

/** Who Ate the Middle?: icing that runs down outside, the marks of teeth around everything that was eaten, and coloured sugar. */
const eaten = (version: number): Prop[] => {
  const { boxes, pads } = arena('Who Ate the Middle?', version), pieces = boxes.filter((b) => b.skin === 'layers'), plate = boxes[0].max;
  const out = pads!.flatMap(({ x, y, z, w }) => [prop('ring', ICING, x, y, z, w + 0.6, 0.34, w + 0.6)]);
  const top = (x: number, z: number): number => pieces.find((b) => x > b.min.x && x < b.max.x && z > b.min.z && z < b.max.z)?.max.y ?? (Math.abs(x) < plate.x && Math.abs(z) < plate.z ? plate.y : -9);
  let n = 0;
  for (let x = 2 - plate.x; x < plate.x; x += 4) for (let z = 2 - plate.z; z < plate.z; z += 4) {
    const y = top(x, z), high = y > 4, color = high ? SPONGE[3] : ['#48984c', '#bcb42c', '#be3678'][Math.round((y + 1.1) / 1.9)];
    if (y === plate.y) continue;
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const beside = top(x + a * 4, z + b * 4);
      if (beside >= y) continue;
      if (beside < -8) { if (high) out.push(...times(4, (i) => { const at = i - 1.5, long = 0.5 + ((n++ * 7) % 5) * 0.28; return [prop('bead', ICING, x + a * 2 + b * at, y - 0.15 - long, z + b * 2 + a * at, a ? 0.24 : 0.96, long + 0.15, a ? 0.96 : 0.24)]; })); continue; }
      out.push(prop('plain', color, x + a * 1.72, y - 0.2, z + b * 1.72, a ? 0.56 : 4, 0.225, a ? 4 : 0.56), ...times(3, (i) => { const at = (i - 1) * 1.33, r = 1.33; return [prop('spot', color, x + a * (1.98 - r / 2) + b * at, y - 0.03, z + b * (1.98 - r / 2) + a * at, r, 0.056, r)]; }));
    }
    if (high) out.push(...times(5, () => { const k = n++; return [prop('plain', ['#e8489a', '#4fc07a', '#f2dc3c', '#a070e8'][k % 4], x + ((k * 0.618) % 1) * 3.4 - 1.7, y, z + ((k * 0.377) % 1) * 3.4 - 1.7, k % 2 ? 0.14 : 0.5, 0.06, k % 2 ? 0.5 : 0.14)]; }));
  }
  return out;
};
/** Who ate it: far away, with full cheeks, and looks somewhere else. */
const hamster = (z: number, s: number): Prop[] => {
  const at = (shape: Prop['shape'], color: string, x: number, y: number, back: number, w: number, h: number, d: number): Prop => prop(shape, color, x * s, -9 + y * s, z - back * s, w * s, h * s, d * s);
  return [
    at('ball', '#c89a5a', 0, -4, 1.5, 11, 13, 9), at('ball', '#f4e8d0', 0, -3, 0, 8, 10, 8), at('ball', '#c89a5a', 0, 5, 0, 8.6, 7.4, 7), at('ball', '#f4e8d0', 0, 5, -1.5, 5, 3.6, 4.8),
    ...[-1, 1].flatMap((k) => [
      at('ball', '#f4e8d0', k * 3, 4.4, -0.8, 4.4, 4, 4.6), at('ball', '#e8489a', k * 3.6, 5.2, -2.7, 1.5, 1, 0.8), // full cheeks
      at('ball', '#c89a5a', k * 3, 11, 0.8, 2.6, 2.6, 1.2), at('ball', '#e890a8', k * 3, 11.3, 0.3, 1.7, 1.8, 0.8),
      at('ball', '#ffffff', k * 1.5, 8.2, -2.4, 2, 2.2, 1.4), at('ball', '#1c1420', k * 1.5 + 0.5, 8.4, -2.9, 1.1, 1.3, 0.8), at('box', '#8a6434', k * 1.6, 10.7, -2.6, 1.6, 0.3, 0.5),
      at('ball', '#f4b8b0', k * 1.6, 1.4, -4, 1.7, 1.3, 1.6),
    ]),
    at('ball', '#e87090', 0, 7.2, -3.8, 0.9, 0.7, 0.7), at('box', '#fff8e8', 0, 5, -3.7, 0.9, 1, 0.3), ...times(9, (i) => [at('ball', [ICING, ...SPONGE][i % 6], ((i * 0.618) % 1) * 5 - 2.5, 4.4 + ((i * 0.377) % 1) * 1.6, -3.4, 0.6, 0.5, 0.6)]),
    at('cone', '#a070e8', 0, 11.6, 0.4, 3.4, 5, 3.4), at('ball', '#f2dc3c', 0, 16.2, 0.4, 1.2, 1.2, 1.2),
  ];
};

/** Flying Trapeze: rails with bunting high above the lanes of the swings, cannons around the pads of the stages, and an audience that has paid for a fall. half: the net, z: where the first row sits. */
const circus = (half: number, z: number, lanes: number[], cannon: [number, number]): Prop[] => [
  ...lanes.flatMap((at) => [prop('box', BRASS, 0, 18.4, at, 2 * half, 0.3, 0.3), ...times(half, (i) => [prop('cone', ['#f2e6cc', '#3fae6a', '#e0408a', '#8a5ae0'][i % 4], (i - (half - 1) / 2) * 2, 17.3, at, 0.3, 1, 0.3)])]),
  // The audience sits so far away that nobody takes the rows for a way. Behind them hangs the cloth of the tent. Three of the audience are the jury.
  ...twice(
    ...times(half + 5, (i) => [prop('box', i % 2 ? '#c4b696' : '#8a1238', (i - (half + 4) / 2) * 2, -9.5, -z - 5, 2, 15 + (i % 2) * 0.5, 0.4)]),
    ...['10', '0', '10'].flatMap((mark, i) => { const x = (i - 1) * 2.6, y = -1.7; return [
      prop('box', '#c8c0aa', x, y, -z + 0.75, 1.5, 1.2, 0.12), prop('box', '#6a4a3a', x, y - 1.9, -z + 0.72, 0.12, 1.9, 0.12), ...(mark === '10' ? [prop('box', '#b01850', x - 0.38, y + 0.2, -z + 0.8, 0.18, 0.8, 0.1)] : []), prop('ring', '#b01850', x + (mark === '10' ? 0.2 : 0), y + 0.2, -z + 0.8, 0.66, 0.8, 0.12, 'z'),
    ]; }),
    prop('ring', MIDNIGHT, cannon[0], 4, cannon[1], 2.6, 0.45, 2.6), prop('ring', BRASS, cannon[0], 4.3, cannon[1], 2.6, 0.18, 2.6),
    ...[0, 1, 2].flatMap((row) => [
      prop('box', VELVET, 0, -5.8 + row * 1.5, -z - row * 1.7, 2 * half, 1.5, 1.7),
      ...times(Math.floor(half / 1.1), (i) => {
        const x = (i - (Math.floor(half / 1.1) - 1) / 2) * 2.2 + (row % 2) * 0.8 - 0.4, y = -4.3 + row * 1.5, at = -z - row * 1.7, n = i * 5 + row * 3, tall = 1 + (n % 3) * 0.12;
        return [
          prop('box', ['#8a5ae0', '#3fae6a', '#d83a7a', '#e8d860', '#5a4a9a', '#c8b8e0'][n % 6], x, y, at, 1, tall, 0.8), prop('bead', ['#e8c8a8', '#a87858', '#f0d8c0', '#7a5040'][n % 4], x, y + tall - 0.05, at, 0.8, 0.8, 0.8),
          ...[-0.17, 0.17].map((k) => prop('plain', '#201828', x + k, y + tall + 0.36, at + 0.34, 0.12, 0.17, 0.1)), prop('plain', n % 4 ? '#7a1830' : '#201828', x, y + tall + 0.12, at + 0.33, 0.2, n % 4 ? 0.1 : 0.22, 0.1),
        ];
      }),
    ]),
  ),
];

/** The big sail above a crow's nest with a skull that has lost a tooth, on a pole that carries a flag. It is tied to the outside of the nest, so that nobody walks through it. x, z: its foot. */
const rig = (x: number, z: number): Prop[] => twice(
  prop('spot', TIMBER, x, 7.3, z, 0.28, 10.9, 0.28), prop('plain', TIMBER, x - 0.24, 15.6, z, 0.2, 0.26, 8.4), prop('plain', LINEN, x - 0.24, 10.9, z, 0.08, 4.7, 7.8), ...[11.6, 14.4].map((y) => prop('plain', PLUM, x - 0.24, y, z, 0.1, 0.55, 7.8)),
  ...[-1, 1].flatMap((s) => [
    prop('bead', '#fffaf0', x - 0.24 + s * 0.05, 12.7, z, 0.14, 1.9, 2.1), prop('plain', '#fffaf0', x - 0.24 + s * 0.06, 12.3, z, 0.1, 0.8, 1.2), ...[-1, 1].map((k) => prop('bead', INK, x - 0.24 + s * 0.12, 13.2, z + k * 0.48, 0.08, k > 0 ? 0.62 : 0.5, 0.56)),
    prop('plain', CANDY, x - 0.24 + s * 0.11, 14.15, z, 0.1, 0.24, 1.5), ...[-0.4, 0, 0.4].map((k) => prop('plain', INK, x - 0.24 + s * 0.1, 12.3, z + k, 0.08, 0.5, k ? 0.08 : 0.34)),
  ]),
  ...times(4, (i) => [prop('plain', i % 2 ? INK : CANDY, x, 17.1 + (i % 2) * 0.08, z + 0.5 + i * 0.55, 0.08, 0.9, 0.55)]),
);
/** What pirates wear below: their washing, on a line along z. */
const undies = (x: number, y: number, z: number, long: number): Prop[] => twice(
  ...[-1, 1].map((s) => prop('spot', TIMBER, x, 0, z + (s * long) / 2, 0.2, y + 0.1, 0.2)), prop('plain', CREAM, x, y, z, 0.06, 0.06, long),
  ...[[-0.3, '#ff6ab8'], [0.06, '#ffffff'], [0.36, '#a8e04a']].flatMap(([k, c]) => [prop('plain', c as string, x, y - 0.55, z + (k as number) * long, 0.12, 0.55, 1.3), ...[-0.38, 0.38].map((l) => prop('plain', c as string, x, y - 0.95, z + (k as number) * long + l, 0.12, 0.45, 0.52))]),
);
/** The pole at the front of a ship, with a carrot for the monster, and a lantern at its back. x: the middle of the ship, bow, stern: its ends. */
const ends = (x: number, bow: number, stern: number, top: number): Prop[] => twice(
  prop('plain', TIMBER, x, 1.6, bow - 2.3, 0.28, 0.28, 4.4), prop('spot', CREAM, x, -0.6, bow - 4.3, 0.06, 2.2, 0.06), prop('cone', '#5fb83a', x, -0.7, bow - 4.3, 0.3, 0.5, 0.3), prop('taper', '#f0705a', x, -1.8, bow - 4.3, 0.3, 1.1, 0.3),
  ...[-3.6, 3.6].flatMap((k) => [prop('spot', TIMBER, x + k, top, stern + 0.2, 0.14, 1.5, 0.14), prop('plain', '#ffe9a0', x + k, top + 1.5, stern + 0.2, 0.3, 0.6, 0.3), prop('cone', YOLK, x + k, top + 2.1, stern + 0.2, 0.3, 0.3, 0.3)]),
);
/** The lift pads are blowholes of the monster, with lips. */
const blowholes = (version: number): Prop[] => arena('Walk the Plank', version).pads!.flatMap(({ x, y, z, w }) => [prop('ring', CANDY, x, y, z, w + 0.6, 0.34, w + 0.6), prop('ring', '#ff9ad0', x, y + 0.16, z, w + 0.4, 0.26, w + 0.4)]);
/** Fins that wait for the leftovers. */
const fins = (...at: [number, number][]): Prop[] => twice(...at.map(([x, z]) => prop('cone', '#5a6a80', x, -9.2, z, 0.3, 2.2, 1.7)));

/** A rope of floats across the pool, X is half as long. */
const lanes = (X: number, ...at: number[]): Prop[] => twice(...at.flatMap((z) => times(Math.round(X * 2 / 0.75), (i) => [prop('plain', i % 4 < 2 ? '#c8304a' : '#f0e8d4', (i + 0.5) * 0.75 - X, -1.5, z, 0.6, 0.11, 0.3)])));
/** Somebody has landed flat, and nobody was surprised. way: where the head is. */
const flat = (x: number, z: number, way: 1 | -1): Prop[] => {
  const at = (color: string, front: number, side: number, long: number, wide: number, up = 0.09): Prop => prop(wide > 1.2 ? 'ball' : 'bead', color, x + side, -1.52, z + way * front, wide, up, long);
  return twice(at('#cfc6f4', 0, 0, 4.6, 4.2, 0.075), at('#2c2444', -0.1, 0, 2, 1.6, 0.13), at('#2c2444', 1.05, 0, 0.95, 1, 0.13), at('#e8c81e', 1.6, 0, 0.5, 0.3, 0.13), ...[-1, 1].flatMap((s) => [at('#2c2444', 0.35, s * 1.05, 0.55, 1.3, 0.13), at('#e8c81e', -1.2, s * 0.45, 0.7, 0.45, 0.13), at('#cfc6f4', s * 1.9 * 0.6, s * 2.1, 0.7, 0.7, 0.1), at('#cfc6f4', -s * 2, s * 1.2, 0.5, 0.5, 0.1)]));
};

/** Things that belong to no box, by arena: in the small version or the only one, and in the large one. */
export const PROPS: Record<string, [Prop[], Prop[]?]> = {
  Occupied: [
    [...toilets('Occupied', 0), ...dryer(-13, 5.2), ...dryer(-13, -2.4)],
    [...toilets('Occupied', 1), ...dryer(-18, 6.2), ...dryer(-18, -1.4)],
  ],
  'Last Bus': [
    [...dashes(0, 13.5, 7), ...lane(-5, 13.6), ...stop(-9, -4.5), ...stop(-9, 13), ...zebra(-11.5, 0)],
    [...dashes(0, 17, 9), ...lane(-5, 17.3), ...lane(-12, 17.8), ...stop(-15.5, -4), ...stop(-15.5, 16), ...zebra(-18.5, 3)],
  ],
  'Dirty Dishes': [
    [...cutlery(-13, -7), ...cutlery(9.5, 10), ...drops(15.5, 6)],
    [...cutlery(-20, 9), ...cutlery(3, -11), ...drops(23, 2)],
  ],
  'Say Aaah': [jaws(34, 24), jaws(48, 32)],
  'Pop-up Book': [cuts()],
  Waffle: [
    [...crossings(0), ...syrup(0, -12, 'x'), ...syrup(-3, -9, 'z')],
    [...crossings(1), ...syrup(-3, -18, 'x'), ...syrup(-6, -15, 'z'), ...syrup(12, -3, 'z')],
  ],
  'Squeeze Box': [
    [...note(GOLD, -9, 4, -17.6, 1.2), ...note('#d8ccb0', 2, 7, -19, 1), ...note(RED, 12, 5, -17.6, 1.3)],
    [...note(GOLD, -13, 5, -19, 1.4), ...note('#d8ccb0', 1, 8, -21, 1.2), ...note(RED, 15, 6, -19, 1.5)],
  ],
  'Under the Bed': [springs(0), springs(1)],
  Baguette: [
    [...filling(-9.2, -0.4, 2.95, 3), ...filling(-16.3, -0.4, 2.95, 4.5), ...filling(1.4, 0.4, -3.05, 5), ...filling(-16.6, -0.4, -2.95, 3.6)],
    [...filling(-12.7, -0.4, 3.25, 3.8), ...filling(-21.7, -0.4, 3.25, 6), ...filling(-21.9, -0.4, -3.25, 5), ...filling(-3.25, 2.2, -12.4, 4.4, true), ...filling(3.25, 2.2, -12.6, 3.6, true), ...filling(-3.25, 2.2, 0.6, 7, true)],
  ],
  'The Archive': [
    [...carpet(0, 0, 37, 3.4), ...[-10.2, -3.4, 3.4, 10.2].flatMap((x) => track(x, -6.9, 8.2, 'x'))],
    [...carpet(0, 0, 51, 3.4), ...[-17.8, -11].flatMap((x) => [...track(x, -8.5, 11, 'x'), ...track(x, 8.5, 11, 'x')]), ...[-12.8, -6].flatMap((z) => [-3.9, 3.9].flatMap((x) => track(x, z, 4.4, 'z')))],
  ],
  Checkout: [
    [
      ...scanner(-1.6, -3.5, 5.2, 4), ...scanner(5.6, -10.3, 5.2, 4), ...rollers(17, -3.5, 4), ...rollers(17, -10.3, 4), ...receipt(4.6, 0), ...receipt(12.6, -6.9),
      ...twice(...lampAt(-8.5, -1.05, '#2fb050'), ...lampAt(-7, -5.85, '#d8263c'), ...lampAt(-7, 7.95, '#2fb050')),
    ],
    [
      ...[[-8.5, -3], [9.5, -3], [-11.5, -9], [9.5, -9], [-4.5, -15]].flatMap(([x, z]) => scanner(x, z, 5, 3.4)), ...[-3, -9, -15].flatMap((z) => rollers(23, z, 3.4)), ...receipt(4.6, 0), ...receipt(11, -6), ...receipt(-8, -12),
      ...twice(...lampAt(-15, -1, '#2fb050'), ...lampAt(-15, -5, '#d8263c'), ...lampAt(-15, 7, '#2fb050'), ...lampAt(-13, 11, '#d8263c')),
    ],
  ],
  'Bad Neighbours': [
    [...washing(7.4, 3, 6.3), ...washing(9.6, -2.4, 6.3), ...rug('#8a5ad0', -7.6, 0, 0.8, 2.6, 4), ...rug('#2f9a7a', -7.2, 4, -5.4, 2.8, 2.6)],
    [...washing(7.4, 3, 7.9), ...washing(11, -5, 7.9), ...washing(3.4, 12, 7.9), ...rug('#8a5ad0', -8.6, 0, -8, 2.6, 4), ...rug('#2f9a7a', -8.6, 4, 1.6, 2.6, 4)],
  ],
  Plughole: [
    [...drain(2.8, 3.2), ...stream(0, -10.5)],
    [...drain(3.6, 4.5), ...stream(-8, -13)],
  ],
  'Kitchen Scales': [chains(6.1, 8.5, 10.4, 9.8), chains(8.8, 11.6, 13.8, 15.2)],
  Hourglass: [[...frame(15, 12), ...grains(0)], [...frame(22, 15), ...twice(...grains(-4.2))]],
  'Sock Drawer': [
    twice(...flatSock(-14.6, 0, 9.4, 0, 1), ...flatSock(-10, 0, -1.6, 2, -1), ...flatSock(-10.6, 0, -13, 4, 1)),
    twice(...flatSock(-17.6, 0, -5.4, 0, 1), ...flatSock(-13.6, 0, 16, 2, -1), ...flatSock(-14.4, 0, -14, 4, 1), ...flatSock(0.6, 0, 9, 3, 1)),
  ],
  'Laundry Day': [lines('Laundry Day', 0), lines('Laundry Day', 1)],
  'Market Day': [[...stalls(), ...flags(-8)]],
  'The Carpet Is Lava': [room(0), room(1)],
  'Flamingo Crossing': [river(0, 17.3, 12.4, -7.2, 5, 13), river(1, 19.7, 14.6, -8, 6, 15.4)],
  'The Wave': [cornerFlags(14.2, 7.7), cornerFlags(21.1, 8.7)],
  'Stuck Again': [
    [...village(0), ...garland(-10.4, 4, -2.4, 1.5), ...garland(1.2, 4.6, -8.4, -3.2), ...lantern(-4.7, 13.6), ...lantern(-14.8, -2.7), ...lantern(-19, 11.4), ...lantern(-4.7, -13.6)],
    [...village(1), ...garland(-12, 4.2, -5.2, -0.6), ...garland(-11, 5.6, 8, 10.9), ...garland(1.4, 5, -10, -3.8), ...lantern(-5.3, 18.4), ...lantern(-24.6, 15), ...lantern(-24.6, -14.6), ...lantern(-5.3, -17), ...lantern(-18.2, -5)],
  ],
  'Who Ate the Middle?': [[...eaten(0), ...hamster(-30, 1)], [...eaten(1), ...hamster(-36, 1.2)]],
  'Flying Trapeze': [circus(14, 33, [-3.1, 3.1], [-20, 8]), circus(19, 38, [-7.2, 0, 7.2], [-26, 13])],
  'Walk the Plank': [
    [...blowholes(0), ...rig(-13.87, -2), ...undies(-18.2, 6.8, 0, 8), ...ends(-13, -17.4, 14, 2.4), ...fins([-5, 9.4], [-4.6, -9.6], [-3, 18])],
    [...blowholes(1), ...rig(-15.27, 5), ...rig(-15.27, -5), ...undies(-19.2, 6.8, 0, 8), ...ends(-14, -23.4, 20, 4.8), ...fins([-5.6, 10], [-5.2, -14], [-4, 24])],
  ],
  'Belly Flop': [
    [...lanes(9, 4.2, 9), ...flat(-1.4, 8, 1)],
    [...lanes(12, 6, 11.5), ...flat(-1, 9.4, 1)],
  ],
};

export const propsOf = ({ name, fits }: Arena): Prop[] => (PROPS[name] ?? [[]])[fits[0] > SMALL && PROPS[name]?.[1] ? 1 : 0]!;

/** The parts of a box around its own centre, or what reaches far beyond it or goes ahead of it. team: whose screen it is. */
export function partsOf(b: Box, team = 0, which: 'parts' | 'beyond' | 'ahead' = 'parts'): Prop[] {
  const { min, max, move } = b, w = max.x - min.x, h = max.y - min.y, d = max.z - min.z;
  const back = (move && (move.x || move.z) ? -(move.x || move.z) : min.x + max.x || min.z + max.z) > 0;
  const skin = b.skin && SKINS[(team && OTHER[b.skin]) || b.skin], parts = skin && (which === 'ahead' ? skin.ahead?.parts : skin[which]);
  return parts ? parts({ w, h, d }, b).map((p) => ({ ...(back ? turned(p) : p), y: p.y - h / 2 })) : [];
}

const lying = (geo: THREE.BufferGeometry, along?: 'x' | 'z'): THREE.BufferGeometry => (along === 'x' ? geo.rotateZ(Math.PI / 2) : along ? geo.rotateX(Math.PI / 2) : geo);
const UNIT: Record<Exclude<Prop['shape'], 'box' | 'soft'>, () => THREE.BufferGeometry> = {
  plain: () => new THREE.BoxGeometry(1, 1, 1),
  ball: () => new THREE.SphereGeometry(0.5, 16, 10),
  bead: () => new THREE.SphereGeometry(0.5, 10, 7),
  tube: () => new THREE.CylinderGeometry(0.5, 0.5, 1, 24),
  spot: () => new THREE.CylinderGeometry(0.5, 0.5, 1, 14),
  taper: () => new THREE.CylinderGeometry(0.3, 0.5, 1, 24),
  cone: () => new THREE.ConeGeometry(0.5, 1, 16),
  spike: () => new THREE.ConeGeometry(0.5, 1, 4, 1, true).rotateX(Math.PI),
  ring: () => new THREE.TorusGeometry(0.41, 0.09, 6, 28).rotateX(Math.PI / 2).scale(1, 1 / 0.18, 1),
};
/** Its shape, already in place. */
export function shapeOf({ shape, x, y, z, w, h, d, along }: Prop): THREE.BufferGeometry {
  const least = Math.min(w, h, d), geo = shape === 'box' ? block(w, h, d, 1, Math.min(0.06, least * 0.3)) : shape === 'soft' ? block(w, h, d, 2, least * 0.28) : sized(lying(UNIT[shape](), along).toNonIndexed().scale(w, h, d), w, h, d);
  return geo.translate(x, y + h / 2, z);
}
