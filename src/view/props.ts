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
const CERAMIC = '#efe9d6', RED = '#c8243a', MAROON = '#8e1830', MIRROR = '#a8e8c8', YELLOW = '#f2dc30', GREY = '#8c90a0', INK = '#30303c';
const SYRUP = '#2c62a0';
const times = <T>(n: number, one: (i: number) => T[]): T[] => Array.from({ length: n }, (_, i) => one(i)).flat();
/** Ivory on the side of the first team, black on the other. */
const side = ({ min, max }: Box): string => ((min.x + max.x || min.z + max.z) < 0 ? IVORY : '#3a2a5a');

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
    parts: ({ w, h }) => [prop('tube', '#c81a4a', 0, 0, 0, w * 0.8, h - 0.1, w * 0.8), ...[[0, 0.94], [0.36, 0.94], [0.72, 0.72]].flatMap(([y, wide], k) => times(6, (i) => [prop('ball', '#d8245a', Math.cos((i + k / 2) * 1.0472) * w * wide * 0.4, y * h, Math.sin((i + k / 2) * 1.0472) * w * wide * 0.4, 0.8, 0.52, 0.8)]))],
  },
  cream: {
    instead: true,
    parts: ({ w, h }) => [prop('ball', '#d8cebc', 0, -0.15, 0, w * 1.12, 0.95, w * 1.12), prop('ball', '#d8cebc', 0, 0.4, 0, w * 0.86, 0.8, w * 0.86), prop('ball', '#d8cebc', 0, 0.8, 0, w * 0.58, 0.7, w * 0.58), prop('ball', '#d8245a', 0, h - 0.45, 0, 0.6, 0.55, 0.6)],
  },
  // Under the Bed
  carpet: { parts: ({ w, h, d }) => [[1, '#c890b0'], [1.8, '#a86a90'], [3, '#c890b0'], [3.4, '#a86a90']].map(([in_, color], k) => prop('box', color as string, 0, h - 0.04, 0, w - 2 * (in_ as number), 0.05 + k * 0.01, d - 2 * (in_ as number))) },
  // A white sheet, and one blanket over all pieces around the middle
  mattress: {
    parts: ({ w, h, d }, { min, max }) => {
      const mid = -Math.abs(min.x + max.x) / 2, on = (from: number, to: number, color: string, y: number): Prop[] => {
        const a = Math.max(-w / 2, from - mid), b = Math.min(w / 2, to - mid);
        return b - a > 0.05 ? [prop('box', color, (a + b) / 2, h - 0.03, 0, b - a - 0.01, y, d - 0.01)] : [];
      };
      return [prop('box', '#c8bca8', 0, h - 0.03, 0, w - 0.1, 0.05, d - 0.02), ...on(-6.8, 6.8, '#2a9a8a', 0.07), ...[-1, 1].flatMap((s) => on(s * 5.4 - 0.4, s * 5.4 + 0.4, '#e8d44a', 0.08))];
    },
  },
  board: { instead: true, parts: ({ w, h, d }) => [prop('box', '#7a3a2a', 0, 0, 0, w * 0.7, h - 0.2, d), prop('box', '#94503a', 0, h - 0.4, 0, w, 0.4, d + 0.1), prop('box', '#94503a', 0, 0, 0, w, 0.4, d), ...times(Math.floor(d / 2.6), (i) => [prop('box', '#94503a', 0, 0.3, (i - (Math.floor(d / 2.6) - 1) / 2) * 2.6, w * 0.9, h - 0.6, 0.5)])] },
  leg: { instead: true, parts: ({ w, h, d }) => [prop('box', '#7a3a2a', 0, 0, 0, w, h, d), prop('box', '#94503a', 0, 0, 0, w + 0.2, 0.4, d + 0.2)] },
  sole: { instead: true, parts: ({ w, h, d }) => [prop('box', '#c83058', 0, 0, 0, w, h * 0.6, d), prop('box', '#d8ccc0', 0, h * 0.5, 0, w - 0.1, h * 0.5, d - 0.1)] },
  toes: { instead: true, parts: ({ w, h, d }) => [prop('box', '#c83058', 0.1, 0, 0, w - 0.2, h * 0.6, d), prop('tube', '#c83058', 0, h * 0.1, 0, w, h * 0.9, d, 'x'), prop('tube', '#d8ccc0', -w / 2 + 0.1, h * 0.05, 0, 0.4, h * 0.95, d, 'x'), prop('ball', '#e8d44a', 0.2, h - 0.25, 0, 0.6, 0.5, 0.6)] },
  // Dust, with ears and eyes
  bunny: {
    instead: true,
    parts: ({ w, h }) => [
      prop('ball', '#8a8298', 0, -0.15, 0, w * 1.12, h + 0.1, w * 1.12), ...times(5, (i) => [prop('ball', '#9a92a8', Math.cos(i * 1.2566 + 0.6) * 0.6, 0.1 + (i % 2) * 0.4, Math.sin(i * 1.2566 + 0.6) * 0.6, 1, 0.8, 1)]),
      ...[-1, 1].flatMap((s) => [prop('ball', '#9a92a8', 0, h - 0.45, s * 0.36, 0.3, 0.8, 0.4), prop('ball', '#ffffff', w * 0.46, h * 0.5, s * 0.3, 0.3, 0.42, 0.4), prop('ball', INK, w * 0.53, h * 0.55, s * 0.3, 0.16, 0.2, 0.2)]),
    ],
  },
  toys: { parts: ({ w, h, d }) => [prop('box', '#e8d44a', 0, h - 0.5, 0, w + 0.12, 0.3, d + 0.12), ...[-1, 1].map((s) => prop('box', '#e8d44a', 0, 0.02, s * d * 0.3, w + 0.08, h - 0.3, 0.3))] },
  nightstand: { parts: ({ w, h, d }) => [0.4, 2].flatMap((y) => [-1, 1].flatMap((s) => [prop('box', '#94503a', (s * w) / 2, y, 0, 0.12, 1.2, d - 0.8), prop('ball', GOLD, (s * w) / 2, y + 0.5, 0, 0.4, 0.3, 0.3)])).concat(prop('box', '#94503a', 0, h - 0.03, 0, w - 0.2, 0.05, d - 0.2)) },
  lamp: { instead: true, parts: ({ w, h }) => [prop('tube', GOLD, 0, 0, 0, w * 0.8, 0.2, w * 0.8), prop('tube', GOLD, 0, 0.1, 0, w * 0.4, h - 1, w * 0.4), prop('taper', '#ffe8b0', 0, h - 1.3, 0, w * 1.1, 1.3, w * 1.1)] },
  // Squeeze Box: red ridges with golden corners, and between them the steps of the folds, light and dark in turn
  ridge: { parts: ({ w, h, d }) => [prop('box', '#c01a3a', 0, h - 0.03, 0, w - 0.06, 0.05, d - 0.06), ...[-1, 1].map((s) => prop('box', GOLD, 0, h - 0.45, s * (d / 2 - 0.25), w + 0.06, 0.5, 0.56))] },
  fold: { instead: true, parts: ({ w, h, d }, { max }) => [prop('box', Math.round((1.55 - max.y) / 0.28) % 2 ? '#d8ccb0' : '#8e1830', 0, 0, 0, w, h, d)] },
  // White keys, and the red frame around them
  keys: {
    parts: ({ w, h, d }) => { const n = Math.round(d / 1.7); return [prop('box', INK, 0, h - 0.03, 0, w - 0.1, 0.04, d - 0.1), ...times(n, (i) => [prop('box', '#d8d0bc', 0.45, h - 0.02, (i - (n - 1) / 2) * (d / n), w - 1.1, 0.06, d / n - 0.12)]), prop('box', '#c01a3a', 0.35 - w / 2, h - 0.02, 0, 0.6, 0.06, d - 0.1), ...[-1, 1].map((s) => prop('box', GOLD, 0, h - 0.5, s * (d / 2 - 0.2), w + 0.06, 0.4, 0.46))]; },
  },
  sharp: { instead: true, parts: ({ w, h, d }) => [prop('box', INK, 0, 0, 0, w, h, d), prop('box', '#4a4a60', 0, h - 0.02, 0, w - 0.3, 0.05, d - 0.3)] },
  grille: { instead: true, parts: ({ w, h, d }) => [prop('box', '#c01a3a', 0, 0, 0, w * 0.7, h, d), prop('box', GOLD, 0, h - 0.2, 0, w, 0.2, d), prop('box', GOLD, 0, 0, 0, w, 0.2, d), ...times(Math.round(d / 0.6), (i) => [prop('box', GOLD, 0, 0.1, (i - (Math.round(d / 0.6) - 1) / 2) * 0.6, w * 0.95, h - 0.2, 0.16)])] },
  knob: { instead: true, parts: ({ w, h, d }) => [prop('box', GOLD, 0, 0, 0, w, h, d), prop('box', '#7a1a8c', 0, 0.25, 0, w + 0.08, h - 0.5, d - 0.5)] },
  metronome: { instead: true, parts: ({ w, h }) => [prop('box', '#7a3a2a', 0, 0, 0, w, 0.5, w), prop('taper', '#94503a', 0, 0.4, 0, w, h - 0.5, w), prop('box', GOLD, 0, 0.7, 0, 0.14, h - 0.9, w * 0.8), prop('ball', GOLD, 0, h - 0.5, 0, 0.6, 0.5, 0.6)] },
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

/** Blueberry syrup that runs over an edge of the waffle and down on both sides. x, z: the middle of that edge. */
const syrup = (x: number, z: number, along: 'x' | 'z'): Prop[] => {
  const one = (shape: 'box' | 'ball', a: number, out: number, y: number, w: number, h: number, d: number): Prop => (along === 'x' ? prop(shape, SYRUP, x + a, y, z + out, w, h, d) : prop(shape, SYRUP, x + out, y, z + a, d, h, w));
  return twice(one('box', 0, 0, 2.05, 3.2, 0.41, 1.7), ...[-1, 1].flatMap((s) => [[-1.1, 1.1, 0.9], [0.05, 0.4, 1], [1.15, 1.5, 0.8]].map(([a, y, w]) => one('ball', a, s * 0.8, y, w, 2.3 - y, 0.2))));
};
/** A square where two edges of the waffle cross. */
const crossings = (version: number): Prop[] => {
  const edges = layouts(ARENAS.find((a) => a.name === 'Waffle')!)[version].boxes.filter((b) => b.kind === 'floor' && b.max.y === 2.4), wide = ({ min, max }: Box): boolean => max.x - min.x > max.z - min.z;
  return edges.filter(wide).flatMap((a) => edges.flatMap((b) => {
    const x = (b.min.x + b.max.x) / 2, z = (a.min.z + a.max.z) / 2;
    return !wide(b) && x > a.min.x && x < a.max.x && z > b.min.z && z < b.max.z ? [prop('box', '#86683c', x, 2.38, z, 1.56, 0.05, 1.56)] : [];
  }));
};

/** Each lift pad is a spring of the mattress. */
const springs = (version: number): Prop[] => layouts(ARENAS.find((a) => a.name === 'Under the Bed')!)[version].pads!.flatMap(({ x, y, z, w }) => [0, 0.18, 0.36].map((up) => prop('ring', STEEL, x, y + up, z, w + 0.1, 0.1, w + 0.1)));

/** Music in the air. s: how large. */
const note = (color: string, x: number, y: number, z: number, s: number): Prop[] => twice(prop('ball', color, x, y, z, 1.6 * s, 1.1 * s, 1.1 * s), prop('box', color, x + 0.7 * s, y + 0.5 * s, z, 0.25 * s, 3.4 * s, 0.25 * s), prop('box', color, x + 1.2 * s, y + 3.3 * s, z, 1.2 * s, 0.6 * s, 0.25 * s));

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
