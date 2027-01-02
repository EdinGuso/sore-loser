// How a box with a `skin` looks, and the things that belong to no box. Each theme of src/sim/arenas that has such things has a file beside it, and Walk the Plank its own.
import * as THREE from 'three';
import { SMALL } from '../../../sim/arenas/arenas.ts';
import type { Arena } from '../../../sim/arenas/arenas.ts';
import type { Box } from '../../../sim/math.ts';
import { block, Shape, sized } from '../surfaces.ts';
import { turned, KIT_SKINS } from './kit.ts';
import type { Prop, Skin } from './kit.ts';
import { TOYS_SKINS, TOYS_PROPS } from './toys.ts';
import { HOME_SKINS, HOME_PROPS } from './home.ts';
import { TOWN_SKINS, TOWN_PROPS } from './town.ts';
import { KITCHEN_SKINS, KITCHEN_PROPS } from './kitchen.ts';
import { WATER_SKINS, WATER_PROPS } from './water.ts';
import { SHOWS_SKINS, SHOWS_PROPS } from './shows.ts';
import { PLANK_SKINS, PLANK_PROPS } from './plank.ts';
import { PLAIN_PROPS } from './plain.ts';
export { prop, twice } from './kit.ts';
export type { Prop } from './kit.ts';

/** So many steps earlier the parts that go ahead start. */
export const AHEAD = 18;

export const SKINS: Record<string, Skin> = { ...TOYS_SKINS, ...HOME_SKINS, ...TOWN_SKINS, ...KITCHEN_SKINS, ...WATER_SKINS, ...SHOWS_SKINS, ...PLANK_SKINS, ...KIT_SKINS };
/** For the second team, the numbers change their colours. */
const OTHER: Record<string, string> = { first: 'second', second: 'first' };

/** Things that belong to no box, by arena: in the small version or the only one, and in the large one. */
export const PROPS: Record<string, [Prop[], Prop[]?]> = { ...TOYS_PROPS, ...HOME_PROPS, ...TOWN_PROPS, ...KITCHEN_PROPS, ...WATER_PROPS, ...SHOWS_PROPS, ...PLANK_PROPS, ...PLAIN_PROPS };

export const propsOf = ({ name, fits }: Arena): Prop[] => (PROPS[name] ?? [[]])[fits[0] > SMALL && PROPS[name]?.[1] ? 1 : 0]!;

/** The parts of a box around its own centre, or what reaches far beyond it or goes ahead of it. team: whose screen it is. */
export function partsOf(b: Box, team = 0, which: 'parts' | 'beyond' | 'ahead' = 'parts'): Prop[] {
  const { min, max, move } = b, w = max.x - min.x, h = max.y - min.y, d = max.z - min.z;
  const back = (move && (move.x || move.z) ? -(move.x || move.z) : min.x + max.x || min.z + max.z) > 0;
  const skin = b.skin && SKINS[(team && OTHER[b.skin]) || b.skin], parts = skin && (which === 'ahead' ? skin.ahead?.parts : skin[which]);
  return parts ? parts({ w, h, d }, b).map((p) => ({ ...(back ? turned(p) : p), y: p.y - h / 2 })) : [];
}

const lying = (geo: THREE.BufferGeometry, along?: 'x' | 'z'): THREE.BufferGeometry => (along === 'x' ? geo.rotateZ(Math.PI / 2) : along ? geo.rotateX(Math.PI / 2) : geo);
const UNIT: Record<Exclude<Prop['shape'], 'box' | 'soft'>, () => THREE.BufferGeometry> = {
  plain: () => new THREE.BoxGeometry(1, 1, 1),
  ball: () => new THREE.SphereGeometry(0.5, 16, 10),
  bead: () => new THREE.SphereGeometry(0.5, 10, 7),
  tube: () => new THREE.CylinderGeometry(0.5, 0.5, 1, 24),
  spot: () => new THREE.CylinderGeometry(0.5, 0.5, 1, 14),
  taper: () => new THREE.CylinderGeometry(0.3, 0.5, 1, 24),
  cone: () => new THREE.ConeGeometry(0.5, 1, 16),
  spike: () => new THREE.ConeGeometry(0.5, 1, 4, 1, true).rotateX(Math.PI),
  ring: () => new THREE.TorusGeometry(0.41, 0.09, 6, 28).rotateX(Math.PI / 2).scale(1, 1 / 0.18, 1),
};
const MADE: Record<string, THREE.BufferGeometry> = {};
/** A copy of such a shape. Each is worked out once, because arenas have hundreds of them. */
function unit(shape: keyof typeof UNIT, along?: 'x' | 'z'): THREE.BufferGeometry {
  const { index, attributes: { position, normal } } = MADE[`${shape} ${along}`] ??= lying(UNIT[shape](), along);
  return new Shape().setIndex(index).setAttribute('position', position.clone()).setAttribute('normal', normal.clone());
}
/** Its shape, already in place. */
export function shapeOf({ shape, x, y, z, w, h, d, along }: Prop): THREE.BufferGeometry {
  const least = Math.min(w, h, d), geo = shape === 'box' ? block(w, h, d, 1, Math.min(0.06, least * 0.3)) : shape === 'soft' ? block(w, h, d, 2, least * 0.28) : sized(unit(shape, along).scale(w, h, d), w, h, d);
  return geo.translate(x, y + h / 2, z);
}
