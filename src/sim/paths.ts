import { padHeight } from './arenas.ts';
import type { Arena, Pad } from './arenas.ts';
import { BODY } from './config.ts';
import { hypot, segBoxes, v3 } from './math.ts';
import type { Box, V3 } from './math.ts';
import { gravityAt } from './mechanics.ts';
import type { Panes } from './mechanics.ts';
import type { Match } from './match.ts';

/** Math.round goes up from 1.5 and from -1.5. Both sides of an arena need the same. */
const nearest = (x: number): number => Math.sign(x) * Math.round(Math.abs(x));

/** The next stretch of a way: straight to x, z. drop: just walk over the edge. pad: the lift pad to step on first. pane: the wall of glass that has to break first. */
export interface Step { x: number; z: number; floor: Box; how: 'walk' | 'jump' | 'drop' | 'pad'; pad?: Pad; pane?: Box }

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] as const;
const WALK = 0, JUMP = 1, DROP = 2, PAD = 3, KINDS = ['walk', 'jump', 'drop', 'pad'] as const;
/** How far two jumps carry somebody in normal air, with some room left. A jump up reaches less. */
const REACH = 9.2;
/** What a way costs, in fifths of a metre. A high jump costs so much that bots go to a lift pad when one is near. pane: a wall of glass that is shot away. */
const COST = { metre: 5, jump: 12, high: 60, gate: 25, pane: 80 };

/**
 * The places in an arena where somebody can stand, one for each square metre and floor, and the ways between them: walking,
 * dropping, jumping and lift pads. Only for what stands still: floors that move are left out, and a way through a block that
 * moves is possible, but long.
 */
export class Paths {
  private x: number[] = []; private y: number[] = []; private z: number[] = [];
  private floor: Box[] = [];
  private pad: (Pad | undefined)[] = [];
  private gate: boolean[] = []; // a block passes here
  /** Half the width and depth of the grid. The middle of the arena is the middle of a square. */
  private w: number; private d: number;
  /** For each square: the places in it from the highest to the lowest, and the boxes that reach into it. */
  private at: number[][] = [];
  private near: Box[][] = [];
  private tall: number;
  private arena: Arena;
  private from: number[] = []; private to: number[] = []; private cost: number[] = []; private how: number[] = [];
  /** The walls of glass that a link goes through. Most have none. */
  private through: (Box[] | undefined)[] = [];
  /** The links that end at place i are into[first[i]] to into[first[i + 1] - 1]. */
  private first!: Int32Array; private into!: Int32Array;
  /** Glass that is broken, places whose floor it was, and the panes of the match that say so. */
  private broken: Box[] = [];
  private gone: boolean[] = [];
  private panes: Panes = [];
  /** By target: for each place the link to take, -1 if there is none. */
  private known = new Map<number, Int32Array>();

  /** size: of the player who wants to walk here. */
  constructor(arena: Arena, size: number) {
    const { boxes } = arena;
    this.arena = arena;
    const still = boxes.filter((b) => !b.move), far = (k: 'x' | 'z'): number => Math.ceil(Math.max(...still.map((b) => Math.max(-b.min[k], b.max[k]))));
    this.w = far('x');
    this.d = far('z');
    this.tall = BODY.height * size;
    const half = 0.45 * size, across = 2 * this.w + 1;
    for (let i = 0; i < across * (2 * this.d + 1); i++) { this.near.push([]); this.at.push([]); }
    for (const b of still) {
      const room = b.bouncy ? half + 0.4 : half; // who touches it is thrown away
      for (let z = Math.floor(b.min.z - room) + 1; z < b.max.z + room; z++) for (let x = Math.floor(b.min.x - room) + 1; x < b.max.x + room; x++) this.near[this.square(x, z)]?.push(b);
    }
    for (let z = -this.d; z <= this.d; z++) for (let x = -this.w; x <= this.w; x++) {
      const near = this.near[this.square(x, z)], floors = near.filter((b) => b.kind === 'floor' && x >= b.min.x && x <= b.max.x && z >= b.min.z && z <= b.max.z);
      for (const f of floors.sort((a, b) => b.max.y - a.max.y)) {
        const y = f.max.y, on = (px: number, pz: number): boolean => near.some((b) => Math.abs(b.max.y - y) < 0.05 && px >= b.min.x && px <= b.max.x && pz >= b.min.z && pz <= b.max.z);
        if (this.spot(x, y, z) >= 0 || !this.free(x, z, y, y) || ![-0.2, 0.2].every((a) => on(x + a, z + a) && on(x + a, z - a))) continue;
        this.at[this.square(x, z)].push(this.x.length);
        this.x.push(x); this.y.push(y); this.z.push(z); this.floor.push(f);
        this.pad.push(arena.pads?.find((p) => Math.abs(p.y - y) < 0.05 && Math.abs(p.x - x) < p.w / 2 + 0.3 && Math.abs(p.z - z) < p.d / 2 + 0.3));
      }
    }
    for (const { min, max, move, kind } of arena.boxes) {
      if (!move || kind === 'floor') continue;
      const reach = (k: 'x' | 'y' | 'z', at: number, low: number, high: number): boolean => at + high > min[k] + Math.min(0, move[k]) && at - low < max[k] + Math.max(0, move[k]);
      this.x.forEach((x, i) => { this.gate[i] ||= reach('x', x, half, half) && reach('z', this.z[i], half, half) && reach('y', this.y[i], -0.05, this.tall); });
    }
    for (let i = 0; i < this.x.length; i++) if (!this.pad[i]) this.walks(i, arena);
    for (const p of arena.pads ?? []) this.flights(p, still, half);
    // Sorted by where they end, because every search starts at the end.
    this.first = new Int32Array(this.x.length + 1);
    this.into = new Int32Array(this.to.length);
    for (const t of this.to) this.first[t + 1]++;
    for (let i = 0; i < this.x.length; i++) this.first[i + 1] += this.first[i];
    const next = this.first.slice();
    this.to.forEach((t, l) => { this.into[next[t]++] = l; });
  }

  /**
   * Takes away the places on broken floors, and opens broken walls. shortcut: nobody jumps across a new hole or through a broken wall, because
   * to search all ways again takes too long for the middle of a fight. Without a way, bots go straight on and find that out themselves.
   */
  leaveOut(panes: Panes): void {
    if (panes === this.panes) return;
    this.panes = panes;
    const broken = panes.flatMap(([i, hp]) => (hp <= 0 ? [this.arena.boxes[i]] : []));
    if (broken.length === this.broken.length && broken.every((b) => this.broken.includes(b))) return;
    this.broken = broken;
    this.gone = this.floor.map((f) => broken.includes(f));
    this.known.clear();
  }

  private square(x: number, z: number): number { return Math.abs(x) > this.w || Math.abs(z) > this.d ? -1 : x + this.w + (z + this.d) * (2 * this.w + 1); }

  /** The place in this square at this height, or -1. */
  private spot(x: number, y: number, z: number): number { return this.at[this.square(x, z)]?.find((i) => !this.gone[i] && Math.abs(this.y[i] - y) < 0.05) ?? -1; }

  /** Whether a player has room in this square with the feet anywhere between these heights. */
  private free(x: number, z: number, low: number, high: number): boolean {
    return !(this.near[this.square(x, z)] ?? []).some((b) => b.max.y > low + 0.05 && b.min.y < high + this.tall);
  }

  private link(from: number, to: number, how: number, cost: number): void { this.from.push(from); this.to.push(to); this.how.push(how); this.cost.push(Math.round(cost)); }

  /** The walls of glass that a link goes through and that still stand. */
  private shut(link: number): Box[] { return this.through[link]?.filter((b) => !this.broken.includes(b)) ?? []; }

  /** Straight through a wall of glass to the place behind it. */
  private smash(i: number, dx: number, dz: number): void {
    const y = this.y[i], walls = new Set<Box>();
    for (let k = 1; k < 5; k++) {
      const x = this.x[i] + dx * k, z = this.z[i] + dz * k, near = this.near[this.square(x, z)] ?? [], to = this.spot(x, y, z);
      if (to >= 0) {
        if (walls.size) { this.through[this.to.length] = [...walls]; this.link(i, to, WALK, k * COST.metre); }
        return;
      }
      if (!near.some((b) => Math.abs(b.max.y - y) < 0.05 && b.kind === 'floor' && x >= b.min.x && x <= b.max.x && z >= b.min.z && z <= b.max.z)) return;
      for (const b of near) if (b.max.y > y + 0.05 && b.min.y < y + this.tall) { if (!b.glass || b.kind === 'floor') return; walls.add(b); }
    }
  }

  /** Where somebody gets from here on foot. */
  private walks(i: number, arena: Arena): void {
    const x = this.x[i], y = this.y[i], z = this.z[i], air = gravityAt(arena, v3(x, y, z)), climb = 3.3 / air;
    for (const [dx, dz] of DIRS) {
      const metres = dx && dz ? 1.4 : 1, beside = this.spot(x + dx, y, z + dz);
      if (beside >= 0) {
        if (this.spot(x + dx, y, z) >= 0 && this.spot(x, y, z + dz) >= 0) this.link(i, beside, WALK, metres * COST.metre + (this.gate[beside] ? COST.gate : 0));
        continue;
      }
      if (!dx || !dz) this.smash(i, dx, dz);
      let there = false, below = false;
      // First as low as possible, then over a low block.
      for (const over of [0.1, 1.6]) for (let k = 1; k * metres <= (over > 1 ? 4 : REACH) && !there; k++) {
        const to = this.at[this.square(x + dx * k, z + dz * k)];
        if (!to || (over > 1 && below)) break;
        for (const j of to) {
          const rise = this.y[j] - y, high = Math.max(y, this.y[j]) + over, drop = rise < -0.5 && k <= 2;
          if (rise > climb || k * metres + Math.max(0, rise * air) * 0.7 > REACH || (below && rise < -0.5) || (over > 1 && rise > 0.5)) continue;
          // Either straight up, across and straight down, or in a curve, for a lower ceiling at the ends.
          let across = this.free(x, z, y, high) && this.free(x + dx * k, z + dz * k, this.y[j], high), curve = rise > -2 && rise <= k * metres; // steeper than that it would go through the floor above
          for (let n = 0; n <= k && (across || curve); n++) {
            const feet = Math.min(high, y + 0.1 + n * metres, this.y[j] + 0.1 + (k - n) * metres);
            across &&= this.free(x + dx * n, z + dz * n, high, high);
            curve &&= this.free(x + dx * n, z + dz * n, feet, feet);
          }
          if (!across && !curve) continue;
          this.link(i, j, drop ? DROP : JUMP, k * metres * COST.metre + (drop ? 0 : COST.jump) + (rise > 1.9 / air || over > 1 ? COST.high : 0));
          if (rise < -0.5) below = true; else there = true;
          break;
        }
      }
    }
  }

  /** Where a lift pad leads: up to a higher floor, or over a wall and down again. */
  private flights(p: Pad, still: Box[], half: number): void {
    const starts = this.pad.flatMap((q, i) => (q === p ? [i] : [])), top = p.y + padHeight(p);
    for (let j = 0; j < this.x.length; j++) {
      const x = this.x[j], y = this.y[j], z = this.z[j], far = hypot(x - p.x, z - p.z);
      if (far < 1.5 || far > 8 || y > top + 1.2 || this.pad[j] || (x + z) & 1) continue;
      const high = Math.max(top - 0.5, y + 0.1), mid = v3(p.x, high + this.tall / 2, p.z);
      if (!this.free(x, z, y, high) || segBoxes(v3(p.x, p.y + 0.1, p.z), v3(0, high - p.y + this.tall), still) || segBoxes(mid, v3(x - p.x, 0, z - p.z), still, half)) continue;
      for (const i of starts) this.link(i, j, PAD, far * COST.metre);
    }
  }

  /** The place where somebody stands, or the nearest one below, or -1. */
  private place({ x, y, z }: V3): number {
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
  private left(link: number, target: number): number {
    const a = this.from[link], b = this.to[link], x = this.x[b] - this.x[a], z = this.z[b] - this.z[a], farX = this.x[target] - this.x[a], farZ = this.z[target] - this.z[a];
    return x * farZ - z * farX + (x * farX + z * farZ) * 0.013;
  }

  /** For each place the link that leads to this one. */
  private ways(target: number): Int32Array {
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
          const l = this.into[k], f = this.from[l], c = now + this.cost[l] + this.shut(l).length * COST.pane;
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

  /** Whether somebody can walk straight from place a to b, on the same height and past every pad and gate. */
  private straight(a: number, b: number): boolean {
    const dx = this.x[b] - this.x[a], dz = this.z[b] - this.z[a], n = Math.ceil(hypot(dx, dz) * 2);
    for (let k = 1; k < n; k++) {
      const i = this.spot(nearest(this.x[a] + (dx * k) / n), this.y[a], nearest(this.z[a] + (dz * k) / n));
      if (i < 0 || this.gate[i] || (this.pad[i] && this.pad[i] !== this.pad[b])) return false;
    }
    return true;
  }

  /** What to do next on the way to a place. null: there is no way, or it is right here. */
  next(from: V3, to: V3): Step | null {
    const a = this.place(from), b = this.place(to);
    if (a < 0 || b < 0 || a === b) return null;
    const next = this.ways(b), step = (to: number, how: number, pad?: Pad): Step => ({ x: this.x[to], z: this.z[to], floor: this.floor[to], how: KINDS[how], ...(pad && { pad }) });
    let at = a, pane: Box | undefined;
    for (let l = next[a]; l >= 0; l = next[at]) {
      const to = this.to[l], how = this.how[l];
      if (how === PAD) return step(to, how, this.pad[at]);
      if (how !== WALK && at === a) return step(to, how);
      pane = this.shut(l)[0]; // also when the way ends in front of it
      if (how !== WALK || (at !== a && !this.straight(a, to))) break;
      at = to;
      if (pane) break;
    }
    return at === a ? null : { ...step(at, WALK), ...(pane && { pane }) };
  }
}

const made = new WeakMap<Arena, Map<number, Paths>>();
/** The ways for somebody of this size through the arena as it is now. */
export function pathsOf(m: Match, size: number): Paths {
  const room = Math.max(1, Math.ceil(size * 2) / 2);
  let all = made.get(m.arena);
  if (!all) made.set(m.arena, all = new Map());
  let paths = all.get(room);
  if (!paths) all.set(room, paths = new Paths(m.arena, room));
  paths.leaveOut(m.panes);
  return paths;
}
