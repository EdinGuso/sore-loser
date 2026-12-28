import { MOVE } from './config.ts';
import { cos, sin, v3 } from './math.ts';
import type { Box, V3 } from './math.ts';

/** glow, accent and field should be three clearly different colours. None may be close to the players' orange or blue. */
export interface Palette {
  sky: string; low: string; body: string; top: string; cover: string; glow: string; accent: string; field: string;
  /** For arenas with blocks in several colours, which take turns. */
  covers?: string[];
}
/** A rectangle on the ground at height y, given by its centre and size. */
export interface Area { x: number; y: number; z: number; w: number; d: number }
/** Throws everyone who steps on it straight up with this speed. */
export interface Pad extends Area { up: number }
/** Carries everyone who stands on it along with this speed. All belts of an arena are equally fast. */
export interface Belt extends Area { vx: number; vz: number }
/** A space in which players, not bullets, fall more slowly. It ends well above the energy field, or its bounce would throw them out of sight. */
export interface Zone { min: V3; max: V3; gravity: number }
/** How high a pad throws, about. */
export const padHeight = (p: Pad): number => (p.up * p.up) / (2 * MOVE.gravity);

/** All arenas but Ring are the same after half a turn, so both sides are equal. */
export interface Arena {
  name: string;
  /** For people who choose an arena. */
  text: string;
  /** The smallest and the largest team it is made for. */
  fits: [number, number];
  palette: Palette; boxes: Box[]; spawns: [V3[], V3[]];
  pads?: Pad[]; belts?: Belt[]; zones?: Zone[];
}

/** Platform given by its centre, the height of its top and its size. */
const floor = (x: number, top: number, z: number, w: number, d: number, h = 1.4): Box => ({
  min: v3(x - w / 2, top - h, z - d / 2), max: v3(x + w / 2, top, z + d / 2), kind: 'floor',
});
/** Block standing on a surface at height base. */
const cover = (x: number, base: number, z: number, w: number, h: number, d: number): Box => ({
  min: v3(x - w / 2, base, z - d / 2), max: v3(x + w / 2, base + h, z + d / 2), kind: 'cover',
});

/** 50 health are two normal bullets. */
const glass = (b: Box): Box => ({ ...b, glass: 50 });

const move = (b: Box, x: number, y: number, z: number, period: number, phase = 0, rest = 0.1): Box => ({ ...b, move: { x, y, z, period, phase, rest } });

/** The box and the same after half a turn. */
const pair = (b: Box): Box[] => [b, {
  ...b, min: v3(-b.max.x, b.min.y, -b.max.z), max: v3(-b.min.x, b.max.y, -b.min.z),
  ...(b.move && { move: { ...b.move, x: 0 - b.move.x, z: 0 - b.move.z } }),
}];

const pads = (x: number, y: number, z: number, up: number, w = 2): Pad[] => [{ x, y, z, w, d: w, up }, { x: -x, y, z: -z, w, d: w, up }];

const belts = (x: number, y: number, z: number, w: number, d: number, vx: number, vz: number): Belt[] => [{ x, y, z, w, d, vx, vz }, { x: -x, y, z: -z, w, d, vx: -vx, vz: -vz }];

/** Places to start for up to four players of one team, and the same turned by 180 degrees for the other team. */
const spawns = (...p: [number, number, number][]): [V3[], V3[]] => [p.map(([x, y, z]) => v3(x, y, z)), p.map(([x, y, z]) => v3(0 - x, y, 0 - z))];

const ring = Array.from({ length: 6 }, (_, i) => {
  const a = (i / 6) * Math.PI * 2;
  return { x: cos(a) * 13, z: sin(a) * 13, top: i % 2 ? 2 : 0 };
});

export const ARENAS: Arena[] = [
  {
    name: 'Crossing', fits: [1, 2],
    text: 'One centre, a roof above it and a way in from every side.',
    palette: { sky: '#140c52', low: '#8a2280', body: '#2c1f6b', top: '#5a3fd0', cover: '#a24be0', glow: '#d59bff', accent: '#4dffb8', field: '#ff2f8f' },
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
    name: 'Ring', fits: [1, 2],
    text: 'Six small platforms around a pillar. Mind the gaps.',
    palette: { sky: '#04283a', low: '#1a7a6a', body: '#123f45', top: '#1f8a5e', cover: '#7cbf3a', glow: '#d0ff4d', accent: '#ff6ad5', field: '#a03dff' },
    boxes: [
      floor(0, 1, 0, 9, 9, 1.8),
      cover(0, 1, 0, 2.6, 3, 2.6),
      ...ring.map((r) => floor(r.x, r.top, r.z, 7.5, 7.5)),
      ...ring.filter((_, i) => i % 3 !== 0).map((r) => cover(r.x * 0.98, r.top, r.z * 0.98, 1.8, 1.7, 1.8)),
    ],
    spawns: [[v3(13), v3(13, 0, 2.7), v3(13, 0, -2.7), v3(15.8)], [v3(-13, 2), v3(-13, 2, -2.7), v3(-13, 2, 2.7), v3(-15.8, 2)]],
  },
  {
    name: 'Lanes', fits: [1, 3],
    text: 'Two long lanes and a bridge between them.',
    palette: { sky: '#2a0a48', low: '#a02a78', body: '#4a1752', top: '#b03a78', cover: '#e0609c', glow: '#ffc0ec', accent: '#ffe95a', field: '#6f4dff' },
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
  {
    name: 'Shoebox', fits: [1, 2],
    text: 'A tiny room with two walls. You meet at once.',
    palette: { sky: '#1c0a5c', low: '#a02ab0', body: '#3a1a78', top: '#7a34c8', cover: '#d94fe0', glow: '#ffd0f4', accent: '#eaff5a', field: '#2ee68a' },
    boxes: [
      floor(0, 0, 0, 18, 18, 1.8), floor(0, 1.2, 0, 5, 5, 1.2),
      ...pair(cover(-5, 0, -3, 1.2, 2.6, 5)), ...pair(cover(2.5, 0, -6.5, 4, 1.3, 1.2)),
      ...pair(floor(-13.5, 2.2, 4, 5, 8)), ...pair(cover(-13.5, 2.2, 4, 1.2, 1.4, 2.4)),
    ],
    spawns: spawns([-7.5, 0, -7], [-7, 0, -3], [-3, 0, -7.5], [-7.5, 0, 6]),
  },
  {
    name: 'Springs', fits: [1, 2],
    text: 'Jump pads throw you up to a tower that nobody can keep.',
    palette: { sky: '#2a0a4a', low: '#c0328a', body: '#3f5a1c', top: '#8fb82e', cover: '#8a3fd8', glow: '#d8ffb0', accent: '#ff4fc0', field: '#8a2dff' },
    boxes: [
      floor(0, 0, 0, 11, 11, 1.8), floor(0, 6.2, 0, 6, 6, 0.9), cover(0, 6.2, 0, 1.6, 1.3, 1.6), cover(0, 0, 0, 3, 2.2, 3),
      ...pair(floor(-15, 0, 0, 9, 13)), ...pair(floor(0, 2.4, -14, 12, 7)),
      ...pair(cover(-14, 0, -2.5, 1.4, 2.2, 4)), ...pair(cover(2.5, 2.4, -14, 1.4, 1.5, 3)),
    ],
    pads: [...pads(4.4, 0, -4.4, 20, 1.8), ...pads(-12, 0, 5, 20)],
    spawns: spawns([-17.5, 0, 0], [-17.5, 0, 4.5], [-17.5, 0, -4.5], [-14, 0, 2.5]),
  },
  {
    name: 'Ferry', fits: [1, 2],
    text: 'Two islands and two ferries that meet halfway. Lifts at the sides.',
    palette: { sky: '#0c0a48', low: '#5a2ac0', body: '#1e1a5a', top: '#4038b0', cover: '#c84ae0', glow: '#ecd0ff', accent: '#eaff5a', field: '#1fe08a' },
    boxes: [
      ...pair(floor(-16, 0, 0, 9, 18)), floor(0, 1.5, 0, 9, 6), cover(0, 1.5, 0, 1.4, 2.2, 3),
      ...pair(move(floor(-7.2, 0.4, -7, 5, 5), 14.4, 0, 0, 14)),
      ...pair(move(floor(0, 0, -13.2, 6, 5), 0, 4.2, 0, 9, 0, 0.15)),
      ...pair(cover(-14.5, 0, -4.5, 1.4, 2.2, 3.6)), ...pair(cover(-14, 0, 4.5, 2.4, 1.3, 2.4)),
    ],
    spawns: spawns([-18.5, 0, 0], [-18.5, 0, 4], [-18.5, 0, -4], [-18.5, 0, 7.5]),
  },
  {
    name: 'Glass House', fits: [1, 2],
    text: 'Glass walls and a glass floor. Shoot your opponent, or what they stand on.',
    palette: { sky: '#3a0640', low: '#e04a9a', body: '#3a1440', top: '#8a3a80', cover: '#cf6ac0', glow: '#ffe0fa', accent: '#d0ff5a', field: '#7a3dff' },
    boxes: [
      ...pair(floor(-11.5, 0, 0, 9, 20)),
      ...[-7.5, -2.5, 2.5, 7.5].flatMap((z) => [-4.7, 0, 4.7].map((x) => glass(floor(x, 0, z, 4.5, 4.8, 0.4)))),
      ...pair(floor(0, 2.6, -14.5, 14, 6)),
      ...pair(glass(cover(-8.2, 0, -5, 0.5, 2.6, 6))), ...pair(glass(cover(-8.2, 0, 5, 0.5, 2.6, 4))),
      ...pair(cover(-12, 0, 0, 1.4, 1.5, 3)), ...pair(glass(cover(0, 2.6, -13, 5, 1.6, 0.5))),
    ],
    spawns: spawns([-14, 0, 0], [-14, 0, 5], [-14, 0, -5], [-11, 0, 8]),
  },
  {
    name: 'Night Shift', fits: [2, 3],
    text: 'Two belts run around the block in the middle. Ride them, or shoot from the roof.',
    palette: { sky: '#0c0820', low: '#8a1a6a', body: '#1c1828', top: '#3d3650', cover: '#8a4aa8', glow: '#c49aff', accent: '#fff04d', field: '#a82aff' },
    boxes: [
      floor(0, 0, 0, 42, 25, 1.8), floor(0, 2.6, 0, 14, 7, 2.6), cover(0, 2.6, 0, 1.4, 1.5, 3.4),
      ...pair(cover(-12, 0, -4.5, 2.4, 1.4, 2.4)), ...pair(cover(-12.5, 0, 3.5, 1.4, 2.4, 4.5)),
      ...pair(cover(0, 0, -5.9, 3, 1.4, 1.2)), ...pair(cover(-17, 0, 0, 1.2, 1.5, 4)), ...pair(cover(5, 0, -9.2, 1.4, 1.3, 2)),
    ],
    belts: belts(0, 0, -9.2, 32, 4, 5, 0),
    spawns: spawns([-19, 0, 0], [-19, 0, 4.5], [-19, 0, -4.5], [-19, 0, 9]),
  },
  {
    name: 'Moon Garden', fits: [2, 3],
    text: 'You are light in the middle: jump up to the islands and float.',
    palette: { sky: '#05031c', low: '#4a24a8', body: '#3a2a6a', top: '#a4a684', cover: '#7a4fd0', glow: '#fff2a0', accent: '#8dffb8', field: '#d03dff' },
    boxes: [
      floor(0, 0, 0, 14, 12, 1.8), cover(0, 0, 0, 3, 2.4, 3),
      ...pair(floor(-19.5, 0, 0, 11, 17)), ...pair(cover(-17, 0, -4, 1.4, 2.4, 4.5)), ...pair(cover(-17, 0, 4.5, 2.4, 1.3, 2.4)),
      ...pair(floor(-8, 4.2, -10.5, 7, 6)), ...pair(floor(7.5, 6.5, -9.5, 6, 6, 1)), floor(0, 10, 0, 6, 6, 1),
      ...pair(cover(5, 0, -4, 2, 1.3, 2)), ...pair(cover(-8, 4.2, -10.5, 1.2, 1.4, 2.4)),
    ],
    zones: [{ min: v3(-13, -2, -15), max: v3(13, 16, 15), gravity: 0.4 }],
    spawns: spawns([-23, 0, 0], [-23, 0, 4], [-23, 0, -4], [-23, 0, 7]),
  },
  {
    name: 'Gatehouse', fits: [2, 4],
    text: 'A wall with three gates that open in turn. Wait, or go over it.',
    palette: { sky: '#2a0420', low: '#a81a50', body: '#32123a', top: '#6e2a62', cover: '#b83aa0', glow: '#ffc4e6', accent: '#6dff8a', field: '#a02dff' },
    boxes: [
      ...pair(floor(-10.5, 0, 0, 21, 26, 3.4)),
      ...pair(floor(0, 3.2, -4, 2.4, 4, 3.2)), ...pair(floor(0, 3.2, -11.5, 2.4, 3, 3.2)),
      move(cover(0, -3.25, 0, 1.6, 3.2, 4), 0, 3.2, 0, 10, 0.5, 0.4),
      ...pair(move(cover(0, -3.25, -8, 1.6, 3.2, 4), 0, 3.2, 0, 10, 0, 0.4)),
      ...pair(cover(-6, 0, -7, 1.4, 2.4, 4)), ...pair(cover(-6, 0, 2, 3, 1.3, 1.4)), ...pair(cover(-10.2, 0, 6.5, 1.4, 2.4, 5)), ...pair(cover(-12.5, 0, -2.5, 2.4, 1.4, 2.4)),
      ...pair(floor(-16.5, 2.4, 10, 7, 5, 2.4)),
    ],
    pads: pads(-3.8, 0, 11, 14),
    spawns: spawns([-18.5, 0, 0], [-18.5, 0, 3.5], [-18.5, 0, -3.5], [-18.5, 0, -7]),
  },
  {
    name: 'Pistons', fits: [2, 4],
    text: 'Twelve platforms rise and sink like a machine. The high ground never stays high.',
    palette: { sky: '#04241c', low: '#0f7a5a', body: '#16382e', top: '#2a7a4e', cover: '#8a50e0', glow: '#d0ffb0', accent: '#ff5fe0', field: '#e02a6a' },
    boxes: [
      ...pair(floor(-24, 1, 0, 10, 22)), ...pair(cover(-21.5, 1, -5.5, 1.4, 2.4, 5)), ...pair(cover(-21.5, 1, 5.5, 1.4, 2.4, 5)), ...pair(cover(-22.5, 1, 0, 2, 1.3, 2)),
      ...[-13, -4.4, 4.4, 13].flatMap((x, i) => [-8, 0, 8].map((z, j) => move(floor(x, 0, z, 7.2, 6.4), 0, 2.4, 0, 8, ((Math.min(i, 3 - i) + j) % 2) * 0.5, 0.2))),
      ...pair(move(cover(-4.4, 0, 0, 1.4, 1.6, 3.4), 0, 2.4, 0, 8, 0, 0.2)),
      ...pair(move(cover(-13, 0, -8, 2.4, 1.4, 2), 0, 2.4, 0, 8, 0, 0.2)), ...pair(move(cover(-13, 0, 8, 2.4, 1.4, 2), 0, 2.4, 0, 8, 0, 0.2)),
    ],
    spawns: spawns([-26.5, 1, 1.8], [-26.5, 1, -1.8], [-26.5, 1, 5.5], [-26.5, 1, -5.5]),
  },
  {
    name: 'Two Castles', fits: [3, 4],
    text: 'Two forts, three bridges. Pads lead up to the roofs.',
    palette: { sky: '#120c5a', low: '#7a3ad0', body: '#2c2080', top: '#5a3ae0', cover: '#bcbf96', glow: '#f0d8ff', accent: '#ff5fd0', field: '#b03dff' },
    boxes: [
      ...pair(floor(-22, 0, 0, 14, 25)), floor(0, 1, 0, 16, 8, 1.8), ...pair(floor(0, 0, -11, 20, 6)),
      ...pair(cover(-16.2, 0, -5.6, 1.4, 2.6, 7)), ...pair(cover(-16.2, 0, 5.6, 1.4, 2.6, 7)),
      ...pair(floor(-25.5, 4.4, 0, 6, 14, 1)), ...pair(cover(-23.2, 4.4, -3.5, 0.8, 1.1, 4)), ...pair(cover(-23.2, 4.4, 3.5, 0.8, 1.1, 4)),
      ...pair(cover(-20, 0, 0, 2, 1.4, 3)), cover(0, 1, 0, 2, 2.4, 4), ...pair(cover(-6, 1, 1.5, 1.4, 1.3, 2.4)),
      ...pair(cover(-4, 0, -11, 1.4, 2.4, 3)), ...pair(cover(5, 0, -11.5, 2.4, 1.3, 2)),
    ],
    pads: [...pads(-20.5, 0, 9.5, 18), ...pads(-20.5, 0, -9.5, 18)],
    spawns: spawns([-24, 0, 2], [-24, 0, -2], [-24, 0, 5.5], [-24, 0, -5.5]),
  },
  {
    name: 'Market Day', fits: [3, 4],
    text: 'A wide square full of stalls, with a balcony on two sides.',
    palette: { sky: '#4a0a50', low: '#e03a8a', body: '#5a1f5c', top: '#a83298', cover: '#f0609c', covers: ['#f0609c', '#c6e04a', '#bcbf96', '#8a4de8'], glow: '#f7ff8a', accent: '#5dffa0', field: '#7a3dff' },
    boxes: [
      floor(0, 0, 0, 52, 32, 1.8), floor(0, 1.6, 0, 6, 6, 1.6), cover(0, 1.6, 0, 1.6, 2.6, 1.6),
      ...pair(floor(-10, 3.2, -12.5, 10, 5, 3.2)), ...pair(floor(8, 3.2, -12.5, 8, 5, 0.6)), ...pair(floor(-1, 3.2, -12.5, 4, 3, 0.6)),
      ...pair(cover(-9, 0, -4, 5, 2.4, 1.4)), ...pair(cover(-9, 0, 5, 1.4, 2.4, 5)), ...pair(cover(-16, 0, 0, 1.4, 2.4, 6)),
      ...pair(cover(-15, 0, -8, 2.4, 1.3, 2.4)), ...pair(cover(-4.5, 0, 10, 4, 1.3, 1.4)), ...pair(cover(-20, 0, 8, 3, 2.4, 1.4)), ...pair(cover(3.5, 0, -7, 2.4, 1.3, 2.4)),
    ],
    pads: pads(-17.5, 0, -12.5, 15),
    spawns: spawns([-23.5, 0, 0], [-23.5, 0, 3.5], [-23.5, 0, -3.5], [-23.5, 0, -7]),
  },
];

export const fits = (a: Arena, size: number): boolean => size >= a.fits[0] && size <= a.fits[1];
/**
 * The arenas that teams of this size play in, as places in ARENAS: from the chosen ones those that are made for them.
 * If none is, all chosen ones, because every arena works with every size. chosen: names, empty for all.
 */
export function arenasFor(size: number, chosen: string[] = []): number[] {
  const from = ARENAS.flatMap(({ name }, i) => (!chosen.length || chosen.includes(name) ? [i] : [])), fit = from.filter((i) => fits(ARENAS[i], size));
  return fit.length ? fit : from;
}
