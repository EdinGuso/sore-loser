// The things in the arenas of food and dishes.
import type { Box } from '../../../sim/math.ts';
import { over } from '../../../sim/mechanics.ts';
import { prop, twice, DARK, STEEL, CERAMIC, RED, INK, times, arena } from './kit.ts';
import type { Prop, Skin } from './kit.ts';

const SYRUP = '#2c62a0';
/** Both pans of one scale have the colour of its beam. */
const scale = ({ min, max }: Box): string => (min.z + max.z < 0 ? '#d02848' : '#3fb060');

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

const ICING = '#d2c6b0', SPONGE = ['#58b45c', '#d8d23e', '#dc4a90', '#9a6cd8', '#dc4a90'];
/** The layers of a birthday cake up to its top, with cream between them. From above, so that what is hidden costs no time: this takes a quarter off a picture. */
const sponge = ({ w, h, d }: Parameters<Skin['parts']>[0]): Prop[] => times(Math.round(h / 1.9), (i) => [prop('plain', ICING, 0, i * 1.9 + 1.65, 0, w - 0.02, 0.24, d - 0.02), prop('plain', SPONGE[i], 0, i * 1.9, 0, w + 0.02, 1.66, d + 0.02)]).reverse();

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
/** What the pans hang on, given like in scales: a rod at every corner, and a bar from two of them to the beam. */
const chains = (at: number, x: number, w: number, d: number): Prop[] => twice(...[-at, at].flatMap((z) => [-1, 1].flatMap((s) => [
  ...[-1, 1].flatMap((k) => [prop('tube', STEEL, -x + s * (w / 2 + 0.12), 0, z + k * (d / 2 + 0.12), 0.09, 12.2, 0.09), prop('box', STEEL, -x + s * (w / 2 + 0.12), 12.1, z + k * (d / 4 + 0.32), 0.26, 0.26, d / 2 - 0.2)]),
])));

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

/** Who Ate the Middle?: icing that runs down outside, the marks of teeth around everything that was eaten, and coloured sugar. */
const eaten = (version: number): Prop[] => {
  const { boxes, pads } = arena('Who Ate the Middle?', version), pieces = boxes.filter((b) => b.skin === 'layers'), plate = boxes[0].max;
  const out = pads!.flatMap(({ x, y, z, w }) => [prop('ring', ICING, x, y, z, w + 0.6, 0.34, w + 0.6)]);
  const top = (x: number, z: number): number => pieces.find((b) => over(b, x, z))?.max.y ?? (Math.abs(x) < plate.x && Math.abs(z) < plate.z ? plate.y : -9);
  let n = 0;
  for (let x = 2 - plate.x; x < plate.x; x += 4) for (let z = 2 - plate.z; z < plate.z; z += 4) {
    const y = top(x, z), layer = Math.round((y - plate.y) / 1.9), high = layer === 4, color = high ? SPONGE[3] : ['#48984c', '#bcb42c', '#be3678'][layer - 1];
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

export const KITCHEN_SKINS: Record<string, Skin> = {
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
};

export const KITCHEN_PROPS: Record<string, [Prop[], Prop[]?]> = {
  'Dirty Dishes': [
    [...cutlery(-13, -7), ...cutlery(9.5, 10), ...drops(15.5, 6)],
    [...cutlery(-20, 9), ...cutlery(3, -11), ...drops(23, 2)],
  ],
  Waffle: [
    [...crossings(0), ...syrup(0, -12, 'x'), ...syrup(-3, -9, 'z')],
    [...crossings(1), ...syrup(-3, -18, 'x'), ...syrup(-6, -15, 'z'), ...syrup(12, -3, 'z')],
  ],
  Baguette: [
    [...filling(-9.2, -0.4, 2.95, 3), ...filling(-16.3, -0.4, 2.95, 4.5), ...filling(1.4, 0.4, -3.05, 5), ...filling(-16.6, -0.4, -2.95, 3.6)],
    [...filling(-12.7, -0.4, 3.25, 3.8), ...filling(-21.7, -0.4, 3.25, 6), ...filling(-21.9, -0.4, -3.25, 5), ...filling(-3.25, 2.2, -12.4, 4.4, true), ...filling(3.25, 2.2, -12.6, 3.6, true), ...filling(-3.25, 2.2, 0.6, 7, true)],
  ],
  'Kitchen Scales': [chains(6.1, 8.5, 10.4, 9.8), chains(8.8, 11.6, 13.8, 15.2)],
  'Who Ate the Middle?': [[...eaten(0), ...hamster(-30, 1)], [...eaten(1), ...hamster(-36, 1.2)]],
};
