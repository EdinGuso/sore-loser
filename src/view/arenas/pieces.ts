// The parts of a box: their shapes and surfaces.
import * as THREE from 'three';
import type { Belt } from '../../sim/arenas/arenas.ts';
import { FALL } from '../../sim/config.ts';
import type { Box } from '../../sim/math.ts';
import { prop, shapeOf, SKINS } from './props/props.ts';
import type { Prop } from './props/props.ts';
import { block, sized, tinted } from './surfaces.ts';
import type { Kind } from './surfaces.ts';

/** Metres of steam above the tiles of a washroom. */
const STEAM = 5;

/** Their parts fill them, so what would be inside is not built. */
const FILLED = ['home', 'mantel', 'shed', 'present'];

/** One part of a box: its shape, already in place, and its surface. */
export type Piece = [Kind, THREE.BufferGeometry];
export const replaced = (b: Box): boolean => !!b.skin && !!SKINS[b.skin].instead;
export const decor = (p: Prop, kind: Kind = 'prop'): Piece => [kind, tinted(shapeOf(p), new THREE.Color(p.color))];
/** The parts of a box around its own centre. */
export function pieces(b: Box, color: THREE.Color): Piece[] {
  const w = b.max.x - b.min.x, h = b.max.y - b.min.y, d = b.max.z - b.min.z, top = h / 2;
  if (b.bouncy) return [['jelly', block(w, h, d, 4, 0.3)]];
  if (b.skin === 'bulb') return []; // see glazing
  if (b.skin === 'palate') return [['flesh', tinted(sized(new THREE.PlaneGeometry(w - 2, d - 2).rotateX(Math.PI / 2), w, 0, d).translate(0, -top, 0), new THREE.Color('#e87a96'))]];
  if (b.skin === 'cheek') return [['flesh', tinted(block(w, b.seen! - b.min.y, d, 3, 0.7).translate(0, (b.seen! - b.max.y) / 2, 0), new THREE.Color('#c23a5c'))]];
  if (b.skin === 'wall' || b.skin === 'flesh') { // from its foot up, only seen from the room
    const high = b.seen! - b.min.y, { x, z } = b.max.x - b.min.x > b.max.z - b.min.z ? { x: 0, z: -Math.sign(b.min.z + b.max.z) } : { x: -Math.sign(b.min.x + b.max.x), z: 0 };
    const plane = (wide: number, tall: number, foot: number): THREE.BufferGeometry => sized(new THREE.PlaneGeometry(wide, tall).rotateY(Math.atan2(x, z)), w, tall, d).translate((x * w) / 2, foot + tall / 2 - h / 2, (z * d) / 2);
    const face = plane(x ? d : w, high, 0);
    // The wall goes on above its tiles. The steam is exactly where it stops people, so it hides nobody, and it ends where the next wall begins, or one would see that through it.
    return b.skin === 'wall' ? [['wall', face], ['steam', plane(x ? d : w - 2 * d, STEAM, high)]] : [['flesh', tinted(face, new THREE.Color('#c23a5c'))], ...(x < 0 ? [decor(prop('ball', '#fff8e4', -w / 2, 0.6 - h / 2 - b.min.y, 0, 0.3, 8.8, d * 0.76), 'flesh')] : [])]; // daylight between the lips
  }
  if (isGate(b)) return [['gate', block(w, h, d, 3, 0.14)]];
  if (['layers', 'lastpiece', 'cakeplate'].includes(b.skin!)) return [['glow', block(w + 0.05, 0.15, d + 0.05, 1, 0.05).translate(0, top - 0.42, 0)]]; // many, and their parts fill them
  if (b.kind === 'cover' && b.skin !== 'pit') return [['cover', tinted(block(w, h, d, 3, 0.14), color)]];
  if (b.skin === 'book') return [['body', block(w - 0.1, h - 0.3, d - 0.1, 2, 0.06).translate(0, -0.12, 0)], ['page', block(w, 0.34, d, 3, 0.14).translate(0, top - 0.17, 0)]];
  const filled = FILLED.includes(b.skin!), list: Piece[] = [
    ...(filled ? [] : [['body', block(w - 0.2, h - 0.3, d - 0.2, 3, 0.2).translate(0, -0.12, 0)] satisfies Piece]),
    [b.ice ? 'ice' : b.move ? 'moving' : 'top', block(w, 0.34, d, 3, 0.14).translate(0, top - 0.17, 0)],
    ['glow', block(w - 0.04, 0.15, d - 0.04, 2, 0.05).translate(0, top - 0.42, 0)],
  ];
  if (b.skin === 'lift') return list; // it hangs, see cables
  if (b.move?.y) {
    // The rod that pushes it up out of the energy field
    const long = b.max.y - FALL.y + b.move.y;
    list.push(['body', block(Math.min(w, d) * 0.3, long, Math.min(w, d) * 0.3, 2, 0.1).translate(0, -top - long / 2, 0)], ['glow', block(Math.min(w, d) * 0.34, 0.1, Math.min(w, d) * 0.34, 2, 0.04).translate(0, -top - 0.5, 0)]);
    return list;
  }
  // A hanging step with a second line of light, only where nobody walks below. Not on what stands in the energy field as the mountains of Ski Lift do: the line would lie below it.
  if (b.min.y > FALL.y - 0.45 && b.min.y < 1.5 && !(filled && b.min.y === 0)) list.push(['body', block(w * 0.62, 0.8, d * 0.62, 3, 0.25).translate(0, -top - 0.35, 0)], ['glow', block(w * 0.63, 0.12, d * 0.63, 2, 0.05).translate(0, -top - 0.4, 0)]);
  return list;
}

/** A gate comes up out of the floor. */
export const isGate = (b: Box): boolean => !!b.move && b.kind === 'cover' && b.max.y < 0 && !b.skin;
export const blink = (t: number): boolean => t > 0 && t < 1 && (t * 2) % 1 > 0.5;

/** The glass of the hourglass, which nobody can break: around both rooms, and sloping towards the narrow part between them. */
export function glazing(boxes: Box[]): THREE.BufferGeometry[] {
  const waist = boxes.filter((b) => b.skin === 'waist');
  if (!waist.length) return [];
  const [w, d] = (['x', 'z'] as const).map((k) => Math.max(...waist.map((b) => b.max[k]))), { min, max } = waist[0], neck = -max.x + 0.4, middle = (min.y + max.y) / 2, long = (max.y - min.y) / 2;
  const rooms = boxes.filter((b) => b.skin === 'bulb').flatMap((b) => [[b.min.y, min.y + 0.8 - b.min.y], [max.y, b.seen! - max.y]].map(([y, h]) =>
    block(b.max.x - b.min.x, h, b.max.z - b.min.z, 2, 0.04).translate((b.min.x + b.max.x) / 2, y + h / 2, (b.min.z + b.max.z) / 2)));
  const slopes = [-1, 1].map((s) => sized(new THREE.CylinderGeometry((s > 0 ? w : neck) * Math.SQRT2, (s > 0 ? neck : w) * Math.SQRT2, long, 4, 1, true).rotateY(Math.PI / 4).scale(1, 1, d / w), 2 * w, long, 2 * d).translate(0, middle + (s * long) / 2, 0));
  return [...rooms, ...slopes];
}

/** What the lift hangs on: a cable from each corner to the drum of its winch, drawn one metre high. So thin that nobody hides behind them. */
export function cables({ min, max }: Box): Piece[] {
  return [-1, 1].flatMap((x) => [-1, 1].map((z): Piece => {
    const [kind, geo] = decor(prop('tube', '#1c1a26', x * 0.5, -1, z * 0.3, 0.09, 1, 0.09)), w = (max.x - min.x) / 2 - 0.3, d = (max.z - min.z) / 2 - 0.3;
    return [kind, geo.applyMatrix4(new THREE.Matrix4().makeShear(0, 0, x * (0.5 - w), z * (0.3 - d), 0, 0))]; // its lower end moves out to the corner
  }));
}

/** Two lines below something that moves sideways, from one end of its way to the other. Not for what rides on something else or in a chest, or what hangs on ropes or stands on legs. */
export function rails({ min, max, move, skin }: Box, _: number, all: Box[]): Piece[] {
  if (!move || (!move.x && !move.z) || skin === 'drawer' || (skin && SKINS[skin].beyond)) return [];
  if (all.some((b) => b.move?.x === move.x && b.move.z === move.z && b.min.y < min.y && b.min.x < max.x && b.max.x > min.x && b.min.z - 0.1 < max.z && b.max.z + 0.1 > min.z)) return [];
  const long = Math.abs(move.x || move.z) + (move.x ? max.x - min.x : max.z - min.z), wide = move.x ? max.z - min.z : max.x - min.x;
  return [0.25, -0.25].map((k) => ['rail', block(move.x ? long : 0.1, 0.1, move.x ? 0.1 : long, 2, 0.02)
    .translate((min.x + max.x + move.x) / 2 + (move.x ? 0 : wide * k), min.y - 1.1, (min.z + max.z + move.z) / 2 + (move.x ? wide * k : 0))]);
}

/** The part of a belt that has a floor below it. The rest only pushes people over the edge. */
export function laid(b: Belt, boxes: Box[]): Belt {
  const { min, max } = boxes.find((f) => f.kind === 'floor' && f.max.y === b.y && b.x > f.min.x && b.x < f.max.x && b.z > f.min.z && b.z < f.max.z)!;
  const l = Math.max(min.x, b.x - b.w / 2), r = Math.min(max.x, b.x + b.w / 2), n = Math.max(min.z, b.z - b.d / 2), f = Math.min(max.z, b.z + b.d / 2);
  return { ...b, x: (l + r) / 2, w: r - l, z: (n + f) / 2, d: f - n };
}

export function strip({ x, y, z, w, d, vx, vz }: Belt, kind: Kind): Piece {
  const along = Math.abs(vx) > 0;
  return [kind, block(along ? w : d, 0.2, along ? d : w, 2, 0.04).rotateY(Math.atan2(-vz, vx)).translate(x, y - 0.06, z)];
}
