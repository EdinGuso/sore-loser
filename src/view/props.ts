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
const times = <T>(n: number, one: (i: number) => T[]): T[] => Array.from({ length: n }, (_, i) => one(i)).flat();
/** Ivory on the side of the first team, black on the other. */
const side = ({ min, max }: Box): string => ((min.x + max.x || min.z + max.z) < 0 ? IVORY : '#3a2a5a');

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
    prop('box', '#d8ccd4', 0, h - 0.03, 0, w, 0.04, d),
    ...xs.map(([x, wide]) => prop('box', '#d6a6b8', x, h - 0.03, 0, wide, 0.05, d)), ...zs.map(([z, deep]) => prop('box', '#d6a6b8', 0, h - 0.03, z, w, 0.05, deep)),
    ...xs.flatMap(([x, wide]) => zs.map(([z, deep]) => prop('box', '#c47c96', x, h - 0.03, z, wide, 0.06, deep))),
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
  knife: { parts: ({ w, h, d }) => [prop('box', STEEL, w * 0.14, h - 0.2, 0, w * 0.72, 0.22, d + 0.02), prop('box', '#6d44b8', -w * 0.36, h - 0.22, 0, w * 0.28, 0.25, d + 0.04), ...[-0.44, -0.3].map((k) => prop('ball', CERAMIC, w * k, h - 0.04, 0, 0.3, 0.1, 0.3))] },
};
/** For the second team, the numbers change their colours. */
const OTHER: Record<string, string> = { first: 'second', second: 'first' };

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
};

export const propsOf = ({ name, fits }: Arena): Prop[] => (PROPS[name] ?? [[]])[fits[0] > SMALL && PROPS[name]?.[1] ? 1 : 0]!;

/** The parts of a box around its own centre. team: whose screen it is. */
export function partsOf(b: Box, team = 0): Prop[] {
  const { min, max, move } = b, w = max.x - min.x, h = max.y - min.y, d = max.z - min.z;
  const back = (move && (move.x || move.z) ? -(move.x || move.z) : min.x + max.x || min.z + max.z) > 0;
  return b.skin ? SKINS[(team && OTHER[b.skin]) || b.skin].parts({ w, h, d }, b).map((p) => ({ ...(back ? turned(p) : p), y: p.y - h / 2 })) : [];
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
