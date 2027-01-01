import { ARENAS, layouts } from '../../../sim/arenas/arenas.ts';
import type { Arena } from '../../../sim/arenas/arenas.ts';
import type { Box } from '../../../sim/math.ts';

/*
 * What is only drawn in an arena. The rules know nothing about it, so it must never look like something to stand on or to
 * hide behind when nothing is there: see tests/arenas/props.test.ts. Everything is dull, only real blocks and platforms have edges of light.
 */

/** x, z: its middle. y: its lowest point. along: for what lies on its side. taper: narrower at the top. ring: lies flat. soft: a box with round edges. plain: one with sharp edges. bead, spot: a ball and a tube with fewer corners. spike: four sides that point down, open at the top. All four for many small ones. */
export interface Prop {
  shape: 'box' | 'plain' | 'soft' | 'ball' | 'bead' | 'tube' | 'spot' | 'taper' | 'cone' | 'spike' | 'ring'; color: string;
  x: number; y: number; z: number; w: number; h: number; d: number; along?: 'x' | 'z';
}
export const prop = (shape: Prop['shape'], color: string, x: number, y: number, z: number, w: number, h: number, d: number, along?: 'x' | 'z'): Prop => ({ shape, color, x, y, z, w, h, d, along });
/** The same after half a turn. */
export const turned = (p: Prop): Prop => ({ ...p, x: 0 - p.x, z: 0 - p.z });
export const twice = (...list: Prop[]): Prop[] => list.flatMap((p) => [p, turned(p)]);

/** How a box looks that names it, see skin in Box. The parts move and break with the box. */
export interface Skin {
  /** The parts stand for the whole box and nearly fill it, so the box itself is not drawn. */
  instead?: true;
  /** Places count from the middle of its underside, for a box that starts on the side of the first team or moves towards more x or z. The other one gets them after half a turn. */
  parts: (size: { w: number; h: number; d: number }, b: Box) => Prop[];
  /** What a block that moves takes along far outside of itself, like ropes or legs. Nobody bumps into it, so only thin things. It gets no rails. */
  beyond?: Skin['parts'];
  /** Only for what moves: parts that start a little earlier and go this much further than the box. */
  ahead?: { parts: Skin['parts']; far: number };
}
export const DARK = '#2a2c3a', PANE = '#dff0e8', WHITE = '#b9b3a2', IVORY = '#e2d6b6', SIGN = '#ffe84a', GOLD = '#ffe23d', STEEL = '#a8a8b8';
export const CERAMIC = '#efe9d6', RED = '#c8243a', MAROON = '#8e1830', MIRROR = '#a8e8c8', YELLOW = '#f2dc30', GREY = '#8c90a0', INK = '#30303c', DUCK = '#f6ea30';
export const CREAM = '#efe0b8', WOOD = '#8a5236', BOOKS = ['#d03a6a', '#e0c83a', '#5fa83a', '#8a5ad0', '#e08ab8', '#2f9a7a', '#e8dcc0'];
export const times = <T>(n: number, one: (i: number) => T[]): T[] => Array.from({ length: n }, (_, i) => one(i)).flat();
/** On all four sides of a block: at this place along the side, up to so many on a side. */
export const around = ({ w, d }: Parameters<Skin['parts']>[0], color: string, y: number, wide: number, high: number, every: number): Prop[] => [[w, d], [d, w]].flatMap(([long, deep], k) => {
  const n = Math.max(1, Math.floor(long / every));
  return times(n, (i) => { const x = ((i + 0.5) / n - 0.5) * long; return [k ? prop('box', color, 0, y, x, deep + 0.05, high, wide) : prop('box', color, x, y, 0, wide, high, deep + 0.05)]; });
});
export const plain = (p: Prop): Prop => ({ ...p, shape: 'plain' });

/** version: 0 the small one or the only one, 1 the large one. */
export const arena = (name: string, version = 0): Arena => layouts(ARENAS.find((a) => a.name === name)!)[version];

export const KIT_SKINS: Record<string, Skin> = {
  chimney: { instead: true, parts: ({ w, h, d }) => [...times(5, (i) => [prop('box', i % 2 ? '#a04a4a' : '#8a3a40', 0, (i * (h - 0.4)) / 5, 0, w - (i % 2) * 0.08, (h - 0.4) / 5, d - (i % 2) * 0.08)]), prop('box', CREAM, 0, h - 0.4, 0, w + 0.1, 0.25, d + 0.1), ...[-1, 1].map((s) => prop('tube', '#a04a4a', s * 0.42, h - 0.2, 0, 0.55, 0.4, 0.55))] },
};
