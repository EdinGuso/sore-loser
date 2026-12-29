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
const WHITE = '#efe9d6', RED = '#c8243a', DARK = '#8e1830', MIRROR = '#a8e8c8', YELLOW = '#f2dc30', GREY = '#8c90a0', INK = '#30303c';
export const SKINS: Record<string, Skin> = {
  // Doll Shop
  doll: { instead: true, parts: () => [] }, // drawn with the players, see dolls.ts
  gift: { parts: ({ w, h, d }) => [prop('box', WHITE, 0, 0.02, 0, w + 0.05, h + 0.02, 0.4), prop('box', WHITE, 0, 0.02, 0, 0.4, h + 0.02, d + 0.05), ...[-1, 1].map((s) => prop('ball', WHITE, s * 0.24, h + 0.01, 0, 0.5, 0.12, 0.34))] },
  stage: { parts: ({ w, h, d }) => [prop('box', '#e8559a', 0, h - 0.03, 0, w - 1.6, 0.06, d - 1.6)] },
  // Occupied
  wall: { parts: () => [] }, // see pieces in arena.ts
  cistern: { instead: true, parts: ({ w, h, d }) => [prop('box', WHITE, 0, 0, 0, w, h - 0.14, d), prop('box', '#d8d2c0', 0, h - 0.18, 0, w + 0.08, 0.18, d + 0.06), prop('tube', GREY, 0, h - 0.02, 0, 0.3, 0.06, 0.3)] },
  door: {
    instead: true,
    parts: ({ w, h, d }) => [
      prop('box', RED, 0, 0, 0, w, h, d * 0.6), ...[0.14, 1.02].flatMap((y) => [prop('box', DARK, 0, y, 0, w - 0.5, 0.74, d * 0.7)]),
      ...[-1, 1].flatMap((s) => [prop('box', GREY, s * (w / 2 - 0.06), h - 0.5, 0, 0.12, 0.3, d), prop('box', GREY, s * (w / 2 - 0.06), 0.2, 0, 0.12, 0.3, d)]),
      prop('ball', WHITE, w / 2 - 0.3, h / 2 - 0.1, 0, 0.2, 0.2, d),
    ],
  },
  basin: {
    instead: true,
    parts: ({ w, h, d }) => [
      prop('box', GREY, 0, 0, 0, w - 0.4, h - 0.3, d - 0.4), prop('box', WHITE, 0, h - 0.3, 0, w, 0.3, d),
      ...[-1, 0, 1].flatMap((i) => [-1, 1].flatMap((s) => [prop('tube', MIRROR, i * w * 0.32, h - 0.02, s * 0.42, 0.8, 0.04, 0.4), prop('box', GREY, i * w * 0.32, h, s * 0.24, 0.08, 0.3, 0.08)])),
    ],
  },
  mirror: { instead: true, parts: ({ w, h, d }) => [prop('box', GREY, 0, 0, 0, w, h, d * 0.7), prop('box', MIRROR, 0, 0.12, 0, w - 0.24, h - 0.24, d)] },
  cupboard: { parts: ({ w, d }) => [...[-1, 1].map((s) => prop('ball', WHITE, w / 2, 1.1, s * 0.3, 0.16, 0.16, 0.16)), prop('box', INK, w / 2, 0.1, 0, 0.04, 1.8, 0.06), ...[-1, 0, 1].map((i) => prop('tube', WHITE, i * 0.7, 2.4, d / 2 - 0.5, 0.5, 0.1, 0.5))] },
  sign: { instead: true, parts: ({ w, h, d }) => [...[-1, 1].flatMap((s) => [prop('box', YELLOW, 0, 0, s * 0.2, w, 0.5, 0.1), prop('box', YELLOW, 0, 0.45, s * 0.13, w * 0.9, 0.45, 0.1), prop('box', INK, 0, 0.35, s * 0.17, 0.12, 0.5, 0.12)]), prop('box', YELLOW, 0, 0.85, 0, w * 0.8, h - 0.85, d * 0.5)] },
};

/** Each lift pad becomes the bowl of a toilet, which looks away from the nearest wall behind it. */
const toilets = (name: string, version: number): Prop[] => layouts(ARENAS.find((a) => a.name === name)!)[version].pads!.flatMap(({ x, z, w }) => [
  prop('tube', WHITE, x, 0, z, w + 0.24, 0.16, w + 0.24), prop('ring', WHITE, x, 0.12, z, w + 0.5, 0.24, w + 0.5), prop('ring', '#ffffff', x, 0.3, z, w + 0.6, 0.12, w + 0.6),
]);
/** Blows people along the belt below it. */
const dryer = (x: number, z: number): Prop[] => twice(prop('box', GREY, x + 0.25, 1.7, z, 0.5, 0.9, 1.1), prop('tube', INK, x + 0.3, 1.5, z, 0.4, 0.24, 0.4), prop('ball', RED, x + 0.5, 2.2, z, 0.14, 0.14, 0.14));

/** Things that belong to no box, by arena: in the small version or the only one, and in the large one. */
export const PROPS: Record<string, [Prop[], Prop[]?]> = {
  Occupied: [
    [...toilets('Occupied', 0), ...dryer(-13, 5.2), ...dryer(-13, -2.4)],
    [...toilets('Occupied', 1), ...dryer(-18, 6.2), ...dryer(-18, -1.4)],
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
  ring: () => new THREE.TorusGeometry(0.43, 0.07, 6, 28).rotateX(Math.PI / 2).scale(1, 1 / 0.14, 1),
};
/** Its shape, already in place. */
export function shapeOf({ shape, x, y, z, w, h, d, along }: Prop): THREE.BufferGeometry {
  const geo = shape === 'box' ? block(w, h, d, 1, Math.min(0.06, Math.min(w, h, d) * 0.3)) : sized(lying(UNIT[shape](), along).toNonIndexed().scale(w, h, d), w, h, d);
  return geo.translate(x, y + h / 2, z);
}
