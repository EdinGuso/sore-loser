// The things in the arenas on the street, in shops and wherever else people wait.
import type { Box } from '../../../sim/math.ts';
import { over } from '../../../sim/mechanics.ts';
import { prop, twice, DARK, PANE, WHITE, SIGN, GOLD, STEEL, CERAMIC, GREY, INK, CREAM, times, arena } from './kit.ts';
import type { Prop, Skin } from './kit.ts';

/** A tooth with the gum around its root. One of the upper jaw hangs from it. */
function tooth({ w, h, d }: Parameters<Skin['parts']>[0], { min }: Box, color: string): Prop[] {
  const hangs = min.y > 1, chews = Math.min(w, d) > 1.5 && !hangs;
  return [
    prop('soft', color, 0, 0, 0, w, chews ? h - 0.12 : h, d), prop('box', '#e0688a', 0, hangs ? 1.35 : -0.05, 0, w + 0.3, 0.5, d + 0.3),
    ...(chews ? [-1, 1].flatMap((x) => (d > 2 ? [-1, 1] : [0]).map((z) => prop('ball', color, x * w * 0.24, h - 0.36, z * d * 0.24, w * 0.46, 0.36, d * (z ? 0.46 : 0.85)))) : []),
  ];
}

const SNACKS = ['#7a35c8', '#2fa04a', '#e0408a', '#1f8a7a'], BODYWORK = '#b01230';
/** What is next to each other has different colours. */
const snack = ({ min }: Box): string => SNACKS[Math.round(Math.abs(min.x) * 0.9 + Math.abs(min.y) * 0.7 + (min.x > 0 ? 1 : 0)) % SNACKS.length];
/** The spring that pushes the snacks out. */
const coil = (w: number, d: number): Prop[] => [-0.24, 0.24].map((k) => prop('ring', STEEL, 0, -0.2, k * d, w + 0.5, w * 0.7, 0.14, 'z'));
const priceTag = (x: number, y: number, z: number, i: number, s: number): Prop[] => [prop('box', '#f4f4e0', x, y, z, 0.9, 0.4, 0.1), prop('box', INK, x - 0.08, y + 0.1, z + s * 0.04, i % 2 ? 0.42 : 0.26, 0.2, 0.06)];

const SNOW = '#d6ccc4', SUIT = '#d01c38', LIT = '#ffe27a', BRICK = '#9a3448', LOG = '#7a4a34';
/** Stuck Again: the houses of both teams have other colours, those in the middle are the same for both. */
const plaster = ({ min, max }: Box): string => { const mid = min.x + max.x; return mid > -8 && mid < 8 ? (max.y > 8 ? '#a8963a' : '#5a3a8a') : max.y > 6 ? (mid < 0 ? '#a83048' : '#2f7a4e') : mid < 0 ? '#7a4aa0' : '#8a7a2c'; };

const stop = (x: number, z: number): Prop[] => twice(prop('tube', DARK, x, 0, z, 0.25, 3.4, 0.25), prop('box', SIGN, x, 3.2, z, 0.2, 1.1, 1.5), prop('box', DARK, x, 3.6, z, 0.24, 0.3, 1.1));
/** White lines on the road from z to -z. */
const dashes = (x: number, z: number, many: number): Prop[] => times(many, (i) => [prop('box', WHITE, x, 0, (i / (many - 1) - 0.5) * 2 * z, 0.3, 0.05, (0.9 * z) / many)]);
/** Two lines beside the way of a bus. */
const lane = (x: number, z: number): Prop[] => twice(...[-1.95, 1.95].map((k) => prop('box', SIGN, x + k, 0, 0, 0.12, 0.04, 2 * z)));
const zebra = (x: number, z: number): Prop[] => twice(...times(4, (i) => [prop('box', WHITE, x, 0, z + (i - 1.5) * 1.5, 5, 0.05, 0.8)]));

/** A plate between two belts where the till reads the goods, with a red line of light. */
const scanner = (x: number, z: number, w: number, d: number): Prop[] => twice(prop('box', STEEL, x, -0.03, z, w - 0.1, 0.06, d - 0.1), prop('box', INK, x, -0.02, z, 1.5, 0.07, d - 1), prop('box', '#ff3048', x, -0.01, z, 0.14, 0.08, d - 1.2));
/** The rollers at both ends of a lane. */
const rollers = (x: number, z: number, d: number): Prop[] => twice(...[-1, 1].flatMap((s) => [prop('tube', INK, s * x, -0.62, z, 0.7, 0.6, d - 0.3, 'z'), prop('tube', STEEL, s * x, -0.42, z, 0.76, 0.2, d - 0.2, 'z')]));
/** A sign with the number of a till, on a pole beside it. */
const lampAt = (x: number, z: number, color: string): Prop[] => [prop('tube', GREY, x, 0, z, 0.2, 4.4, 0.2), prop('box', color, x, 4.2, z, 0.3, 1.2, 1.2), prop('box', '#fff8e0', x, 4.45, z, 0.3, 0.7, 0.24)];
/** A receipt that somebody dropped. */
const receipt = (x: number, z: number): Prop[] => twice(prop('box', '#f0ead8', x, -0.02, z, 3.4, 0.05, 1.1), ...times(6, (i) => [prop('box', INK, x + 1.3 - i * 0.45, -0.01, z - 0.1 * (i % 2), 0.12, 0.05, 0.8 - 0.2 * (i % 3))]));

/** The throat at the end of the first team, and the lips at the other one, for the daylight between them see pieces.ts. long, wide: size of the mouth. */
function jaws(long: number, wide: number): Prop[] {
  const back = -long / 2, front = long / 2, teeth = Math.floor(wide / 5.4);
  return [
    prop('ball', '#e85a7c', back, 1.4, 0, 0.3, 9.4, 15), prop('ball', '#4a0a20', back, 1.8, 0, 0.4, 8.4, 13.2), prop('ball', '#1c0410', back, 2.4, 0, 0.5, 6.4, 9),
    prop('ball', '#ff8fb0', back, 7.4, 0, 1.1, 3.2, 4.4), prop('tube', '#ff8fb0', back, 5.6, 0, 1.1, 3, 1.3), prop('ball', '#ff8fb0', back, 4.2, 0, 1.16, 2.4, 2),
    prop('ball', '#d8204a', front + 0.4, -1, 0, 1.9, 3.2, wide * 0.8), ...[-1, 1].map((s) => prop('ball', '#d8204a', front + 0.4, 8, s * wide * 0.19, 1.9, 3, wide * 0.46)),
    ...times(teeth, (i) => [prop('soft', '#f2e6c8', front, 6.9 + Math.abs(i - (teeth - 1) / 2) * 0.1, (i - (teeth - 1) / 2) * 2.3, 1, 2.6, 2.15)]),
  ];
}

/** Stuck Again: windows, doors and icicles on all houses, and what belongs to a fireplace. */
const village = (version: number): Prop[] => {
  const { boxes, pads } = arena('Stuck Again', version), homes = boxes.filter((b) => b.skin === 'home'), out: Prop[] = [];
  const shaft = (x: number, z: number): boolean => pads!.some((p) => Math.abs(x - p.x) < 2.8 && Math.abs(z - p.z) < 1.9), shut = (x: number, y: number, z: number): boolean => boxes.some((b) => over(b, x, z) && y > b.min.y && y < b.max.y);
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

export const TOWN_SKINS: Record<string, Skin> = {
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
  // Say Aaah
  flesh: { parts: () => [] }, palate: { parts: () => [] }, cheek: { parts: () => [] }, // see pieces.ts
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
  // What a doctor holds the tongue down with
  stick: { parts: ({ w, h, d }) => [prop('box', '#dcc894', 0, h - 0.04, 0, w - 0.9, 0.07, d - 0.9), ...[-0.9, -0.2, 0.6].map((x) => prop('box', '#b89c60', x, h - 0.03, 0, 0.06, 0.07, d - 2))] },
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
};

export const TOWN_PROPS: Record<string, [Prop[], Prop[]?]> = {
  'Last Bus': [
    [...dashes(0, 13.5, 7), ...lane(-5, 13.6), ...stop(-9, -4.5), ...stop(-9, 13), ...zebra(-11.5, 0)],
    [...dashes(0, 17, 9), ...lane(-5, 17.3), ...lane(-12, 17.8), ...stop(-15.5, -4), ...stop(-15.5, 16), ...zebra(-18.5, 3)],
  ],
  'Say Aaah': [jaws(34, 24), jaws(48, 32)],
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
  'Stuck Again': [
    [...village(0), ...garland(-10.4, 4, -2.4, 1.5), ...garland(1.2, 4.6, -8.4, -3.2), ...lantern(-4.7, 13.6), ...lantern(-14.8, -2.7), ...lantern(-19, 11.4), ...lantern(-4.7, -13.6)],
    [...village(1), ...garland(-12, 4.2, -5.2, -0.6), ...garland(-11, 5.6, 8, 10.9), ...garland(1.4, 5, -10, -3.8), ...lantern(-5.3, 18.4), ...lantern(-24.6, 15), ...lantern(-24.6, -14.6), ...lantern(-5.3, -17), ...lantern(-18.2, -5)],
  ],
};
