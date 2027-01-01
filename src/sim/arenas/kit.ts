// What the arenas of all themes are built from: their type, and functions for floors, cover, glass and what moves.
import { v3 } from '../math.ts';
import type { Box, V3 } from '../math.ts';

/** glow, accent and field should be three clearly different colours. None may be close to the players' orange or blue. */
interface Palette {
  sky: string; low: string; body: string; top: string; cover: string; glow: string; accent: string; field: string;
  /** For arenas with blocks in several colours, which take turns. */
  covers?: string[];
  /** A low sun of this colour instead of the planet. It also lights everything. */
  sun?: string;
  /** The energy field looks like a carpet of lava. */
  lava?: true;
}
/** A rectangle on the ground at height y, given by its centre and size. */
export interface Area { x: number; y: number; z: number; w: number; d: number }
/** Throws everyone who steps on it straight up with this speed. */
export interface Pad extends Area { up: number }
/** Carries everyone who stands on it along with this speed. All belts of an arena are equally fast. */
export interface Belt extends Area { vx: number; vz: number }
/** A space in which players, not bullets, fall more slowly. It ends well above the energy field, or its bounce would throw them out of sight. */
export interface Zone { min: V3; max: V3; gravity: number }

/** A sheet that hangs from a line along x or z, given by its middle and its width. It stops eyes, but neither bullets nor bodies. */
export interface Sheet { x: number; z: number; w: number; along: 'x' | 'z' }

/** Everything in an arena that the rules need. */
export interface Layout {
  boxes: Box[];
  /** Four places for each team, also when it is made for fewer. */
  spawns: [V3[], V3[]];
  pads?: Pad[]; belts?: Belt[]; zones?: Zone[]; sheets?: Sheet[];
}

/** All arenas but Ring are the same after half a turn, so both sides are equal. */
export interface Arena extends Layout {
  name: string;
  /** For people who choose an arena. Shorter than 45 letters when nothing special happens there, because then the introduction shows it. */
  text: string;
  /** The smallest and the largest team it is made for. */
  fits: [number, number];
  palette: Palette;
  /** What stands there instead for teams with more than SMALL players. fits is for both versions together. */
  large?: Layout;
  /** What stands there instead when the teams have won so many rounds before the fight. Only the last digits count. */
  score?: (first: number, second: number) => Layout;
}

/** Platform given by its centre, the height of its top and its size. */
export const floor = (x: number, top: number, z: number, w: number, d: number, h = 1.4): Box => ({
  min: v3(x - w / 2, top - h, z - d / 2), max: v3(x + w / 2, top, z + d / 2), kind: 'floor',
});
/** Block standing on a surface at height base. */
export const cover = (x: number, base: number, z: number, w: number, h: number, d: number): Box => ({
  min: v3(x - w / 2, base, z - d / 2), max: v3(x + w / 2, base + h, z + d / 2), kind: 'cover',
});

/** 50 health are two normal bullets. */
export const glass = (b: Box): Box => ({ ...b, glass: 50 });

export const ice = (b: Box): Box => ({ ...b, ice: true });
export const bouncy = (b: Box): Box => ({ ...b, bouncy: true });
export const skin = (name: string, b: Box): Box => ({ ...b, skin: name });
/** Around a closed room. So high that nothing throws anybody over it, see MOVE.ceiling and roomNear in match/body.ts. seen: see Box. */
export const wall = (x: number, z: number, w: number, d: number, seen = 3.8): Box => ({ ...cover(x, -1.4, z, w, 120, d), skin: 'wall', seen });

export const move = (b: Box, x: number, y: number, z: number, period: number, phase = 0, rest = 0.1): Box => ({ ...b, move: { x, y, z, period, phase, rest } });

/** The box and the same after half a turn. */
export const pair = (b: Box): Box[] => [b, {
  ...b, min: v3(-b.max.x, b.min.y, -b.max.z), max: v3(-b.min.x, b.max.y, -b.min.z),
  ...(b.move && { move: { ...b.move, x: 0 - b.move.x, z: 0 - b.move.z } }),
}];

export const pads = (x: number, y: number, z: number, up: number, w = 2): Pad[] => [{ x, y, z, w, d: w, up }, { x: -x, y, z: -z, w, d: w, up }];

export const belts = (x: number, y: number, z: number, w: number, d: number, vx: number, vz: number): Belt[] => [{ x, y, z, w, d, vx, vz }, { x: -x, y, z: -z, w, d, vx: -vx, vz: -vz }];

/** Places to start for up to four players of one team, and the same turned by 180 degrees for the other team. */
export const spawns = (...p: [number, number, number][]): [V3[], V3[]] => [p.map(([x, y, z]) => v3(x, y, z)), p.map(([x, y, z]) => v3(0 - x, y, 0 - z))];
export const chimney = (x: number, y: number, z: number): Box[] => pair(skin('chimney', cover(x, y, z, 1.8, 2.4, 1.8)));

/** Keeps the names as a type, so that the type-check names an arena without Turkish words. */
export const named = <N extends string>(all: (Arena & { name: N })[]): (Arena & { name: N })[] => all;
