// The things in the arenas of toys, games and books.
import type { Box } from '../../../sim/math.ts';
import { prop, twice, DARK, IVORY, GOLD, STEEL, CERAMIC, INK, CREAM, WOOD, BOOKS, times, around, arena } from './kit.ts';
import type { Prop, Skin } from './kit.ts';

/** Ivory on the side of the first team, black on the other. */
const side = ({ min, max }: Box): string => ((min.x + max.x || min.z + max.z) < 0 ? IVORY : '#3a2a5a');

const STONE = '#9a7ed0', PAPER = '#dccca4', SEA = '#1f6a5a', FOAM = '#b8dccc', BOAT = '#a82850', WHALE = '#6a3fc0';
/** A block cut out of paper, with a pale rim around its top. */
const cut = (color: string, { w, h, d }: Parameters<Skin['parts']>[0]): Prop[] => [prop('box', color, 0, 0, 0, w, h - 0.02, d), prop('box', PAPER, 0, h - 0.16, 0, w + 0.08, 0.16, d + 0.08), prop('box', color, 0, h - 0.1, 0, w - 0.24, 0.12, d - 0.24)];

/** On the floor under a shelf that slides along x or z: its two rails. x, z: the middle of its way. */
const track = (x: number, z: number, long: number, along: 'x' | 'z'): Prop[] => twice(...[-1, 1].map((s) => (along === 'x' ? prop('box', STEEL, x, 0, z + s * (long / 2 - 0.8), 4.4, 0.04, 0.16) : prop('box', STEEL, x + s * (long / 2 - 0.8), 0, z, 0.16, 0.04, 4.4))));
const carpet = (x: number, z: number, w: number, d: number): Prop[] => [prop('box', GOLD, x, -0.02, z, w, 0.035, d), prop('box', '#8a2038', x, -0.01, z, w - 0.4, 0.04, d - 0.4)];

/** Pop-up Book: along the edges of everything that folds, so that one sees where the next thing comes up. */
function cuts(): Prop[] {
  const folds = arena('Pop-up Book').boxes.filter((b) => b.move), feet = folds.filter((b) => Math.abs(Math.max(b.min.y, b.min.y + b.move!.y)) < 0.01);
  return feet.flatMap(({ min, max }) => {
    const x = (min.x + max.x) / 2, z = (min.z + max.z) / 2, w = max.x - min.x, d = max.z - min.z;
    return [-1, 1].flatMap((s) => [prop('box', PAPER, x + s * (w / 2 + 0.08), 0, z, 0.1, 0.03, d + 0.26), prop('box', PAPER, x, 0, z + s * (d / 2 + 0.08), w + 0.26, 0.03, 0.1)]);
  }).filter((p) => !folds.some(({ min, max }) => p.x + p.w / 2 > min.x && p.x - p.w / 2 < max.x && p.z + p.d / 2 > min.z && p.z - p.d / 2 < max.z));
}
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

export const TOYS_SKINS: Record<string, Skin> = {
  // Doll Shop
  doll: { instead: true, parts: () => [] }, // drawn with the players, see dolls.ts
  gift: { parts: ({ w, h, d }) => [prop('box', CERAMIC, 0, 0.02, 0, w + 0.05, h + 0.02, 0.4), prop('box', CERAMIC, 0, 0.02, 0, 0.4, h + 0.02, d + 0.05), ...[-1, 1].map((s) => prop('ball', CERAMIC, s * 0.24, h + 0.01, 0, 0.5, 0.12, 0.34))] },
  stage: { parts: ({ w, h, d }) => [prop('box', '#e8559a', 0, h - 0.03, 0, w - 1.6, 0.06, d - 1.6)] },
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
  // Hourglass
  bulb: { parts: () => [] }, // see clear in arena.ts
  waist: { // from outside one sees that the glass is narrow in the middle
    instead: true,
    parts: ({ w, h, d }) => [prop('box', '#c8b888', 0, 0, 0, w, 0.8, d), w < d ? prop('box', '#e8dca8', w / 2 - 0.34, 0, 0, 0.6, h, d) : prop('box', '#e8dca8', 0, 0, d / 2 - 0.34, w, h, 0.6)],
  },
};

export const TOYS_PROPS: Record<string, [Prop[], Prop[]?]> = {
  'Pop-up Book': [cuts()],
  'The Archive': [
    [...carpet(0, 0, 37, 3.4), ...[-10.2, -3.4, 3.4, 10.2].flatMap((x) => track(x, -6.9, 8.2, 'x'))],
    [...carpet(0, 0, 51, 3.4), ...[-17.8, -11].flatMap((x) => [...track(x, -8.5, 11, 'x'), ...track(x, 8.5, 11, 'x')]), ...[-12.8, -6].flatMap((z) => [-3.9, 3.9].flatMap((x) => track(x, z, 4.4, 'z')))],
  ],
  Hourglass: [[...frame(15, 12), ...grains(0)], [...frame(22, 15), ...twice(...grains(-4.2))]],
};
