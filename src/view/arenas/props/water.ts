// The things in the arenas with water. Those of Walk the Plank are in plank.ts.
import { prop, twice, WHITE, STEEL, RED, GREY, INK, DUCK, times, arena } from './kit.ts';
import type { Prop, Skin } from './kit.ts';

const PINK = '#f0509c', LILY = '#3a9a4a';
/** A flat block with round corners, for leaves. */
const plate = (color: string, w: number, h: number, d: number, r = 0.7): Prop[] => [prop('box', color, 0, 0, 0, w - 2 * r, h, d), prop('box', color, 0, 0, 0, w, h - 0.01, d - 2 * r), ...[-1, 1].flatMap((x) => [-1, 1].map((z) => prop('spot', color, x * (w / 2 - r), 0, z * (d / 2 - r), 2 * r, h, 2 * r)))];

/** Belly Flop: every height has its colour, on the signs, on the platforms and on the boards. */
const HEIGHTS: Record<number, string> = { 3: '#14707a', 6: '#b8306a', 9: '#6a34c0' }, STRIPE = '#f0e8d4';
/** Digits, three wide and five high, from above. */
const DIGITS: Record<number, string> = { 0: '111101101101111', 1: '010110010010111', 3: '111001111001111', 6: '111100111101111', 9: '111101111001111' };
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
/** The border of the drain, given by half its size, and the water that runs out of a tap. */
const drain = (x: number, z: number): Prop[] => twice(prop('box', STEEL, -x - 0.3, 0, 0, 0.5, 0.06, 2 * z), prop('box', STEEL, 0, 0, -z - 0.3, 2 * x + 1.1, 0.06, 0.5));
const stream = (x: number, z: number): Prop[] => twice(prop('tube', '#bff0e2', x, 0, z, 0.3, 3.5, 0.3), prop('ring', '#bff0e2', x, 0, z, 1.6, 0.06, 1.6));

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

/** A rope of floats across the pool, X is half as long. */
const lanes = (X: number, ...at: number[]): Prop[] => twice(...at.flatMap((z) => times(Math.round(X * 2 / 0.75), (i) => [prop('plain', i % 4 < 2 ? '#c8304a' : '#f0e8d4', (i + 0.5) * 0.75 - X, -1.5, z, 0.6, 0.11, 0.3)])));
/** Somebody has landed flat, and nobody was surprised. way: where the head is. */
const flat = (x: number, z: number, way: 1 | -1): Prop[] => {
  const at = (color: string, front: number, side: number, long: number, wide: number, up = 0.09): Prop => prop(wide > 1.2 ? 'ball' : 'bead', color, x + side, -1.52, z + way * front, wide, up, long);
  return twice(at('#cfc6f4', 0, 0, 4.6, 4.2, 0.075), at('#2c2444', -0.1, 0, 2, 1.6, 0.13), at('#2c2444', 1.05, 0, 0.95, 1, 0.13), at('#e8c81e', 1.6, 0, 0.5, 0.3, 0.13), ...[-1, 1].flatMap((s) => [at('#2c2444', 0.35, s * 1.05, 0.55, 1.3, 0.13), at('#e8c81e', -1.2, s * 0.45, 0.7, 0.45, 0.13), at('#cfc6f4', s * 1.9 * 0.6, s * 2.1, 0.7, 0.7, 0.1), at('#cfc6f4', -s * 2, s * 1.2, 0.5, 0.5, 0.1)]));
};

export const WATER_SKINS: Record<string, Skin> = {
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

export const WATER_PROPS: Record<string, [Prop[], Prop[]?]> = {
  Plughole: [
    [...drain(2.8, 3.2), ...stream(0, -10.5)],
    [...drain(3.6, 4.5), ...stream(-8, -13)],
  ],
  'Flamingo Crossing': [river(0, 17.3, 12.4, -7.2, 5, 13), river(1, 19.7, 14.6, -8, 6, 15.4)],
  'Belly Flop': [
    [...lanes(9, 4.2, 9), ...flat(-1.4, 8, 1)],
    [...lanes(12, 6, 11.5), ...flat(-1, 9.4, 1)],
  ],
};
