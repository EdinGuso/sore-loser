// The things in the arenas of sports, music and the circus.
import type { Box } from '../../../sim/math.ts';
import { prop, twice, DARK, IVORY, GOLD, RED, INK, times, around, plain } from './kit.ts';
import type { Prop, Skin } from './kit.ts';

/** A platform with a top of another colour. */
const painted = (color: string): Skin['parts'] => ({ w, h, d }) => [prop('box', color, 0, h - 0.3, 0, w + 0.02, 0.32, d + 0.02)];

/** The Wave. The fans of one stand cheer for one club, those of the other stand for another. */
const CLUBS = [['#a8205a', '#e0cc90'], ['#4a2c8c', '#b0c868']], TONES = ['#f0d8c4', '#6a4636', '#c4a898', '#4c3430', '#ecccb4'], HATS = ['#d8cc8c', '#cfc6cc', '#d8a2bc', '#a8c878', '#dcc8a0'], BLACK = '#1c1428';
/** Who sits there. front: which way of the part looks at the pitch. ball: where the ball is, seen from the front. */
function fanAt({ min, max }: Box): { shirt: string; scarf: string; skin: string; hat: string; kind: number; front: 1 | -1; ball: number } {
  const x = min.x + max.x, z = min.z + max.z, turn = (x || z) > 0, n = Math.round(Math.abs(x) / 4.6) + (x > 0 ? 3 : 0) + (z > 0 ? 7 : 0) + (Math.abs(z) > 23 || max.y > 4 ? 1 : 0), [shirt, scarf] = CLUBS[z < 0 ? 0 : 1];
  return { shirt, scarf, skin: TONES[(n * 3) % 5], hat: HATS[(n * 2) % 5], kind: n % 6, front: z < 0 !== turn ? 1 : -1, ball: Math.sign(turn ? x : -x) };
}
/** From the lap to the shoulders, h high. */
function torso(b: Box, w: number, h: number, d: number, grumpy = false): Prop[] {
  const { shirt, scarf, front } = fanAt(b), f = (front * d) / 2;
  return grumpy
    ? [prop('box', '#5c5662', 0, 0, 0, w, h, d), ...[-1, 1].map((s) => prop('plain', '#77707e', s * 0.45, h - 0.85 + s * 0.12, f + front * 0.08, 1.9, 0.36, 0.3))]
    : [prop('box', shirt, 0, 0, 0, w, h, d), prop('plain', scarf, 0, h - 0.36, 0, 2.62, 0.3, d + 0.1), prop('plain', scarf, 0.6, h - 1.5, f + front * 0.03, 0.5, 1.2, 0.12)];
}
/** A head with a flat hat, from y up. */
function face(b: Box, y: number, w: number, d: number, grumpy = false): Prop[] {
  const { skin: tone, hat, scarf, kind, front, ball } = fanAt(b), at = (color: string, x: number, up: number, out: number, wide: number, high: number, deep = 0.2): Prop => prop('plain', color, x, y + up, front * (d / 2 + out), wide, high, deep);
  const shadow = tone === TONES[1] || tone === TONES[3] ? '#a87060' : '#b88070', lash = grumpy ? 0.24 : 0;
  return [
    prop('box', tone, 0, y, 0, w - 0.1, 1.5, d - 0.1), prop('box', hat, 0, y + 1.42, 0, w, 0.38, d),
    ...[-1, 1].flatMap((s) => [at('#ffffff', s * 0.52, 0.72, 0, 0.62, 0.56), at(BLACK, s * 0.52 + (kind === 3 && !grumpy ? s * -0.16 : ball * 0.14), 0.78, 0.08, 0.26, 0.3), ...(grumpy ? [at(tone, s * 0.52, 0.72 + 0.56 - lash, 0.1, 0.7, 0.3, 0.16)] : [])]),
    prop('bead', shadow, 0, y + 0.5, front * (d / 2), 0.4, 0.38, 0.4),
    ...(grumpy ? [at('#3a2430', 0, 1.14, 0.12, 1.7, 0.18, 0.24), at('#7a1c34', 0, 0.26, 0, 0.8, 0.12), ...[-1, 1].map((s) => at('#7a1c34', s * 0.46, 0.14, 0, 0.14, 0.2))]
      : [at('#7a1430', 0, 0.08, 0, kind === 1 ? 0.5 : 1, 0.42), at('#ffffff', 0, 0.4, 0.02, kind === 1 ? 0.3 : 0.8, 0.1), at('#f07898', 0, 0.08, 0.02, 0.44, 0.14)]),
    ...(grumpy ? [] : [
      () => [prop('box', hat, 0, y + 1.42, front * (d / 2 + 0.1), 1.9, 0.14, 0.5)], // a cap
      () => [-1, 1].map((s) => prop('bead', shadow, s * (w / 2), y + 0.4, 0, 0.5, 0.8, 0.6)), // ears
      () => [at('#4a2c30', 0, 0.5, 0.04, 1.3, 0.2, 0.3)], // a moustache
      () => [-1, 1].map((s) => at(scarf, s * 0.88, 0.2, -0.04, 0.34, 0.36)), // painted cheeks, and a squint
      () => [...[-1, 1].map((s) => at(BLACK, s * 0.52, 0.62, -0.05, 0.84, 0.76)), at(BLACK, 0, 0.94, 0, 0.4, 0.12)], // glasses
      () => [prop('box', '#5a3a30', 0, y - 0.1, front * (d / 2 - 0.1), w - 0.5, 0.22, 0.5)], // a beard
    ][kind]()),
  ];
}
/** Both arms up, from the shoulders at height y. */
const arms = (b: Box, y: number): Prop[] => { const { shirt, skin: tone, front } = fanAt(b); return [-1, 1].flatMap((s) => [prop('plain', shirt, s * 1.44, y - 1.7, front * 0.7, 0.42, 1.3, 0.5), prop('plain', tone, s * 1.44, y - 0.4, front * 0.7, 0.5, 0.5, 0.56)]); };
/** One of the players before a free kick, from the side of the ball: he is afraid, and holds his hands where it hurts most. */
function kicker(z: number, w: number, h: number, wide: number, i: number): Prop[] {
  const tone = TONES[(i * 2) % 5], f = w / 2, on = (color: string, y: number, dz: number, high: number, deep: number, out = 0.02): Prop => prop('plain', color, f + out, y, z + dz, 0.16, high, deep);
  return [
    ...[-1, 1].flatMap((s) => [prop('box', tone, 0, 0.7, z + s * 0.62, w - 0.1, 1, 0.9), prop('box', '#f4f0e4', 0, 0, z + s * 0.62, w, 0.75, 0.96)]),
    prop('box', '#3a2a5c', 0, 1.45, z, w, 0.85, wide - 0.1), prop('box', '#ecdc50', 0, 2.25, z, w, 1.45, wide - 0.04), prop('box', tone, 0, 3.7, z, w - 0.08, h - 4.05, wide - 0.5), prop('box', HATS[(i * 3) % 5], 0, h - 0.4, z, w, 0.4, wide - 0.4),
    ...[-1, 1].flatMap((s) => [on('#ecdc50', 1.75, s * 0.86, 1.3, 0.4, 0.1), on('#ffffff', 4.35, s * 0.42, 0.5, 0.5), on(BLACK, 4.42, s * 0.42, 0.24, 0.2, 0.08)]), prop('soft', tone, f + 0.14, 1.5, z, 0.42, 0.52, 1),
    on('#7a1430', 3.85, 0, 0.3, 0.36), prop('plain', '#3a2a5c', -f - 0.02, 2.45, z - 0.3, 0.1, 1, 0.24), prop('plain', '#3a2a5c', -f - 0.02, 2.45, z + 0.3, 0.1, 1, 0.24), // number 11, all of them
  ];
}

const BONE = '#d8ccaa', FALLS = '#c8183c', GLOVE = '#cfc8dc', PIPS = ['#d02848', '#2f8a4a', '#7a3ad0', '#c03a90', '#8a6a10', '#1f7a7a', '#a01a3a'];
/** Where the pips of 1 to 6 are, from the middle of a square. */
const DOTS: [number, number][][] = [[[0, 0]], [[-1, -1], [1, 1]], [[-1, -1], [0, 0], [1, 1]], [[-1, -1], [1, 1], [-1, 1], [1, -1]], [[-1, -1], [1, 1], [-1, 1], [1, -1], [0, 0]], [[-1, -1], [1, 1], [-1, 1], [1, -1], [-1, 0], [1, 0]]];
/** A domino that stands, with a light top. Both broad sides have a line and pips. The higher, the more. */
const domino = (color: string, top: string, ink: (n: number) => string): Skin['parts'] => ({ w, h, d }, { max }) => {
  const s = Math.min(d, (h - 0.3) / 2), n = Math.min(6, Math.max(1, Math.round((max.y - 1.5) / 1.65) + 1)), c = ink(n);
  return [
    prop('box', color, 0, 0, 0, w, h - 0.2, d), prop('box', top, 0, h - 0.3, 0, w + 0.06, 0.3, d + 0.06), prop('box', c, 0, h - s - 0.08, 0, w + 0.08, 0.14, d * 0.84),
    ...[-1, 1].flatMap((side) => [n, Math.max(1, n - 1)].flatMap((many, half) => DOTS[many - 1].map(([a, b]) => prop('spot', c, side * (w / 2), h - s * (half + 0.5) + b * s * 0.27 - s * 0.1, a * s * 0.27, 0.1, s * 0.2, s * 0.2, 'x')))),
  ];
};

/** Flying Trapeze */
const VELVET = '#a01440', SATIN = '#d8ccb0', MIDNIGHT = '#2c2c72', PALE = '#cfc6b0', BRASS = '#e8c440', ROPE = '#cfc6ae';
/** A drum of the circus: cream stripes around it, a rim of brass above and below, and a pale top that says: jump here. */
const drummed = (color: string, top: string, every: number): Skin['parts'] => (size) => {
  const { w, h, d } = size;
  return [
    prop('box', color, 0, 0, 0, w, h - 0.04, d), ...around(size, SATIN, 0.3, every * 0.42, h - 0.62, every), prop('box', BRASS, 0, 0, 0, w + 0.14, 0.22, d + 0.14), prop('box', BRASS, 0, h - 0.3, 0, w + 0.14, 0.28, d + 0.14),
    prop('box', top, 0, h - 0.06, 0, w - 0.3, 0.07, d - 0.3),
  ];
};
/** A star of three bars, painted on the ground. */
const star = (x: number, y: number, z: number, w: number): Prop[] => [prop('spot', MIDNIGHT, x, y, z, w, 0.03, w), prop('spot', BRASS, x, y, z, w * 0.72, 0.05, w * 0.72), prop('spot', MIDNIGHT, x, y, z, w * 0.4, 0.07, w * 0.4)];

/** Music in the air. s: how large. */
const note = (color: string, x: number, y: number, z: number, s: number): Prop[] => twice(prop('ball', color, x, y, z, 1.6 * s, 1.1 * s, 1.1 * s), prop('box', color, x + 0.7 * s, y + 0.5 * s, z, 0.25 * s, 3.4 * s, 0.25 * s), prop('box', color, x + 1.2 * s, y + 3.3 * s, z, 1.2 * s, 0.6 * s, 0.25 * s));

/** Low, or the camera of somebody who comes past the goal looks into one. */
const cornerFlags = (x: number, z: number): Prop[] => twice(...[-1, 1].flatMap((s) => [prop('spot', '#fffdf0', x, 0, s * z, 0.1, 0.9, 0.1), prop('plain', '#ffe23d', x - 0.18, 0.55, s * z, 0.3, 0.32, 0.06)]));

/** Flying Trapeze: rails with bunting high above the lanes of the swings, cannons around the pads of the stages, and an audience that has paid for a fall. half: the net, z: where the first row sits. */
const circus = (half: number, z: number, lanes: number[], cannon: [number, number]): Prop[] => [
  ...lanes.flatMap((at) => [prop('box', BRASS, 0, 18.4, at, 2 * half, 0.3, 0.3), ...times(half, (i) => [prop('cone', ['#f2e6cc', '#3fae6a', '#e0408a', '#8a5ae0'][i % 4], (i - (half - 1) / 2) * 2, 17.3, at, 0.3, 1, 0.3)])]),
  // The audience sits so far away that nobody takes the rows for a way. Behind them hangs the cloth of the tent. Three of the audience are the jury.
  ...twice(
    ...times(half + 5, (i) => [prop('box', i % 2 ? '#c4b696' : '#8a1238', (i - (half + 4) / 2) * 2, -9.5, -z - 5, 2, 15 + (i % 2) * 0.5, 0.4)]),
    ...['10', '0', '10'].flatMap((mark, i) => { const x = (i - 1) * 2.6, y = -1.7; return [
      prop('box', '#c8c0aa', x, y, -z + 0.75, 1.5, 1.2, 0.12), prop('box', '#6a4a3a', x, y - 1.9, -z + 0.72, 0.12, 1.9, 0.12), ...(mark === '10' ? [prop('box', '#b01850', x - 0.38, y + 0.2, -z + 0.8, 0.18, 0.8, 0.1)] : []), prop('ring', '#b01850', x + (mark === '10' ? 0.2 : 0), y + 0.2, -z + 0.8, 0.66, 0.8, 0.12, 'z'),
    ]; }),
    prop('ring', MIDNIGHT, cannon[0], 4, cannon[1], 2.6, 0.45, 2.6), prop('ring', BRASS, cannon[0], 4.3, cannon[1], 2.6, 0.18, 2.6),
    ...[0, 1, 2].flatMap((row) => [
      prop('box', VELVET, 0, -5.8 + row * 1.5, -z - row * 1.7, 2 * half, 1.5, 1.7),
      ...times(Math.floor(half / 1.1), (i) => {
        const x = (i - (Math.floor(half / 1.1) - 1) / 2) * 2.2 + (row % 2) * 0.8 - 0.4, y = -4.3 + row * 1.5, at = -z - row * 1.7, n = i * 5 + row * 3, tall = 1 + (n % 3) * 0.12;
        return [
          prop('box', ['#8a5ae0', '#3fae6a', '#d83a7a', '#e8d860', '#5a4a9a', '#c8b8e0'][n % 6], x, y, at, 1, tall, 0.8), prop('bead', ['#e8c8a8', '#a87858', '#f0d8c0', '#7a5040'][n % 4], x, y + tall - 0.05, at, 0.8, 0.8, 0.8),
          ...[-0.17, 0.17].map((k) => prop('plain', '#201828', x + k, y + tall + 0.36, at + 0.34, 0.12, 0.17, 0.1)), prop('plain', n % 4 ? '#7a1830' : '#201828', x, y + tall + 0.12, at + 0.33, 0.2, n % 4 ? 0.1 : 0.22, 0.1),
        ];
      }),
    ]),
  ),
];

export const SHOWS_SKINS: Record<string, Skin> = {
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
  // Squeeze Box: red ridges with golden corners, and between them the steps of the folds, light and dark in turn
  ridge: { parts: ({ w, h, d }) => [prop('box', '#c01a3a', 0, h - 0.03, 0, w - 0.06, 0.05, d - 0.06), ...[-1, 1].map((s) => prop('box', GOLD, 0, h - 0.45, s * (d / 2 - 0.25), w + 0.06, 0.5, 0.56))] },
  // The deeper, the shorter, or the ends of all steps would flicker in the same place.
  fold: { instead: true, parts: ({ w, h, d }, { max }) => { const k = Math.round((1.55 - max.y) / 0.28); return [prop('box', k % 2 ? '#d8ccb0' : '#8e1830', 0, 0, 0, w, h, d - k * 0.03)]; } },
  // White keys, and the red frame around them
  keys: {
    parts: ({ w, h, d }) => { const n = Math.round(d / 1.7); return [prop('box', INK, 0, h - 0.03, 0, w - 0.1, 0.04, d - 0.1), ...times(n, (i) => [prop('box', '#d8d0bc', 0.45, h - 0.02, (i - (n - 1) / 2) * (d / n), w - 1.1, 0.06, d / n - 0.12)]), prop('box', '#c01a3a', 0.35 - w / 2, h - 0.02, 0, 0.6, 0.06, d - 0.1), ...[-1, 1].map((s) => prop('box', GOLD, 0, h - 0.5, s * (d / 2 - 0.2), w + 0.06, 0.4, 0.46))]; },
  },
  sharp: { instead: true, parts: ({ w, h, d }) => [prop('box', INK, 0, 0, 0, w, h, d), prop('box', '#4a4a60', 0, h - 0.02, 0, w - 0.3, 0.05, d - 0.3)] },
  grille: { instead: true, parts: ({ w, h, d }) => [prop('box', '#c01a3a', 0, 0.05, 0, w * 0.7, h - 0.1, d - 0.1), prop('box', GOLD, 0, h - 0.2, 0, w, 0.2, d), prop('box', GOLD, 0, 0, 0, w, 0.2, d), ...times(Math.round(d / 0.6), (i) => [prop('box', GOLD, 0, 0.1, (i - (Math.round(d / 0.6) - 1) / 2) * 0.6, w * 0.95, h - 0.2, 0.16)])] },
  knob: { instead: true, parts: ({ w, h, d }) => [prop('box', GOLD, 0, 0, 0, w, h, d), prop('box', '#7a1a8c', 0, 0.25, 0, w + 0.08, h - 0.5, d - 0.5)] },
  metronome: { instead: true, parts: ({ w, h }) => [prop('box', '#7a3a2a', 0, 0, 0, w, 0.5, w), prop('taper', '#94503a', 0, 0.4, 0, w, h - 0.5, w), prop('box', GOLD, 0, 0.7, 0, 0.14, h - 0.9, w * 0.8), prop('ball', GOLD, 0, h - 0.5, 0, 0.6, 0.5, 0.6)] },
  // The Wave
  pitch: {
    parts: ({ w, h, d }) => {
      const n = 2 * Math.round(w / 7) + 1, line = (x: number, z: number, wide: number, deep: number): Prop => prop('plain', '#f0f8dc', x, h - 0.02, z, wide, 0.06, deep);
      return [
        prop('box', '#2f9c4c', 0, h - 0.3, 0, w + 0.02, 0.32, d + 0.02), ...times(n, (i) => (i % 2 ? [prop('plain', '#48b45c', ((i + 0.5) / n - 0.5) * w, h - 0.02, 0, w / n, 0.05, d)] : [])),
        line(0, 0, 0.2, d - 0.6), prop('ring', '#f0f8dc', 0, h - 0.02, 0, 7.4, 0.06, 7.4), ...[-1, 1].flatMap((s) => [line(s * (w / 2 - 5), 0, 0.2, 10), ...[-5, 5].map((z) => line(s * (w / 2 - 2.6), z, 5, 0.2)), line(0, s * (d / 2 - 0.4), w - 1, 0.2)]),
      ];
    },
  },
  fan: { instead: true, parts: ({ w, h, d }, b) => torso(b, w, h, d), ahead: { parts: ({ h }, b) => arms(b, h), far: 2.2 } },
  face: { instead: true, parts: ({ w, h, d }, b) => [prop('plain', fanAt(b).shirt, 0, 0, 0, w - 0.2, h - 1.8, d - 0.2), ...face(b, h - 1.8, w, d)] },
  grump: { instead: true, parts: ({ w, h, d }, b) => torso(b, w, h, d, true) },
  frown: { instead: true, parts: ({ w, d }, b) => face(b, 0, w, d, true) },
  fanatic: { instead: true, parts: ({ w, h, d }, b) => [...torso(b, w + 0.3, h - 1.8, d), ...face(b, h - 1.8, w, d)], ahead: { parts: ({ h }, b) => arms(b, h - 1.8), far: 2.2 } },
  grouch: { instead: true, parts: ({ w, h, d }, b) => [...torso(b, w + 0.3, h - 1.8, d, true), ...face(b, h - 1.8, w, d, true)] },
  banner: { instead: true, parts: ({ w, h, d }, b) => { const n = Math.round(w / 3), [shirt, scarf] = CLUBS[b.min.z < 0 ? 0 : 1]; return [prop('box', '#8a7a86', 0, 0, 0, w, h - 0.3, d - 0.1), prop('box', scarf, 0, h - 0.3, 0, w, 0.3, d), ...times(n, (i) => [prop('plain', i % 2 ? scarf : shirt, ((i + 0.5) / n - 0.5) * w, h - 1.5, 0, w / n - 0.3, 1.1, d + 0.04)])]; } },
  // The goal is on the side of the pitch. On the other side arrows lead to the stand whose wave goes to the other goal.
  goal: {
    instead: true,
    parts: ({ w, h, d }) => [
      prop('box', '#6a3a8a', 0, 0, 0, w - 0.1, h, d), prop('plain', '#3a2452', -w / 2 + 0.02, 2.2, 0, 0.1, 2.8, d - 0.8), ...[-1, 1].map((s) => prop('plain', '#fffdf0', w / 2, 0, s * 4, 0.3, 4.2, 0.3)), prop('plain', '#fffdf0', w / 2, 3.95, 0, 0.32, 0.3, 8.2),
      ...times(9, (i) => [prop('plain', '#b8acc0', w / 2, 0, i * 0.88 - 3.52, 0.06, 4, 0.05)]), ...times(4, (i) => [prop('plain', '#b8acc0', w / 2, 0.6 + i * 0.9, 0, 0.06, 0.05, 8)]),
      ...times(3, (i) => [-1, 1].flatMap((s) => times(4, (k) => [prop('plain', GOLD, -w / 2, 3.5 + s * (k * 0.24 + 0.1), 2.6 - i * 2.6 - 0.9 + k * 0.4, 0.1, 0.26, 0.44)]))),
    ],
  },
  kickers: { instead: true, parts: ({ w, h, d }) => { const n = Math.round(d / 2.9); return [prop('box', '#2a2040', 0, 0, 0, w - 0.5, h - 0.1, d), ...times(n, (i) => kicker(((i + 0.5) / n - 0.5) * d, w, h, d / n, i))]; } },
  football: { instead: true, parts: ({ w, h, d }) => [prop('soft', '#f6f2e6', 0, 0, 0, w, h, d), prop('plain', '#2c2440', 0, h * 0.33, 0, w + 0.04, h * 0.34, w * 0.34), prop('plain', '#2c2440', 0, h * 0.33, 0, w * 0.34, h * 0.34, d + 0.04), prop('plain', '#2c2440', 0, h - 0.02, 0, w * 0.34, 0.05, w * 0.34)] },
  // Flat on his back, with a hand on his knee and an eye on the referee
  faker: {
    instead: true,
    parts: ({ w, h, d }) => {
      const e = d / 2, tone = TONES[0];
      return [
        prop('box', tone, 0, 0, 0.6 - e, w - 0.2, h - 0.2, 1.2), prop('box', HATS[0], 0, 0, 0.1 - e, w, h - 0.1, 0.4), prop('soft', '#f4f0f4', 0, 0, 1.75 - e, w, 1, 1.3), prop('box', '#c02058', 0, 0, 2.65 - e, w, 0.9, 0.7), ...[-1, 1].map((s) => prop('box', tone, s * 0.4, 0, e - 0.4, 0.6, s > 0 ? h : 0.6, 0.8)),
        prop('box', tone, 0.4, h - 0.25, e - 0.5, 0.75, 0.3, 0.5), prop('box', '#f4f0f4', 0.42, 0.85, 2.2 - e, 0.36, 0.36, 1.6),
        ...[-1, 1].flatMap((s) => [prop('plain', '#ffffff', s * 0.32, h - 0.24, 0.5 - e, 0.42, 0.1, 0.4), prop('plain', BLACK, s * 0.32 + 0.08, h - 0.18, 0.52 - e, 0.18, 0.08, 0.2), prop('bead', '#7ad8d8', s * 0.52, h - 0.28, 0.86 - e, 0.2, 0.16, 0.34)]), prop('plain', '#7a1430', 0, h - 0.24, 0.95 - e, 0.7, 0.08, 0.36),
      ];
    },
  },
  // Domino Effect
  domino: { instead: true, parts: domino(BONE, '#ddd2b2', (n) => PIPS[n]) },
  falling: { instead: true, parts: domino(FALLS, '#ff6a80', () => '#fff4e0') },
  lowerpart: { instead: true, parts: ({ w, h, d }) => [prop('box', FALLS, 0, 0, 0, w - 0.04, h, d - 0.04)] },
  fallen: { instead: true, parts: ({ w, h, d }) => [prop('box', '#a8946a', 0, 0, 0, w, h, d), prop('box', INK, 0, h - 0.04, 0, 0.1, 0.06, d * 0.84), ...[-1, 1].flatMap((s) => DOTS[s + 2].map(([a, b]) => prop('spot', INK, s * w * 0.25 + a * w * 0.12, h - 0.04, b * d * 0.26, 0.4, 0.06, 0.4)))] },
  net: { parts: painted('#2c4a3c') },
  // A white glove, as in old cartoons, with a finger that points along x
  fist: {
    instead: true,
    parts: ({ w, h, d }) => [
      prop('soft', GLOVE, 0.1, 0.1, 0, w - 0.2, h - 0.1, d), prop('tube', '#7a3cc0', -w / 2 + 0.2, 0.1, 0, 0.6, h - 0.1, h - 0.1, 'x'),
      ...[-0.36, 0, 0.36].map((k) => prop('soft', GLOVE, w / 2 - 0.35, 0.1, k * d * 0.86, 0.9, 0.8, d * 0.3)), ...[-0.24, 0, 0.24].map((k) => prop('box', INK, 0.1, h - 0.06, k * d, 1.1, 0.08, 0.1)),
    ],
  },
  finger: { instead: true, parts: ({ w, h, d }) => [prop('tube', GLOVE, -0.25, 0, 0, w - 0.5, h, d, 'x'), prop('ball', GLOVE, w / 2 - 0.6, 0, 0, 1.2, h, d), ...[-0.5, 0.5].map((x) => prop('box', INK, x, h - 0.03, 0, 0.06, 0.05, 0.5))] },
  die: { instead: true, parts: ({ w, h }) => [
    prop('soft', '#7a3cc0', 0, 0, 0, w, h, w),
    ...DOTS[4].map(([a, b]) => prop('tube', IVORY, a * w * 0.25, h - 0.04, b * w * 0.25, w * 0.18, 0.06, w * 0.18)),
    ...[-1, 1].flatMap((s) => [...DOTS[s + 3].map(([a, b]) => prop('spot', IVORY, s * (w / 2 - 0.01), h * (0.41 + b * 0.25), a * w * 0.25, 0.06, h * 0.18, w * 0.18, 'x')), ...DOTS[s + 1].map(([a, b]) => prop('spot', IVORY, a * w * 0.25, h * (0.41 + b * 0.25), s * (w / 2 - 0.01), w * 0.18, h * 0.18, 0.06, 'z'))]),
  ] },
  toybox: { parts: ({ w, h, d }) => [prop('box', GOLD, 0, h - 0.7, 0, w + 0.08, 0.1, d + 0.08), prop('box', BONE, 0, 0.7, 0, w + 0.08, 1.4, d * 0.6), ...DOTS[5].map(([a, b]) => prop('spot', INK, 0, 1.25 + a * 0.4, b * 0.7, w + 0.14, 0.3, 0.3, 'x'))] },
  // The box they came in, with a double six on both sides
  doubleSix: {
    instead: true,
    parts: ({ w, h, d }) => [
      prop('box', '#5a2a98', 0, 0, 0, w, h - 0.2, d), prop('box', '#ddd2b2', 0, h - 0.3, 0, w + 0.06, 0.3, d + 0.06), prop('box', GOLD, 0, h - 0.9, 0, w + 0.1, 0.14, d + 0.1),
      prop('box', BONE, 0, h - 6.2, 0, w + 0.1, 4.8, 2.4), prop('box', INK, 0, h - 3.86, 0, w + 0.16, 0.12, 2),
      ...[-1, 1].flatMap((s) => [2.6, 5].flatMap((low) => DOTS[5].map(([a, b]) => prop('spot', INK, s * (w / 2 + 0.05), h - low - 0.24 + b * 0.65, a * 0.65, 0.1, 0.48, 0.48, 'x')))),
    ],
  },
  // Flying Trapeze
  safetynet: { instead: true, parts: ({ w, h, d }) => {
    const nx = Math.round(w / 1.3), nz = Math.round(d / 1.3);
    return [
      prop('box', '#3f3a72', 0, 0, 0, w - 0.2, h - 0.08, d - 0.2), ...times(nx - 1, (i) => [prop('plain', ROPE, ((i + 1) / nx - 0.5) * w, h - 0.12, 0, 0.12, 0.11, d - 0.4)]), ...times(nz - 1, (i) => [prop('plain', ROPE, 0, h - 0.12, ((i + 1) / nz - 0.5) * d, w - 0.4, 0.12, 0.12)]),
      ...[-1, 1].flatMap((s) => [prop('box', VELVET, 0, 0, s * (d / 2 - 0.3), w, h, 0.6), prop('box', BRASS, 0, h - 0.04, s * (d / 2 - 0.3), w, 0.06, 0.12), ...times(Math.floor(w / 3), (i) => [prop('plain', SATIN, (i - (Math.floor(w / 3) - 1) / 2) * 3, h - 0.05, s * (d / 2 - 0.3), 1.5, 0.06, 0.62)])]),
    ];
  } },
  stand: { parts: (size) => [...around(size, SATIN, 0.1, 1, size.h - 0.7, 2), prop('box', BRASS, 0, size.h - 0.42, 0, size.w + 0.08, 0.2, size.d + 0.08)] },
  drum: { instead: true, parts: drummed(MIDNIGHT, PALE, 1) },
  stool: { instead: true, parts: (size, b) => [...drummed('#2f8a5a', PALE, 0.8)(size, b), ...star(0, size.h - 0.03, 0, 1.9)] },
  perch: { instead: true, parts: ({ w, h, d }) => [prop('box', MIDNIGHT, 0, 0, 0, w, h - 0.05, d), prop('box', BRASS, 0, 0.14, 0, w + 0.12, 0.26, d + 0.12), prop('box', PALE, 0, h - 0.06, 0, w - 0.24, 0.06, d - 0.24), ...star(0, h - 0.03, 0, 1.7)] },
  pole: { instead: true, parts: ({ w, h, d }) => times(Math.round(h / 0.8), (i) => { const n = Math.round(h / 0.8); return [prop('tube', i % 2 ? SATIN : VELVET, 0, (i / n) * h, 0, w, h / n + 0.01, d)]; }) },
  wire: { instead: true, parts: ({ w, h, d }) => [prop('box', ROPE, 0, 0, 0, w, h - 0.03, d), ...times(Math.floor(w / 1.2), (i) => [prop('plain', BRASS, (i - (Math.floor(w / 1.2) - 1) / 2) * 1.2, 0.02, 0, 0.16, h - 0.02, d + 0.04)])] },
  // Two ropes at the sides, so that none is between the player and the camera on the way across.
  trapeze: {
    instead: true,
    beyond: ({ h, d }) => [-1, 1].map((z) => prop('spot', ROPE, 0, h, z * (d / 2 - 0.12), 0.09, 12, 0.09)),
    parts: ({ w, h, d }) => [
      prop('box', BRASS, 0, 0, 0, w, h - 0.02, d), prop('box', '#e8d890', 0, h - 0.05, 0, w - 0.5, 0.06, d - 0.5), ...[-1, 1].flatMap((s) => [prop('box', VELVET, s * (w / 2 - 0.35), 0.02, 0, 0.4, h, d + 0.02), prop('bead', SATIN, 0, h - 0.1, s * (d / 2 - 0.12), 0.3, 0.3, 0.3)]),
    ],
  },
  popcorn: { instead: true, parts: (size) => {
    const { w, h, d } = size;
    return [
      prop('box', VELVET, 0, 0, 0, w, h - 0.35, d), ...around(size, SATIN, 0.02, 0.24, h - 0.4, 0.48).map(plain), prop('box', '#e8dca8', 0, h - 0.5, 0, w - 0.1, 0.3, d - 0.1),
      ...times(16, (i) => { const x = ((i % 4) - 1.5) * 0.48 + (i % 3) * 0.06 - 0.06, z = (Math.floor(i / 4) - 1.5) * 0.48 + (i % 2) * 0.08 - 0.04; return [prop('bead', i % 3 ? '#fbf2d0' : '#f0dc90', x, h - 0.42 + (1 - Math.hypot(x, z) / 1.6) * 0.4, z, 0.62, 0.42, 0.62)]; }),
    ];
  } },
  // It looks towards the other side, with its trunk up and a hat that is too small.
  elephant: { instead: true, parts: ({ w, h, d }) => {
    const grey = '#a99cc4', dark = '#8a7cab', pale = '#c6bbd8', x = w / 2;
    return [
      ...[-x + 0.5, 0.4].flatMap((k) => [-1, 1].flatMap((s) => [prop('tube', dark, k, 0, s * (d / 2 - 0.4), 0.8, 1.1, 0.8), ...[-0.2, 0, 0.2].map((t) => prop('plain', SATIN, k + 0.36, 0, s * (d / 2 - 0.4) + t, 0.16, 0.2, 0.18))])),
      prop('soft', grey, -0.5, 0.55, 0, w - 1, h - 0.75, d), prop('soft', VELVET, -0.55, 0.9, 0, 1.3, h - 1.03, d + 0.1), prop('box', BRASS, -0.55, 0.86, 0, 1.36, 0.14, d + 0.14),
      prop('ball', grey, x - 0.75, 0.95, 0, 1.7, 1.65, 1.6), ...[-1, 1].flatMap((s) => [
        prop('ball', dark, x - 1.05, 0.95, s * 0.98, 0.34, 1.6, 1), prop('ball', '#e8a8bc', x - 0.96, 1.1, s * 1.02, 0.3, 1.24, 0.74), prop('ball', '#ffffff', x - 0.16, 1.95, s * 0.36, 0.3, 0.4, 0.34), prop('bead', '#181424', x - 0.03, 2, s * 0.36, 0.16, 0.24, 0.2),
        prop('ball', SATIN, x - 0.02, 1.02, s * 0.44, 0.66, 0.24, 0.22),
      ]),
      ...[[0, 1.2, 0.5], [0.12, 0.85, 0.46], [0.16, 0.5, 0.42], [0.18, 0.18, 0.4]].map(([k, y, s]) => prop('ball', pale, x - 0.05 + k * 0.6, y, 0, s, 0.56, s)),
      prop('cone', '#3fae6a', x - 0.8, h - 0.28, 0, 0.75, 0.62, 0.75), prop('bead', BRASS, x - 0.8, h + 0.18, 0, 0.2, 0.2, 0.2), prop('tube', dark, -x + 0.03, 1, 0, 0.14, 1.1, 0.14), prop('bead', '#4a3a5a', -x + 0.03, 0.8, 0, 0.26, 0.4, 0.26),
    ];
  } },
  ball: { instead: true, parts: ({ w, h, d }) => [prop('ball', '#2f8a5a', 0, 0, 0, w * 1.04, h, d * 1.04), prop('ball', SATIN, 0, -0.02, 0, w * 1.06, h + 0.04, d * 0.36), prop('ball', SATIN, 0, -0.02, 0, w * 0.36, h + 0.04, d * 1.06), ...star(0, h - 0.04, 0, 0.7), prop('tube', MIDNIGHT, 0, 0, 0, w * 0.86, 0.3, d * 0.86)] },
};

export const SHOWS_PROPS: Record<string, [Prop[], Prop[]?]> = {
  'Squeeze Box': [
    [...note(GOLD, -9, 4, -17.6, 1.2), ...note('#d8ccb0', 2, 7, -19, 1), ...note(RED, 12, 5, -17.6, 1.3)],
    [...note(GOLD, -13, 5, -19, 1.4), ...note('#d8ccb0', 1, 8, -21, 1.2), ...note(RED, 15, 6, -19, 1.5)],
  ],
  'The Wave': [cornerFlags(14.2, 7.7), cornerFlags(21.1, 8.7)],
  'Flying Trapeze': [circus(14, 33, [-3.1, 3.1], [-20, 8]), circus(19, 38, [-7.2, 0, 7.2], [-26, 13])],
};
