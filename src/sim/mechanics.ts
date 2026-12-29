import type { Area, Arena } from './arenas.ts';
import { BODY, DOLLS, DT } from './config.ts';
import { add, dist, hypot, scale, sub, v3 } from './math.ts';
import type { Box, Move, V3 } from './math.ts';
import type { Player } from './match.ts';

/*
 * What an arena does besides standing still. Everything here follows from the arena, the clock of the fight and
 * the state that all sides share, so a replay repeats it and a guest predicts it.
 */

/** The first of these areas that the player stands on. */
export function standsOn<T extends Area>(areas: T[] | undefined, { pos, grounded }: Pick<Player, 'pos' | 'grounded'>): T | undefined {
  return grounded ? areas?.find((a) => Math.abs(pos.y - a.y) < 0.05 && Math.abs(pos.x - a.x) < a.w / 2 && Math.abs(pos.z - a.z) < a.d / 2) : undefined;
}

/** Whether all that this player stands on is ice. A foot on something else gives grip. */
export function onIce(boxes: Box[], { pos, grounded, stats }: Pick<Player, 'pos' | 'grounded' | 'stats'>): boolean {
  if (!grounded) return false;
  const h = BODY.half * stats.size;
  let ice = false;
  for (const b of boxes) {
    if (Math.abs(pos.y - b.max.y) > 0.01 || pos.x + h <= b.min.x || pos.x - h >= b.max.x || pos.z + h <= b.min.z || pos.z - h >= b.max.z) continue;
    if (!b.ice) return false;
    ice = true;
  }
  return ice;
}

/** Share of the normal gravity for a player whose feet are here. */
export const gravityAt = ({ zones }: Arena, { x, y, z }: V3): number =>
  zones?.find(({ min, max }) => x > min.x && x < max.x && y > min.y && y < max.y && z > min.z && z < max.z)?.gravity ?? 1;

/** Whether somebody passes for a doll right now, because there are dolls and they stand still. Whatever happens to them shows them again at once. */
export const poses = ({ boxes }: Arena, { alive, blockT, fx }: Pick<Player, 'alive' | 'blockT' | 'fx'>): boolean =>
  alive && fx.still > DOLLS.hides && blockT <= 0 && fx.burnT <= 0 && boxes.some((b) => b.skin === 'doll');

/** Whether bots take this player for a doll: until the dolls nearby notice. boxes: as they are now, without the dolls that are broken. */
export const fools = (a: Arena, boxes: Box[], p: Player): boolean =>
  poses(a, p) && p.fx.still < DOLLS.stares && boxes.some((b) => b.skin === 'doll' && dist(p.pos, feetOf(b)) < DOLLS.near);
export const feetOf = ({ min, max }: Box): V3 => v3((min.x + max.x) / 2, min.y, (min.z + max.z) / 2);

/** The damaged panes of an arena: their place in its boxes and the health that is left. */
export type Panes = [number, number][];

/** From this speed on, someone thrown up by the energy field breaks through glass above. For normal gravity: with less, everything thrown up is slower. */
export const SMASH = 14;

/** How far a moving box is on its way after this many steps, and how many seconds it still rests, 0 while it moves. */
export function progress({ period, phase, rest }: Move, clock: number): { f: number; rests: number } {
  const u = (clock * DT) / period + phase, half = (u - Math.floor(u)) * 2, back = half >= 1, h = back ? half - 1 : half, r = rest * 2;
  if (h < r) return { f: back ? 1 : 0, rests: ((r - h) / 2) * period };
  const t = (h - r) / (1 - r), f = t * t * (3 - 2 * t); // starts and stops softly
  return { f: back ? 1 - f : f, rests: 0 };
}

/** The boxes of an arena at any step of a fight. Remembers them, because everybody asks many times per step. */
export class Boxes {
  private arena: Arena | null = null;
  private panes: Panes = [];
  private still: Box[] = [];
  private moves = false;
  private known = new Map<number, Box[]>();

  /** panes must be a new list after every change. As long as nothing moves or breaks, the answer is the same list. */
  at(arena: Arena, panes: Panes, clock: number): Box[] {
    if (arena !== this.arena || panes !== this.panes) {
      const broken = new Set(panes.flatMap(([i, hp]) => (hp <= 0 ? [i] : [])));
      this.still = broken.size ? arena.boxes.filter((_, i) => !broken.has(i)) : arena.boxes;
      this.moves = arena.boxes.some((b) => b.move);
      this.known.clear();
      this.arena = arena;
      this.panes = panes;
    }
    if (!this.moves) return this.still;
    let boxes = this.known.get(clock);
    if (!boxes) {
      boxes = this.still.map((b) => {
        if (!b.move) return b;
        const { f } = progress(b.move, Math.max(0, clock)), d = scale(b.move, f);
        return { ...b, min: add(b.min, d), max: add(b.max, d), src: arena.boxes.indexOf(b) };
      });
      if (this.known.size > 40) this.known.clear();
      this.known.set(clock, boxes);
    }
    return boxes;
  }
}

/** Moves a player along with what is underneath, or out of the way. before and after: the same boxes one step apart. */
export function carry(p: Pick<Player, 'pos' | 'vel' | 'grounded' | 'stats'>, before: Box[], after: Box[]): void {
  if (before === after) return;
  const { pos, vel } = p, h = BODY.half * p.stats.size, tall = BODY.height * p.stats.size;
  const above = (b: Box): boolean => pos.x + h > b.min.x && pos.x - h < b.max.x && pos.z + h > b.min.z && pos.z - h < b.max.z;
  let under = -1;
  if (p.grounded) before.forEach((b, i) => { if (b.src !== undefined && Math.abs(pos.y - b.max.y) < 0.01 && above(b) && (under < 0 || after[i].max.y > after[under].max.y)) under = i; });
  if (under >= 0) {
    pos.x += after[under].min.x - before[under].min.x;
    pos.z += after[under].min.z - before[under].min.z;
    const { y } = pos;
    pos.y = after[under].max.y;
    for (const b of after) if (above(b) && b.max.y <= y) pos.y = Math.max(pos.y, b.max.y); // it can sink deeper than the floor around it
  }
  /** Whether there is no room for feet at y below box b. */
  const tight = (b: Box, y: number): boolean => after.some((o) => o !== b && above(o) && o.max.y > y + 1e-6 && o.min.y < b.min.y);
  /** Out from under box b, the shortest way that is free. False when there is none. */
  const aside = (b: Box): boolean => {
    const { x, z } = pos, ways = [[b.min.x - h - 1e-4 - x, 0], [b.max.x + h + 1e-4 - x, 0], [0, b.min.z - h - 1e-4 - z], [0, b.max.z + h + 1e-4 - z]].sort((p, q) => hypot(p[0], p[1]) - hypot(q[0], q[1]));
    for (const [dx, dz] of ways) {
      pos.x = x + dx; pos.z = z + dz;
      if (!after.some((o) => above(o) && o.max.y > pos.y + 1e-4 && o.min.y < pos.y + tall)) return true;
    }
    pos.x = x; pos.z = z;
    return false;
  };
  after.forEach((b, i) => {
    if (b.src === undefined || !above(b) || pos.y >= b.max.y || pos.y + tall <= b.min.y) return;
    const by = sub(b.min, before[i].min);
    if (b.max.y - pos.y < 0.3) pos.y = b.max.y; // it came up from below
    else if (by.y < 0 && tight(b, b.min.y - tall - 1e-4) && aside(b)) return; // it would press the feet into the floor, and from there people fly out at its far end
    // Whose head it only touches goes below it, if there is room: beside them can be a wall.
    else if (by.y < 0 || (pos.y < b.min.y && !after.some((o) => above(o) && o.max.y > b.min.y - tall - 1e-4 && o.min.y < b.min.y - 1e-4))) { pos.y = b.min.y - tall - 1e-4; vel.y = Math.min(vel.y, 0); }
    else if (by.x) pos.x = by.x > 0 ? b.max.x + h + 1e-4 : b.min.x - h - 1e-4;
    else if (by.z) pos.z = by.z > 0 ? b.max.z + h + 1e-4 : b.min.z - h - 1e-4;
  });
}
