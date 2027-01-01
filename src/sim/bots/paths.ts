// The search for a way through an arena, on the places of grid.ts.
import type { Arena, Pad } from '../arenas/arenas.ts';
import { hypot } from '../math.ts';
import type { Box, V3 } from '../math.ts';
import type { Match } from '../match/match.ts';
import { Grid, nearest, WALK, JUMP, PAD, KINDS } from './grid.ts';

/** The next stretch of a way: straight to x, z. drop: just walk over the edge. pad: the lift pad to step on first. ride: onto a floor that moves or off it, as soon as it is near enough. */
export interface Step { x: number; z: number; floor: Box; how: 'walk' | 'jump' | 'drop' | 'pad' | 'ride'; pad?: Pad }

/**
 * The places in an arena where somebody can stand, one for each square metre and floor, and the ways between them: walking,
 * dropping, jumping and lift pads. A floor that moves is one more place, and to wait for it counts as a long way. So does a way
 * through a block that moves.
 */
export class Paths extends Grid {
  /** The place where somebody stands, or the nearest one below, or -1. */
  protected place({ x, y, z }: V3): number {
    let best = -1, least = Infinity;
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      for (const i of this.at[this.square(nearest(x) + dx, nearest(z) + dz)] ?? []) {
        const nx = this.x[i], nz = this.z[i], same = x * nz - z * nx + (x * nx + z * nz) * 0.013; // decides between equally near ones, alike on both sides of the arena
        const off = hypot(nx - x, nz - z) + (y - this.y[i]) * 2 + same * 1e-6;
        if (!this.gone[i] && this.y[i] < y + 0.5 && off < least) { least = off; best = i; }
      }
    }
    return best;
  }

  /** How far a link goes to the left of the straight line to a place, and a little how far towards it. */
  protected left(link: number, target: number): number {
    const a = this.from[link], b = this.to[link], x = this.x[b] - this.x[a], z = this.z[b] - this.z[a], farX = this.x[target] - this.x[a], farZ = this.z[target] - this.z[a];
    return x * farZ - z * farX + (x * farX + z * farZ) * 0.013;
  }

  /** For each place the link that leads to this one. */
  protected ways(target: number): Int32Array {
    let next = this.known.get(target);
    if (next) return next;
    next = new Int32Array(this.x.length).fill(-1);
    // The nearest places first. All costs are whole numbers, so a list for each cost keeps them in order.
    const cost = new Int32Array(this.x.length).fill(1e9), at: number[][] = [[target]];
    cost[target] = 0;
    for (let now = 0; now < at.length; now++) {
      for (const t of at[now]) {
        if (cost[t] !== now) continue;
        for (let k = this.first[t]; k < this.first[t + 1]; k++) {
          const l = this.into[k], f = this.from[l], c = now + this.cost[l];
          // Of two equally long ways it takes the left one. Any fixed order would be better for one side of the arena.
          if (this.gone[f] || c > cost[f] || (c === cost[f] && this.left(l, target) <= this.left(next[f], target))) continue;
          next[f] = l;
          if (c === cost[f]) continue;
          cost[f] = c;
          while (at.length <= c) at.push([]);
          at[c].push(f);
        }
      }
    }
    if (this.known.size > 60) this.known.clear();
    this.known.set(target, next);
    return next;
  }

  /** Whether somebody can walk straight from place a to b, on the same height and past every pad, gate and tight place. */
  protected straight(a: number, b: number): boolean {
    const dx = this.x[b] - this.x[a], dz = this.z[b] - this.z[a], y = this.y[a], n = Math.ceil(hypot(dx, dz) * (this.large ? 4 : 3));
    for (let k = 1; k < n; k++) {
      const px = this.x[a] + (dx * k) / n, pz = this.z[a] + (dz * k) / n;
      if (this.large) { // its places can be beside the middle of their squares
        const i = this.spot(nearest(px), y, nearest(pz));
        if (i < 0 || this.gate[i] || !this.free(px, pz, y, y) || (this.pad[i] && this.pad[i] !== this.pad[b])) return false;
        continue;
      }
      // Between places, the body reaches into all squares around it.
      for (const x of [Math.floor(px), Math.ceil(px)]) for (const z of [Math.floor(pz), Math.ceil(pz)]) {
        const i = this.spot(x, y, z);
        if (i < 0 || this.gate[i] || (this.tight[i] && i !== a && i !== b) || (this.pad[i] && this.pad[i] !== this.pad[b])) return false;
      }
    }
    return true;
  }

  /** What to do next on the way to a place. null: there is no way, or it is right here. on, there: the floors that move, as they are in the arena, on which the way begins and ends. */
  next(from: V3, to: V3, on?: Box, there?: Box): Step | null {
    const a = this.rides.get(on!) ?? this.place(from), b = this.rides.get(there!) ?? this.place(to);
    if (a < 0 || b < 0 || a === b) return null;
    const next = this.ways(b), step = (to: number, how: number, pad?: Pad): Step => ({ x: this.x[to], z: this.z[to], floor: this.floor[to], how: KINDS[how], ...(pad && { pad }) });
    let at = a;
    for (let l = next[a]; l >= 0; l = next[at]) {
      const to = this.to[l], how = this.how[l];
      if (how === PAD) {
        const pad = this.pad[at]!; // a block can stand so near to it that a large body does not get to its middle
        return step(to, how, !this.large || this.free(pad.x, pad.z, pad.y, pad.y) ? pad : { ...pad, x: this.x[at], z: this.z[at] });
      }
      if (how === JUMP && at === a) { // not right at the edge, when the way goes on in the same direction
        const on = next[to] >= 0 && this.how[next[to]] === WALK ? this.to[next[to]] : to, same = (k: 'x' | 'z'): boolean => Math.sign(nearest(this[k][on]) - nearest(this[k][to])) === Math.sign(nearest(this[k][to]) - nearest(this[k][a]));
        return step(same('x') && same('z') ? on : to, how);
      }
      if (how !== WALK && at === a) return step(to, how);
      if (how !== WALK || (at !== a && !this.straight(a, to))) break;
      at = to;
    }
    return at === a ? null : step(at, WALK);
  }
}

const made = new WeakMap<Arena, Map<number, Paths>>();
/** Only for the last arena: with up to 20 sizes in each one they would fill the memory. */
let large: { arena?: Arena; all: Map<number, Paths> } = { all: new Map() };
/** The ways for somebody of this size through the arena as it is now. ahead: only does a part of the work for them, before anybody needs them. */
export function pathsOf(m: Match, size: number, ahead = false): Paths {
  const room = Math.max(1, Math.ceil(size * 10) / 10);
  let all = made.get(m.arena);
  if (!all) made.set(m.arena, all = new Map());
  if (room > 1) { if (large.arena !== m.arena) large = { arena: m.arena, all: new Map() }; all = large.all; }
  let paths = all.get(room);
  if (!paths) all.set(room, paths = new Paths(m.arena, room, true));
  if (ahead) { paths.go(); return paths; }
  paths.finish();
  paths.leaveOut(m.panes);
  return paths;
}
