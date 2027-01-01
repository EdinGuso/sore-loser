import { prop, twice, STEEL, CERAMIC, RED, INK, DUCK, CREAM, times, arena } from './kit.ts';
import type { Prop, Skin } from './kit.ts';

// Walk the Plank. Its rules are in src/sim/arenas/water.ts. Its picture has a file of its own, or water.ts beside it would be too long.

const PLUM = '#7a2a4a', TIMBER = '#74483c', LEMON = '#dcc658', LIME = '#7fce3e', MOSS = '#57a03c', PISTACHIO = '#e2efa0', CANDY = '#ff6ab8', LINEN = '#ddd2b8', YOLK = '#ffd94a';
/** Lines between the boards of a deck, and a band around it below its edge. */
const boards = ({ w, h, d }: Parameters<Skin['parts']>[0]): Prop[] => [
  ...times(Math.floor(w / 1.25), (i) => [prop('plain', '#86654f', (i + 0.5 - Math.floor(w / 1.25) / 2) * 1.25, h - 0.03, 0, 0.07, 0.045, d - 0.3)]), prop('box', YOLK, 0, h - 0.92, 0, w + 0.12, 0.16, d + 0.12),
];
/** A window with light in it, on the sides that look along x. */
const lit = (w: number, y: number, z: number, wide = 0.9, high = 0.9): Prop[] => [prop('plain', TIMBER, 0, y - 0.1, z, w + 0.1, high + 0.2, wide + 0.2), prop('plain', '#ffe9a0', 0, y, z, w + 0.16, high, wide), prop('plain', TIMBER, 0, y, z, w + 0.2, high, 0.08)];
const heart = (x: number, y: number, z: number, s: number): Prop[] => [...[-1, 1].map((k) => prop('bead', '#ff4f8a', x + k * 0.2 * s, y + 0.3 * s, z, 0.5 * s, 0.5 * s, 0.14)), prop('bead', '#ff4f8a', x, y, z, 0.5 * s, 0.6 * s, 0.14)];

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

export const PLANK_SKINS: Record<string, Skin> = {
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
};

export const PLANK_PROPS: Record<string, [Prop[], Prop[]?]> = {
  'Walk the Plank': [
    [...blowholes(0), ...rig(-13.87, -2), ...undies(-18.2, 6.8, 0, 8), ...ends(-13, -17.4, 14, 2.4), ...fins([-5, 9.4], [-4.6, -9.6], [-3, 18])],
    [...blowholes(1), ...rig(-15.27, 5), ...rig(-15.27, -5), ...undies(-19.2, 6.8, 0, 8), ...ends(-14, -23.4, 20, 4.8), ...fins([-5.6, 10], [-5.2, -14], [-4, 24])],
  ],
};
