import * as THREE from 'three';
import { ARENAS, layouts, SMALL } from '../sim/arenas.ts';
import type { Arena } from '../sim/arenas.ts';
import type { Box } from '../sim/math.ts';
import { block, sized } from './surfaces.ts';

/*
 * What is only drawn in an arena. The rules know nothing about it, so it must never look like something to stand on or to
 * hide behind when nothing is there: see tests/props.test.ts. Everything is dull, only real blocks and platforms have edges of light.
 */

/** x, z: its middle. y: its lowest point. along: for what lies on its side. taper: narrower at the top. ring: lies flat. soft: a box with round edges. */
export interface Prop {
  shape: 'box' | 'soft' | 'ball' | 'tube' | 'taper' | 'cone' | 'ring'; color: string;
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
}
const DARK = '#2a2c3a', PANE = '#dff0e8', WHITE = '#b9b3a2', IVORY = '#e2d6b6', SIGN = '#ffe84a', GOLD = '#ffe23d', STEEL = '#a8a8b8';
const CERAMIC = '#efe9d6', RED = '#c8243a', MAROON = '#8e1830', MIRROR = '#a8e8c8', YELLOW = '#f2dc30', GREY = '#8c90a0', INK = '#30303c';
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
  hull: { instead: true, parts: (s) => [...cut(BOAT, s), prop('box', PAPER, 0, 0.5, 0, s.w, 0.16, s.d + 0.06), prop('box', '#c8a868', 0, s.h, 0, s.w - 0.6, 0.02, s.d - 0.6), ...times(3, (i) => [prop('tube', PAPER, (i - 1) * 1.7, 0.75, 0, 0.6, 0.6, s.d + 0.08, 'z'), prop('tube', '#3a1430', (i - 1) * 1.7, 0.85, 0, 0.4, 0.4, s.d + 0.12, 'z')])] },
  bow: { instead: true, parts: (s) => cut(BOAT, s) },
  sail: { instead: true, parts: (s) => [...cut(PAPER, s), ...[0.45, 1.45, 2.45].map((y) => prop('box', '#c8304a', 0, y, 0, s.w - 0.02, 0.45, s.d + 0.04))] },
  mast: { instead: true, parts: ({ w, h, d }) => [prop('box', '#5a3020', 0, 0, 0, w, h, d)] },
  whale: { instead: true, parts: (s) => [prop('soft', WHALE, 0, 0, 0, s.w, s.h, s.d), prop('soft', '#c8b8e8', 0.1, 0, 0, s.w - 0.1, 0.5, s.d + 0.06), ...[-1, 1].flatMap((k) => [prop('ball', PAPER, s.w / 2 - 0.7, 1, (k * s.d) / 2, 0.5, 0.5, 0.16), prop('ball', '#20103a', s.w / 2 - 0.6, 1.05, (k * s.d) / 2, 0.24, 0.3, 0.24), prop('box', PAPER, s.w / 2 - 0.9, 0.7, (k * s.d) / 2, 1.5, 0.12, 0.08)]), prop('ball', FOAM, 0.2, s.h - 0.1, 0, 0.8, 0.45, 0.8)] },
  tail: { instead: true, parts: (s) => [prop('soft', WHALE, 0, 0, 0, s.w, s.h - 0.1, s.d - 0.3), prop('soft', '#8a5fe0', 0, s.h - 0.7, 0, s.w + 0.1, 0.7, s.d + 0.5)] },
  // What a doctor holds the tongue down with
  stick: { parts: ({ w, h, d }) => [prop('box', '#dcc894', 0, h - 0.04, 0, w - 0.9, 0.07, d - 0.9), ...[-0.9, -0.2, 0.6].map((x) => prop('box', '#b89c60', x, h - 0.03, 0, 0.06, 0.07, d - 2))] },
};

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
const toilets = (name: string, version: number): Prop[] => layouts(ARENAS.find((a) => a.name === name)!)[version].pads!.flatMap(({ x, z, w }) => [
  prop('tube', CERAMIC, x, 0, z, w + 0.24, 0.16, w + 0.24), prop('ring', CERAMIC, x, 0.12, z, w + 0.5, 0.24, w + 0.5), prop('ring', '#ffffff', x, 0.3, z, w + 0.6, 0.12, w + 0.6),
]);
/** Blows people along the belt below it. */
const dryer = (x: number, z: number): Prop[] => twice(prop('box', GREY, x + 0.25, 1.7, z, 0.5, 0.9, 1.1), prop('tube', INK, x + 0.3, 1.5, z, 0.4, 0.24, 0.4), prop('ball', RED, x + 0.5, 2.2, z, 0.14, 0.14, 0.14));

/** Pop-up Book: along the edges of everything that folds, so that one sees where the next thing comes up. */
function cuts(): Prop[] {
  const folds = ARENAS.find((a) => a.name === 'Pop-up Book')!.boxes.filter((b) => b.move), feet = folds.filter((b) => Math.abs(Math.max(b.min.y, b.min.y + b.move!.y)) < 0.01);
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
  Baguette: [
    [...filling(-9.2, -0.4, 2.95, 3), ...filling(-16.3, -0.4, 2.95, 4.5), ...filling(1.4, 0.4, -3.05, 5), ...filling(-16.6, -0.4, -2.95, 3.6)],
    [...filling(-12.7, -0.4, 3.25, 3.8), ...filling(-21.7, -0.4, 3.25, 6), ...filling(-21.9, -0.4, -3.25, 5), ...filling(-3.25, 2.2, -12.4, 4.4, true), ...filling(3.25, 2.2, -12.6, 3.6, true), ...filling(-3.25, 2.2, 0.6, 7, true)],
  ],
};

export const propsOf = ({ name, fits }: Arena): Prop[] => (PROPS[name] ?? [[]])[fits[0] > SMALL && PROPS[name]?.[1] ? 1 : 0]!;

/** The parts of a box around its own centre. */
export function partsOf(b: Box): Prop[] {
  const { min, max, move } = b, w = max.x - min.x, h = max.y - min.y, d = max.z - min.z;
  const back = (move && (move.x || move.z) ? -(move.x || move.z) : min.x + max.x || min.z + max.z) > 0;
  return b.skin ? SKINS[b.skin].parts({ w, h, d }, b).map((p) => ({ ...(back ? turned(p) : p), y: p.y - h / 2 })) : [];
}

const lying = (geo: THREE.BufferGeometry, along?: 'x' | 'z'): THREE.BufferGeometry => (along === 'x' ? geo.rotateZ(Math.PI / 2) : along ? geo.rotateX(Math.PI / 2) : geo);
const UNIT: Record<Exclude<Prop['shape'], 'box' | 'soft'>, () => THREE.BufferGeometry> = {
  ball: () => new THREE.SphereGeometry(0.5, 16, 10),
  tube: () => new THREE.CylinderGeometry(0.5, 0.5, 1, 24),
  taper: () => new THREE.CylinderGeometry(0.3, 0.5, 1, 24),
  cone: () => new THREE.ConeGeometry(0.5, 1, 16),
  ring: () => new THREE.TorusGeometry(0.41, 0.09, 6, 28).rotateX(Math.PI / 2).scale(1, 1 / 0.18, 1),
};
/** Its shape, already in place. */
export function shapeOf({ shape, x, y, z, w, h, d, along }: Prop): THREE.BufferGeometry {
  const least = Math.min(w, h, d), geo = shape === 'box' ? block(w, h, d, 1, Math.min(0.06, least * 0.3)) : shape === 'soft' ? block(w, h, d, 2, least * 0.28) : sized(lying(UNIT[shape](), along).toNonIndexed().scale(w, h, d), w, h, d);
  return geo.translate(x, y + h / 2, z);
}
