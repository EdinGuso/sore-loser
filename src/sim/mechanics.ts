import type { Area, Arena } from './arenas.ts';
import type { Box, V3 } from './math.ts';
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

/** The damaged panes of an arena: their place in its boxes and the health that is left. */
export type Panes = [number, number][];

/** From this speed on, someone thrown up by the energy field breaks through glass above. */
export const SMASH = 14;

/** The boxes of an arena as they are now. Remembers them, because everybody asks many times per step. */
export class Boxes {
  private arena: Arena | null = null;
  private panes: Panes = [];
  private now: Box[] = [];

  /** panes must be a new list after every change. */
  at(arena: Arena, panes: Panes): Box[] {
    if (arena !== this.arena || panes !== this.panes) {
      const broken = new Set(panes.flatMap(([i, hp]) => (hp <= 0 ? [i] : [])));
      this.now = broken.size ? arena.boxes.filter((_, i) => !broken.has(i)) : arena.boxes;
      this.arena = arena;
      this.panes = panes;
    }
    return this.now;
  }
}
