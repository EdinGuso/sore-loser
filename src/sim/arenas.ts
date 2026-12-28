import { cos, sin, v3 } from './math.ts';
import type { Box, V3 } from './math.ts';

export interface Palette { sky: string; low: string; body: string; top: string; cover: string; glow: string; field: string }
export interface Arena { name: string; palette: Palette; boxes: Box[]; spawns: [V3[], V3[]] }

/** Platform given by its centre, the height of its top and its size. */
const floor = (x: number, top: number, z: number, w: number, d: number, h = 1.4): Box => ({
  min: v3(x - w / 2, top - h, z - d / 2), max: v3(x + w / 2, top, z + d / 2), kind: 'floor',
});
/** Block standing on a surface at height base. */
const cover = (x: number, base: number, z: number, w: number, h: number, d: number): Box => ({
  min: v3(x - w / 2, base, z - d / 2), max: v3(x + w / 2, base + h, z + d / 2), kind: 'cover',
});

/** Places to start for up to four players of one team, and the same turned by 180 degrees for the other team. */
const spawns = (...p: [number, number, number][]): [V3[], V3[]] => [p.map(([x, y, z]) => v3(x, y, z)), p.map(([x, y, z]) => v3(0 - x, y, 0 - z))];

const ring = Array.from({ length: 6 }, (_, i) => {
  const a = (i / 6) * Math.PI * 2;
  return { x: cos(a) * 13, z: sin(a) * 13, top: i % 2 ? 2 : 0 };
});

export const ARENAS: Arena[] = [
  {
    name: 'Crossing',
    palette: { sky: '#1b1140', low: '#5a1f5e', body: '#2c2150', top: '#5540a8', cover: '#7a55d0', glow: '#b48cff', field: '#ff3d81' },
    boxes: [
      floor(0, 0, 0, 18, 18, 1.8),
      cover(-4.5, 0, -3, 2, 2.4, 5), cover(4.5, 0, 3, 2, 2.4, 5),
      cover(3.5, 0, -6, 2.4, 1.3, 2.4), cover(-3.5, 0, 6, 2.4, 1.3, 2.4),
      floor(0, 5.4, 0, 5, 5, 0.8),
      floor(-16, 1.5, 0, 8, 8), floor(16, 1.5, 0, 8, 8),
      floor(0, 3, -15.5, 8, 7), floor(0, 3, 15.5, 8, 7),
      cover(-15, 1.5, 0, 1.2, 1.5, 3), cover(15, 1.5, 0, 1.2, 1.5, 3),
    ],
    spawns: spawns([-17.5, 1.5, 0], [-17.5, 1.5, 2.8], [-17.5, 1.5, -2.8], [-12.9, 1.5, 2.8]),
  },
  {
    name: 'Ring',
    palette: { sky: '#08251f', low: '#14573f', body: '#173528', top: '#2c6e4a', cover: '#4f9a52', glow: '#a6ff6d', field: '#ff7a2e' },
    boxes: [
      floor(0, 1, 0, 9, 9, 1.8),
      cover(0, 1, 0, 2.6, 3, 2.6),
      ...ring.map((r) => floor(r.x, r.top, r.z, 7.5, 7.5)),
      ...ring.filter((_, i) => i % 3 !== 0).map((r) => cover(r.x * 0.98, r.top, r.z * 0.98, 1.8, 1.7, 1.8)),
    ],
    spawns: [[v3(13), v3(13, 0, 2.7), v3(13, 0, -2.7), v3(15.8)], [v3(-13, 2), v3(-13, 2, -2.7), v3(-13, 2, 2.7), v3(-15.8, 2)]],
  },
  {
    name: 'Lanes',
    palette: { sky: '#260f2c', low: '#702048', body: '#3f1a35', top: '#8f3460', cover: '#c04a78', glow: '#ff9fd0', field: '#8f5bff' },
    boxes: [
      floor(0, 0, -7.5, 30, 6.5), floor(0, 0, 7.5, 30, 6.5),
      floor(0, 2.2, 0, 7, 7),
      floor(-13, 3.2, 0, 6, 6), floor(13, 3.2, 0, 6, 6),
      cover(-5.5, 0, -7.5, 1.4, 2.2, 4), cover(7, 0, -8.5, 3, 1.4, 2),
      cover(5.5, 0, 7.5, 1.4, 2.2, 4), cover(-7, 0, 8.5, 3, 1.4, 2),
      cover(0, 2.2, 0, 1.4, 1.6, 3.4),
    ],
    spawns: spawns([-12, 0, -7.5], [-12, 0, -5], [-12, 0, -10], [-14.2, 0, -7.5]),
  },
];
