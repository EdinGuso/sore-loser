// The things in the arenas at home.
import { SHEETS } from '../../../sim/config.ts';
import type { Box } from '../../../sim/math.ts';
import { prop, twice, IVORY, GOLD, STEEL, CERAMIC, RED, MAROON, MIRROR, YELLOW, GREY, INK, CREAM, WOOD, BOOKS, times, around, plain, arena } from './kit.ts';
import type { Prop, Skin } from './kit.ts';

/** The colours of the storeys of Going Up, from below. */
const storeyOf = (y: number): number => Math.round(y / 5.25), wallpaper = (y: number): string => ['#c83a68', '#58a838', '#8a5ae0'][storeyOf(y)], tapestry = (y: number): string => ['#d88aa0', '#a8cc80', '#b49ae0'][storeyOf(y)];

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

/** The Carpet Is Lava: furniture in two colours, for its sides and its top. Below, its dark foot is left free: the lava shines on it. */
const COUCH = '#5a2ea0', LILAC = '#a878e0', GREEN = '#1f7a4a', LEAFY = '#52b070', OAKEN = '#5e4034', HONEY = '#b8a484', PILLOWS = ['#e8509a', '#b8d83a', '#3fa85a'];
const dressed = (color: string, top: string, { w, h, d }: Parameters<Skin['parts']>[0], foot = 2.6): Prop[] => [prop('box', color, 0, foot, 0, w, h - foot - 0.5, d), prop('box', top, 0, h - 0.3, 0, w + 0.02, 0.32, d + 0.02)];
/** On which side of a box the middle of the arena is, along z, in the places of its parts. */
const inward = ({ min, max }: Box): number => -Math.sign(min.z + max.z) * ((min.x + max.x || min.z + max.z) > 0 ? -1 : 1);

/** Each lift pad becomes the bowl of a toilet, with a seat around the glowing water. */
const toilets = (name: string, version: number): Prop[] => arena(name, version).pads!.flatMap(({ x, z, w }) => [
  prop('tube', CERAMIC, x, 0, z, w + 0.24, 0.16, w + 0.24), prop('ring', CERAMIC, x, 0.12, z, w + 0.5, 0.24, w + 0.5), prop('ring', '#ffffff', x, 0.3, z, w + 0.6, 0.12, w + 0.6),
]);
/** Blows people along the belt below it. */
const dryer = (x: number, z: number): Prop[] => twice(prop('box', GREY, x + 0.25, 1.7, z, 0.5, 0.9, 1.1), prop('tube', INK, x + 0.3, 1.5, z, 0.4, 0.24, 0.4), prop('ball', RED, x + 0.5, 2.2, z, 0.14, 0.14, 0.14));

/** Bad Neighbours: washing on a line across the street. */
const washing = (y: number, z: number, long: number): Prop[] => [
  prop('box', CREAM, 0, y, z, long, 0.06, 0.06),
  ...[[-1.9, '#e8407a'], [1.7, '#8a5ad0']].flatMap(([x, c]) => [prop('box', c as string, x as number, y - 1.35, z, 0.9, 1.35, 0.14), prop('box', c as string, x as number, y - 0.5, z, 1.6, 0.45, 0.14)]),
  // Underpants with dots
  prop('box', CERAMIC, 0, y - 0.55, z, 1.3, 0.55, 0.14), ...[-0.38, 0.38].map((x) => prop('box', CERAMIC, x, y - 0.95, z, 0.52, 0.45, 0.14)), ...[[-0.4, 0.35], [0.05, 0.2], [0.42, 0.4], [-0.35, 0.8], [0.38, 0.82]].map(([x, low]) => prop('ball', '#e8407a', x, y - low - 0.1, z, 0.2, 0.2, 0.2)),
];
const rug = (color: string, x: number, y: number, z: number, w: number, d: number): Prop[] => twice(prop('box', color, x, y - 0.02, z, w, 0.04, d), prop('box', CREAM, x, y - 0.01, z, w - 0.7, 0.045, d - 0.7), prop('box', color, x, y, z, w - 1.1, 0.045, d - 1.1));

/** Each lift pad is a spring of the mattress. */
const springs = (version: number): Prop[] => arena('Under the Bed', version).pads!.flatMap(({ x, y, z, w }) => [0.06, 0.32].map((up) => prop('ring', STEEL, x, y + up, z, w + 0.1, 0.12, w + 0.1)));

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

export const HOME_SKINS: Record<string, Skin> = {
  // Occupied
  wall: { parts: () => [] }, // see pieces.ts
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
  hedge: { instead: true, parts: ({ w, h, d }) => times(4, (i) => [prop('ball', i % 2 ? '#3f8a34' : '#4f9f3e', 0, -0.1, (i - 1.5) * (d - 1.1) / 3, w * 1.25, h + 0.1, 1.3)]) },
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
  lift: { parts: ({ w, h, d }) => [-1, 1].flatMap((x) => [-1, 1].map((z) => prop('box', GOLD, x * (w / 2 - 0.3), h, z * (d / 2 - 0.3), 0.3, 0.08, 0.3))) }, // where its cables end, see cables in pieces.ts
  pit: { parts: () => [] }, // the plate in the shaft, drawn like a platform that moves
  winch: { instead: true, parts: ({ w, h, d }) => [prop('box', GOLD, 0, 0, 0, w, h, d), ...(w > 3 ? [prop('tube', INK, 0, -0.38, 0, 1.4, 1.2, 1.2, 'x')] : [])] },
  crate: { instead: true, parts: ({ w, h, d }) => [prop('box', '#b89a6a', 0, 0, 0, w, h, d), prop('box', RED, 0, 0, 0, 0.3, h + 0.02, d + 0.04), prop('box', IVORY, 0.7, h - 0.01, 0.2, 0.7, 0.04, 0.5)] },
  bed: { instead: true, parts: ({ w, h, d }) => [prop('box', '#7a4a2a', 0, 0, 0, w, h * 0.45, d), prop('box', IVORY, 0, h * 0.4, 0, w - 0.1, h * 0.45, d - 0.1), prop('box', '#8a5ae0', 0, h * 0.42, d * 0.14, w + 0.04, h * 0.5, d * 0.7), prop('box', '#ffffff', 0, h * 0.82, -d * 0.36, w * 0.75, h * 0.18, 0.8)] },
  plant: { instead: true, parts: ({ w, h }) => [prop('taper', '#a83a5a', 0, 0, 0, w * 0.8, 0.8, w * 0.8), ...[[0, 0.55, 0, 1], [0.3, 1.1, 0.2, 0.7], [-0.3, 1, -0.2, 0.75], [0.1, 1.5, -0.2, 0.6]].map(([x, y, z, s]) => prop('ball', '#4aa83a', x, y, z, w * s, (h - 1.5) * 1.02, w * s))] },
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
};

export const HOME_PROPS: Record<string, [Prop[], Prop[]?]> = {
  Occupied: [
    [...toilets('Occupied', 0), ...dryer(-13, 5.2), ...dryer(-13, -2.4)],
    [...toilets('Occupied', 1), ...dryer(-18, 6.2), ...dryer(-18, -1.4)],
  ],
  'Under the Bed': [springs(0), springs(1)],
  'Bad Neighbours': [
    [...washing(7.4, 3, 6.3), ...washing(9.6, -2.4, 6.3), ...rug('#8a5ad0', -7.6, 0, 0.8, 2.6, 4), ...rug('#2f9a7a', -7.2, 4, -5.4, 2.8, 2.6)],
    [...washing(7.4, 3, 7.9), ...washing(11, -5, 7.9), ...washing(3.4, 12, 7.9), ...rug('#8a5ad0', -8.6, 0, -8, 2.6, 4), ...rug('#2f9a7a', -8.6, 4, 1.6, 2.6, 4)],
  ],
  'Sock Drawer': [
    twice(...flatSock(-14.6, 0, 9.4, 0, 1), ...flatSock(-10, 0, -1.6, 2, -1), ...flatSock(-10.6, 0, -13, 4, 1)),
    twice(...flatSock(-17.6, 0, -5.4, 0, 1), ...flatSock(-13.6, 0, 16, 2, -1), ...flatSock(-14.4, 0, -14, 4, 1), ...flatSock(0.6, 0, 9, 3, 1)),
  ],
  'Laundry Day': [lines('Laundry Day', 0), lines('Laundry Day', 1)],
  'The Carpet Is Lava': [room(0), room(1)],
};
