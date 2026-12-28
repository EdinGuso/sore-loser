import type { Area, Arena } from './arenas.ts';
import type { V3 } from './math.ts';
import type { Player } from './match.ts';

/*
 * What an arena does besides standing still. Everything here follows from the arena, the clock of the fight and
 * the state that all sides share, so a replay repeats it and a guest predicts it.
 */

/** The first of these areas that the player stands on. */
export function standsOn<T extends Area>(areas: T[] | undefined, { pos, grounded }: Pick<Player, 'pos' | 'grounded'>): T | undefined {
  return grounded ? areas?.find((a) => Math.abs(pos.y - a.y) < 0.05 && Math.abs(pos.x - a.x) < a.w / 2 && Math.abs(pos.z - a.z) < a.d / 2) : undefined;
}

/** Share of the normal gravity for a player whose feet are here. */
export const gravityAt = ({ zones }: Arena, { x, y, z }: V3): number =>
  zones?.find(({ min, max }) => x > min.x && x < max.x && y > min.y && y < max.y && z > min.z && z < max.z)?.gravity ?? 1;
