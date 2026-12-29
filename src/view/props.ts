import * as THREE from 'three';
import { ARENAS, layouts, SMALL } from '../sim/arenas.ts';
import type { Arena } from '../sim/arenas.ts';
import type { Box } from '../sim/math.ts';
import { block, sized } from './surfaces.ts';

/*
 * What is only drawn in an arena. The rules know nothing about it, so it must never look like something to stand on or to
 * hide behind when nothing is there: see tests/props.test.ts. Everything is dull, only real blocks and platforms have edges of light.
 */

/** x, z: its middle. y: its lowest point. along: for what lies on its side. taper: narrower at the top. ring: lies flat. */
export interface Prop {
  shape: 'box' | 'ball' | 'tube' | 'taper' | 'cone' | 'ring'; color: string;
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
const CERAMIC = '#efe9d6', RED = '#c8243a', MAROON = '#8e1830', MIRROR = '#a8e8c8', YELLOW = '#f2dc30', GREY = '#8c90a0', INK = '#30303c', DUCK = '#f6ea30', DENT = '#c4b84a';
const times = <T>(n: number, one: (i: number) => T[]): T[] => Array.from({ length: n }, (_, i) => one(i)).flat();
/** Ivory on the side of the first team, black on the other. */
const side = ({ min, max }: Box): string => ((min.x + max.x || min.z + max.z) < 0 ? IVORY : '#3a2a5a');

/** Both pans of one scale have the colour of its beam. */
const scale = ({ min, max }: Box): string => (min.z + max.z < 0 ? '#d02848' : '#3fb060');

/** The colours of the storeys of Going Up, from below. */
const storeyOf = (y: number): number => Math.round(y / 5.25), wallpaper = (y: number): string => ['#c83a68', '#58a838', '#8a5ae0'][storeyOf(y)], tapestry = (y: number): string => ['#d88aa0', '#a8cc80', '#b49ae0'][storeyOf(y)];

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
  // Plughole
  enamel: { parts: ({ w, h, d }) => [prop('box', '#d8dcc8', 0, 0, 0, w + 0.06, h - 0.45, d + 0.06)] },
  duck: {
    instead: true,
    parts: ({ w, h, d }) => [
      prop('box', DUCK, 0, 0.1, 0, w, h - 0.1, d), prop('tube', DUCK, 0, 0, 0, w + 0.5, h - 0.25, d + 0.5), prop('box', '#fff28a', 0, h - 0.03, 0, w - 0.7, 0.05, d - 0.7),
      ...[-1, 1].map((s) => prop('ball', '#d8c820', -0.7, 0.35, s * (d / 2), 2.2, 0.7, 0.5)), prop('cone', DUCK, -w / 2 + 0.1, h - 0.5, 0, 0.9, 0.7, 1),
    ],
  },
  beak: {
    instead: true,
    parts: ({ w, h, d }) => [
      prop('ball', DUCK, 0, 0, 0, w + 0.2, h, d + 0.2), prop('ball', RED, w / 2 + 0.05, h * 0.36, 0, 0.7, 0.34, 0.9), ...[-1, 1].map((s) => prop('ball', INK, w * 0.36, h * 0.62, s * 0.5, 0.3, 0.34, 0.3)),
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
    parts: ({ w, h, d }) => [prop('box', '#8a5ab8', 0, 0, 0, w, 0.8, d), w < d ? prop('box', '#c49ae8', w / 2 - 0.3, 0, 0, 0.6, h, d) : prop('box', '#c49ae8', 0, 0, d / 2 - 0.3, w, h, 0.6)],
  },
  // Going Up
  carpet: { parts: ({ w, h, d }, b) => [prop('box', tapestry(b.max.y), 0, h - 0.03, 0, w - 1.6, 0.05, d - 1.6)] },
  // Its other side gets the same windows and stripes.
  paper: {
    instead: true,
    parts: ({ w, h, d }, b) => [
      prop('box', wallpaper(b.min.y), 0, 0, 0, w, h, d), prop('box', IVORY, 0, 0, 0, w + 0.08, 0.3, d), prop('box', IVORY, 0, h - 0.24, 0, w + 0.08, 0.24, d),
      ...(h > 3 ? times(Math.floor(d / 2.6), (i) => { const z = ((i + 0.5) / Math.floor(d / 2.6) - 0.5) * d; return [prop('box', IVORY, 0, 1.4, z, w + 0.06, 1.7, 1.5), prop('box', '#ffe890', 0, 1.52, z, w + 0.1, 1.46, 1.26), prop('box', IVORY, 0, 1.4, z, w + 0.12, 1.7, 0.1)]; }) : []),
    ],
  },
  winch: { instead: true, parts: ({ w, h, d }) => [prop('box', GOLD, 0, 0, 0, w, h, d), ...(w > 3 ? [prop('tube', INK, 0, -0.38, 0, 1.4, 1.2, 1.2, 'x')] : [])] },
  parcel: { instead: true, parts: ({ w, h, d }) => [prop('box', '#b89a6a', 0, 0, 0, w, h, d), prop('box', RED, 0, 0, 0, 0.3, h + 0.02, d + 0.04), prop('box', IVORY, 0.7, h - 0.01, 0.2, 0.7, 0.04, 0.5)] },
  sofa: {
    instead: true,
    parts: ({ w, h, d }) => {
      const thin = w < d, long = Math.max(w, d), deep = Math.min(w, d), at = (color: string, a: number, y: number, b: number, l: number, high: number, wide: number): Prop => (thin ? prop('box', color, b, y, a, wide, high, l) : prop('box', color, a, y, b, l, high, wide));
      return [at('#c02a78', 0, 0, 0, long, h * 0.55, deep), at('#a01f62', 0, 0, -deep * 0.3, long, h, deep * 0.4), ...[-1, 1].map((s) => at('#a01f62', s * (long / 2 - 0.25), 0, 0, 0.5, h * 0.8, deep)), ...[-1, 1].map((s) => at('#e85aa4', s * long * 0.2, h * 0.55, deep * 0.18, long * 0.32, 0.18, deep * 0.55))];
    },
  },
  fridge: { instead: true, parts: ({ w, h, d }) => [prop('box', '#d8dcc8', 0, 0, 0, w, h, d), prop('box', GREY, 0, h * 0.62, 0, w + 0.03, 0.06, d + 0.03), ...[0.3, 0.68].map((y) => prop('box', INK, w / 2, h * y, -d * 0.3, 0.12, 0.5, 0.1)), prop('box', RED, w / 2, h * 0.8, 0.2, 0.06, 0.2, 0.2)] },
  bed: { instead: true, parts: ({ w, h, d }) => [prop('box', '#7a4a2a', 0, 0, 0, w, h * 0.45, d), prop('box', IVORY, 0, h * 0.4, 0, w - 0.1, h * 0.45, d - 0.1), prop('box', '#8a5ae0', 0, h * 0.42, d * 0.14, w + 0.04, h * 0.5, d * 0.7), prop('box', '#ffffff', 0, h * 0.82, -d * 0.36, w * 0.75, h * 0.18, 0.8)] },
  plant: { instead: true, parts: ({ w, h }) => [prop('taper', '#a83a5a', 0, 0, 0, w * 0.8, 0.8, w * 0.8), ...[[0, 0.55, 0, 1], [0.3, 1.1, 0.2, 0.7], [-0.3, 1, -0.2, 0.75], [0.1, 1.5, -0.2, 0.6]].map(([x, y, z, s]) => prop('ball', '#4aa83a', x, y, z, w * s, (h - 1.5) * 1.02, w * s))] },
  // Cheese: round dents all over
  gouda: {
    parts: ({ w, h, d }) => {
      const at = (long: number, one: (a: number, y: number, s: number) => Prop): Prop[] => times(Math.round(long / 2.6), (i) => { const s = [1.5, 0.8, 1.15, 0.6][i % 4]; return [one(((i + 0.5) / Math.round(long / 2.6) - 0.5) * (long - 0.6), 0.5 + ((i * 1.9 + long) % (h - s - 0.8)), s)]; });
      return [...at(d, (a, y, s) => prop('tube', DENT, 0, y, a, w + 0.05, s, s, 'x')), ...at(w, (a, y, s) => prop('tube', DENT, a, y, 0, s, s, d + 0.05, 'z'))];
    },
  },
  // Its underside is cheese too, it is the ceiling of a tunnel.
  slice: { parts: ({ w, h, d }) => [prop('box', '#fffab0', 0, -0.03, 0, w - 0.1, 0.4, d - 0.1), ...times(Math.round((w * d) / 14), (i) => { const s = [1.7, 0.8, 1.2][i % 3]; return [prop('tube', i % 2 ? '#b8b254' : '#aca648', (((i * 0.618 + 0.3) % 1) - 0.5) * (w - s - 0.8), h - 0.02, (((i * 0.383 + 0.2) % 1) - 0.5) * (d - s - 0.8), s, 0.03, s)]; })] },
  board: { parts: ({ w, h, d }) => [prop('box', '#b89c8c', 0, 0.05, 0, w + 0.08, h - 0.03, d + 0.08), ...times(9, (i) => [prop('box', '#a08474', 0, h, ((i + 0.5) / 9 - 0.5) * d, w - 1, 0.03, 0.12)])] },
  mouse: {
    instead: true,
    parts: ({ w, h, d }) => [
      prop('ball', '#a8a0b8', 0, 0, 0.1, w, h, d), prop('cone', '#a8a0b8', 0, 0.15, -d / 2, 0.6, 0.6, 0.6), prop('ball', '#e87898', 0, 0.3, -d / 2 - 0.2, 0.22, 0.22, 0.22),
      ...[-1, 1].flatMap((s) => [prop('ball', '#e8a0b8', s * 0.4, h - 0.35, -0.3, 0.55, 0.6, 0.2), prop('ball', INK, s * 0.26, 0.62, -d / 2 + 0.1, 0.16, 0.16, 0.16)]),
    ],
  },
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

/** The border of the drain, given by half its size, and the water that runs out of a tap. */
const drain = (x: number, z: number): Prop[] => twice(prop('box', STEEL, -x - 0.3, 0, 0, 0.5, 0.06, 2 * z + 1.1), prop('box', STEEL, 0, 0, -z - 0.3, 2 * x + 0.2, 0.06, 0.5));
const stream = (x: number, z: number): Prop[] => twice(prop('tube', '#bff0e2', x, 0, z, 0.3, 3.5, 0.3), prop('ring', '#bff0e2', x, 0, z, 1.6, 0.06, 1.6));
/** What the pans hang on, given like in scales: a rod at every corner, and a bar from two of them to the beam. */
const chains = (at: number, x: number, w: number, d: number): Prop[] => twice(...[-at, at].flatMap((z) => [-1, 1].flatMap((s) => [
  ...[-1, 1].flatMap((k) => [prop('tube', STEEL, -x + s * (w / 2 + 0.12), 0, z + k * (d / 2 + 0.12), 0.09, 12.2, 0.09), prop('box', STEEL, -x + s * (w / 2 + 0.12), 12.1, z + k * (d / 4 + 0.32), 0.26, 0.26, d / 2 - 0.2)]),
])));
const WOOD = '#6e3440';
/** The wooden frame of the hourglass, far away from the glass. w, d: half of its rooms. */
const frame = (w: number, d: number): Prop[] => [
  prop('box', WOOD, 0, -5.6, 0, 2 * w + 14, 1.6, 2 * d + 14),
  ...twice(...[-1, 1].flatMap((s) => [prop('tube', WOOD, -w - 5.2, -4, s * (d + 5.2), 1.1, 21.4, 1.1), prop('ball', WOOD, -w - 5.2, 4, s * (d + 5.2), 1.15, 3, 1.15)]), prop('box', WOOD, 0, 17.2, -d - 5.2, 2 * w + 12, 0.5, 0.5), prop('box', WOOD, -w - 5.2, 17.2, 0, 0.5, 0.5, 2 * d + 9.4)),
];
/** Sand that falls through the hole. */
const grains = (x: number): Prop[] => [prop('tube', '#dcb0ff', x, 3, 0, 0.12, 11.2, 0.12), ...times(50, (i) => [prop('ball', i % 3 ? '#dcb0ff' : '#fff0ff', x + Math.sin(i * 2.4) * (0.1 + (i % 5) * 0.06), 3 + i * 0.22, Math.cos(i * 4.1) * (0.1 + (i % 4) * 0.07), 0.12 + (i % 3) * 0.06, 0.2, 0.12 + (i % 3) * 0.06)])];
/** Four cables at the corners of the lift, which has half this size. */
const cables = (x: number, z: number): Prop[] => twice(...[-1, 1].map((s) => prop('tube', INK, -x - 0.13, 0, s * (z - 0.6), 0.1, 16.6, 0.1)));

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
  Baguette: [
    [...filling(-9.2, -0.4, 2.95, 3), ...filling(-16.3, -0.4, 2.95, 4.5), ...filling(1.4, 0.4, -3.05, 5), ...filling(-16.6, -0.4, -2.95, 3.6)],
    [...filling(-12.7, -0.4, 3.25, 3.8), ...filling(-21.7, -0.4, 3.25, 6), ...filling(-21.9, -0.4, -3.25, 5), ...filling(-3.25, 2.2, -12.4, 4.4, true), ...filling(3.25, 2.2, -12.6, 3.6, true), ...filling(-3.25, 2.2, 0.6, 7, true)],
  ],
  Plughole: [
    [...drain(2.8, 3.5), ...stream(0, -9.5)],
    [...drain(3.6, 4.5), ...stream(-8, -12.5)],
  ],
  'Kitchen Scales': [chains(6.1, 8.5, 10.4, 9.8), chains(8.8, 11.6, 13.8, 15.2)],
  Hourglass: [[...frame(15, 12), ...grains(0)], [...frame(22, 15), ...twice(...grains(-4.2))]],
  'Going Up': [cables(4, 4.3), cables(5, 5.5)],
};

export const propsOf = ({ name, fits }: Arena): Prop[] => (PROPS[name] ?? [[]])[fits[0] > SMALL && PROPS[name]?.[1] ? 1 : 0]!;

/** The parts of a box around its own centre. */
export function partsOf(b: Box): Prop[] {
  const { min, max, move } = b, w = max.x - min.x, h = max.y - min.y, d = max.z - min.z;
  const back = (move && (move.x || move.z) ? -(move.x || move.z) : min.x + max.x || min.z + max.z) > 0;
  return b.skin ? SKINS[b.skin].parts({ w, h, d }, b).map((p) => ({ ...(back ? turned(p) : p), y: p.y - h / 2 })) : [];
}

const lying = (geo: THREE.BufferGeometry, along?: 'x' | 'z'): THREE.BufferGeometry => (along === 'x' ? geo.rotateZ(Math.PI / 2) : along ? geo.rotateX(Math.PI / 2) : geo);
const UNIT: Record<Exclude<Prop['shape'], 'box'>, () => THREE.BufferGeometry> = {
  ball: () => new THREE.SphereGeometry(0.5, 16, 10),
  tube: () => new THREE.CylinderGeometry(0.5, 0.5, 1, 24),
  taper: () => new THREE.CylinderGeometry(0.3, 0.5, 1, 24),
  cone: () => new THREE.ConeGeometry(0.5, 1, 16),
  ring: () => new THREE.TorusGeometry(0.41, 0.09, 6, 28).rotateX(Math.PI / 2).scale(1, 1 / 0.18, 1),
};
/** Its shape, already in place. */
export function shapeOf({ shape, x, y, z, w, h, d, along }: Prop): THREE.BufferGeometry {
  const geo = shape === 'box' ? block(w, h, d, 1, Math.min(0.06, Math.min(w, h, d) * 0.3)) : sized(lying(UNIT[shape](), along).toNonIndexed().scale(w, h, d), w, h, d);
  return geo.translate(x, y + h / 2, z);
}
