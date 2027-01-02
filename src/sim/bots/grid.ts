// Where somebody can stand in an arena, and what leads from one place to another. The search for a way is in paths.ts.
import { padHeight } from '../arenas/arenas.ts';
import type { Arena, Pad } from '../arenas/arenas.ts';
import { BODY, DT } from '../config.ts';
import { add, clamp, hypot, scale, segBoxes, v3 } from '../math.ts';
import type { Box, V3 } from '../math.ts';
import { gravityAt, progress } from '../mechanics.ts';
import type { Panes } from '../mechanics.ts';

/** Math.round goes up from 1.5 and from -1.5. Both sides of an arena need the same. */
export const nearest = (x: number): number => Math.sign(x) * Math.round(Math.abs(x));

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] as const;
export const WALK = 0, JUMP = 1, DROP = 2, PAD = 3, RIDE = 4, KINDS = ['walk', 'jump', 'drop', 'pad', 'ride'] as const;
/** How far two jumps carry somebody in normal air, with some room left. A jump up reaches less. */
const REACH = 9.2;
/** So many moments of its time decide how often a floor that moves is near enough. */
const MOMENTS = 24;
/** What a way costs, in fifths of a metre. A high jump costs so much that bots go to a lift pad when one is near. */
const COST = { metre: 5, jump: 12, high: 60, gate: 25, second: 45, tight: 6 };

/** Where somebody can stand in an arena, and what leads from one place to another. */
export class Grid {
  protected x: number[] = []; protected y: number[] = []; protected z: number[] = [];
  protected floor: Box[] = [];
  protected pad: (Pad | undefined)[] = [];
  protected tight: boolean[] = []; // room for the body and hardly more
  protected gate: boolean[] = []; // a block passes here
  /** Half the width and depth of the grid. The middle of the arena is the middle of a square. */
  protected w: number; protected d: number;
  /** For each square: the places in it from the highest to the lowest, and the boxes that reach into it. */
  protected at: number[][] = [];
  protected near: Box[][] = [];
  protected tall: number;
  protected half: number;
  protected large: boolean;
  protected arena: Arena;
  protected from: number[] = []; protected to: number[] = []; protected cost: number[] = []; protected how: number[] = [];
  /** The links that end at place i are into[first[i]] to into[first[i + 1] - 1]. Those from whole on are only there since some glass is broken. */
  protected first!: Int32Array; protected into!: Int32Array;
  protected whole = 0;
  /** The place of each floor that moves. */
  protected rides = new Map<Box, number>();
  /** Places whose floor of glass is broken, all that is broken, and the panes of the match that say so. */
  protected gone: boolean[] = [];
  protected broken: Box[] = [];
  /** The boxes that stand still and are whole, and all the room that the others move through. */
  protected still: Box[];
  protected swept: Box[];
  protected panes: Panes = [];
  /** By target: for each place the link to take, -1 if there is none. */
  protected known = new Map<number, Int32Array>();

  /** The rest of the work, a few milliseconds at a time. */
  protected work: Generator;

  /** size: of the player who wants to walk here. later: `go` does the work bit by bit. */
  constructor(arena: Arena, size: number, later = false) {
    const { boxes } = arena;
    this.arena = arena;
    const still = this.still = boxes.filter((b) => !b.move), far = (k: 'x' | 'z'): number => Math.ceil(Math.max(...still.map((b) => Math.max(-b.min[k], b.max[k]))));
    this.swept = boxes.flatMap(({ min, max, move: d, kind }) => (d ? [{ kind, min: v3(min.x + Math.min(0, d.x), min.y + Math.min(0, d.y), min.z + Math.min(0, d.z)), max: v3(max.x + Math.max(0, d.x), max.y + Math.max(0, d.y), max.z + Math.max(0, d.z)) }] : []));
    this.w = far('x');
    this.d = far('z');
    this.tall = BODY.height * size;
    this.large = size > 1;
    this.half = this.large ? BODY.half * size + 0.01 : 0.45;
    const across = 2 * this.w + 1;
    for (let i = 0; i < across * (2 * this.d + 1); i++) { this.near.push([]); this.at.push([]); }
    for (const b of still) {
      const room = this.room(b) + (this.large ? 0.5 : 0);
      for (let z = Math.floor(b.min.z - room) + 1; z < b.max.z + room; z++) for (let x = Math.floor(b.min.x - room) + 1; x < b.max.x + room; x++) this.near[this.square(x, z)]?.push(b);
    }
    this.work = this.build(arena, size);
    if (!later) this.finish();
  }

  go(): void { this.work.next(); }
  finish(): void { while (!this.work.next().done); }

  protected *build(arena: Arena, size: number): Generator {
    const { still, half } = this;
    for (let z = -this.d; z <= this.d; z++) for (let x = -this.w; x <= this.w; x++) {
      if (x === -this.w && z % 8 === 0) yield;
      const near = this.near[this.square(x, z)], floors = near.filter((b) => b.kind === 'floor');
      for (const f of floors.sort((a, b) => b.max.y - a.max.y)) {
        const y = f.max.y, on = (px: number, pz: number): boolean => near.some((b) => Math.abs(b.max.y - y) < 0.05 && px >= b.min.x && px <= b.max.x && pz >= b.min.z && pz <= b.max.z);
        if (this.spot(x, y, z) >= 0) continue;
        const stands = (px: number, pz: number): boolean => px >= f.min.x && px <= f.max.x && pz >= f.min.z && pz <= f.max.z && this.free(px, pz, y, y) && [-0.2, 0.2].every((a) => on(px + a, pz + a) && on(px + a, pz - a));
        const place = stands(x, z) ? [x, z] : this.large && this.aside(x, y, z, stands);
        if (!place) continue;
        this.at[this.square(x, z)].push(this.x.length);
        this.x.push(place[0]); this.y.push(y); this.z.push(place[1]); this.floor.push(f);
        // A body that does not get to the middle of a pad has to stand on it right here.
        const over = (p: Pad): number => (this.large && !this.free(p.x, p.z, p.y, p.y) ? -0.05 : 0.3);
        this.pad.push(arena.pads?.find((p) => Math.abs(p.y - y) < 0.05 && Math.abs(p.x - place[0]) < p.w / 2 + over(p) && Math.abs(p.z - place[1]) < p.d / 2 + over(p)));
      }
    }
    yield;
    // Who only just fits is held up by the next corner, so ways keep away from there where they can.
    const wide = 0.6 * size;
    this.x.forEach((x, i) => {
      const y = this.y[i], z = this.z[i];
      this.tight[i] = still.some(({ min, max }) => max.y > y + 0.05 && min.y < y + this.tall && x > min.x - wide && x < max.x + wide && z > min.z - wide && z < max.z + wide);
    });
    for (const { min, max, move, kind } of arena.boxes) {
      if (!move || kind === 'floor') continue;
      const reach = (k: 'x' | 'y' | 'z', at: number, low: number, high: number): boolean => at + high > min[k] + Math.min(0, move[k]) && at - low < max[k] + Math.max(0, move[k]);
      this.x.forEach((x, i) => { this.gate[i] ||= reach('x', x, half, half) && reach('z', this.z[i], half, half) && reach('y', this.y[i], -0.05, this.tall); });
    }
    for (let i = 0; i < this.x.length; i++) {
      if (i % 200 === 0) yield;
      if (!this.pad[i]) this.walks(i, arena);
    }
    yield;
    const reached = new Set(this.to);
    for (const p of arena.pads ?? []) this.flights(p, still, 0.45 * size, reached);
    yield;
    yield* this.boarding(arena, 0.45 * size);
    this.whole = this.to.length;
    this.sort();
  }

  /** Sorts the links by where they end, because every search starts at the end. */
  protected sort(): void {
    this.first = new Int32Array(this.x.length + 1);
    this.into = new Int32Array(this.to.length);
    for (const t of this.to) this.first[t + 1]++;
    for (let i = 0; i < this.x.length; i++) this.first[i + 1] += this.first[i];
    const next = this.first.slice();
    this.to.forEach((t, l) => { this.into[next[t]++] = l; });
  }

  /**
   * Takes away the places on broken floors, opens broken walls, and looks for jumps across the hole or down through it. shortcut: through a broken wall, bots jump only from right beside it,
   * because to search all ways again takes too long for the middle of a fight. Without a way, bots go straight on and find that out themselves.
   */
  leaveOut(panes: Panes): void {
    if (panes === this.panes) return;
    this.panes = panes;
    const broken = panes.flatMap(([i, hp]) => (hp <= 0 ? [this.arena.boxes[i]] : [])), gone = this.floor.map((f) => broken.includes(f));
    if (broken.length === this.broken.length && broken.every((b) => this.broken.includes(b))) return;
    this.known.clear();
    if (this.broken.some((b) => !broken.includes(b))) { // a new fight
      for (const list of [this.from, this.to, this.how, this.cost]) list.length = this.whole;
      this.gone = [];
      this.broken = [];
    }
    const open = broken.filter((b) => b.kind !== 'floor' && !this.broken.includes(b));
    this.broken = broken;
    const old = this.gone, again = new Set<number>(), side = (a: number, b: number): number => Math.sign(nearest(b) - nearest(a));
    this.gone = gone;
    this.still = this.arena.boxes.filter((b) => !b.move && !broken.includes(b));
    // Every way that ended there now goes on in the same direction.
    gone.forEach((g, t) => {
      if (g && !old[t]) for (const l of this.into.subarray(this.first[t], this.first[t + 1])) { const f = this.from[l]; if (l < this.to.length && this.how[l] < PAD && !gone[f]) again.add(f * 9 + side(this.x[f], this.x[t]) * 3 + side(this.z[f], this.z[t]) + 4); }
    });
    const near = this.half + 1.05; // the last places before the glass, for a body of any size. Below it, as far as two jumps reach
    for (const { min, max } of open) this.x.forEach((x, i) => {
      if (!gone[i] && !this.pad[i] && !this.floor[i].move && this.y[i] < max.y && this.y[i] > min.y - 3.3 && x > min.x - near && x < max.x + near && this.z[i] > min.z - near && this.z[i] < max.z + near) { this.through(i); this.walks(i, this.arena); }
    });
    for (const a of again) { const d = a % 9; this.walks((a - d) / 9, this.arena, [[Math.floor(d / 3) - 1, (d % 3) - 1]]); }
    this.sort();
  }

  protected square(x: number, z: number): number { return Math.abs(x) > this.w || Math.abs(z) > this.d ? -1 : x + this.w + (z + this.d) * (2 * this.w + 1); }

  /** The place in this square at this height, or -1. */
  protected spot(x: number, y: number, z: number): number { return this.at[this.square(x, z)]?.find((i) => !this.gone[i] && Math.abs(this.y[i] - y) < 0.05) ?? -1; }

  /** How near to this box the middle of a body comes. Who touches a bouncy one is thrown away. */
  protected room(b: Box): number { return b.bouncy ? this.half + 0.4 : this.half; }

  /** Whether a player has room here with the feet anywhere between these heights. */
  protected free(x: number, z: number, low: number, high: number): boolean {
    return !(this.near[this.square(nearest(x), nearest(z))] ?? []).some((b) => {
      if (b.max.y <= low + 0.05 || b.min.y >= high + this.tall || this.broken.includes(b)) return false;
      const room = this.room(b);
      return !this.large || (x > b.min.x - room && x < b.max.x + room && z > b.min.z - room && z < b.max.z + room);
    });
  }

  /** Where a large body has room in this square, close beside a block, when it has none in the middle. Otherwise most of the narrow ways would be missing. */
  protected aside(x: number, y: number, z: number, stands: (x: number, z: number) => boolean): [number, number] | null {
    const xs = [x], zs = [z];
    for (const b of this.near[this.square(x, z)]) {
      if (b.max.y <= y + 0.05 || b.min.y >= y + this.tall) continue;
      xs.push(b.min.x - this.room(b), b.max.x + this.room(b));
      zs.push(b.min.z - this.room(b), b.max.z + this.room(b));
    }
    let best: [number, number] | null = null, least = Infinity;
    for (const px of xs) for (const pz of zs) {
      const off = hypot(px - x, pz - z) + (x * pz - z * px) * 1e-6; // of two equally near ones the same on both sides of the arena
      if (Math.abs(px - x) < 0.5 && Math.abs(pz - z) < 0.5 && off < least && stands(px, pz)) { least = off; best = [px, pz]; }
    }
    return best;
  }

  /** Whether somebody gets on foot from one place to the next one, also when a block pushes them aside on the way. */
  protected passes(i: number, j: number): boolean {
    const ax = this.x[i], az = this.z[i], bx = this.x[j], bz = this.z[j], y = this.y[i];
    if (!this.large || (ax % 1 === 0 && az % 1 === 0 && bx % 1 === 0 && bz % 1 === 0)) return true;
    const line = (cx: number, cz: number, dx: number, dz: number): boolean => [0.35, 0.7, 1].every((t) => this.free(cx + (dx - cx) * t, cz + (dz - cz) * t, y, y));
    return line(ax, az, bx, bz) || (line(ax, az, bx, az) && line(bx, az, bx, bz)) || (line(ax, az, ax, bz) && line(ax, bz, bx, bz));
  }

  protected link(from: number, to: number, how: number, cost: number): void { this.from.push(from); this.to.push(to); this.how.push(how); this.cost.push(Math.round(cost)); }

  /** Straight on, over the squares where a wall of glass has stood, to the place behind them. */
  protected through(i: number): void {
    const y = this.y[i];
    for (const [dx, dz] of DIRS.slice(0, 4)) for (let k = 1; k < 5; k++) {
      const x = nearest(this.x[i]) + dx * k, z = nearest(this.z[i]) + dz * k, to = this.spot(x, y, z);
      if (to >= 0 && k > 1) this.link(i, to, WALK, k * COST.metre);
      if (to >= 0 || !this.free(x, z, y, y) || !this.near[this.square(x, z)]?.some((b) => b.kind === 'floor' && !this.broken.includes(b) && Math.abs(b.max.y - y) < 0.05 && x >= b.min.x && x <= b.max.x && z >= b.min.z && z <= b.max.z)) break;
    }
  }

  /** Where somebody gets from here on foot. */
  protected walks(i: number, arena: Arena, dirs: readonly (readonly [number, number])[] = DIRS): void {
    const x = nearest(this.x[i]), y = this.y[i], z = nearest(this.z[i]), air = gravityAt(arena, v3(x, y, z)), climb = 3.3 / air + 0.01, hop = 1.9 / air + 0.01; // what two jumps and one reach. 0.01: Snack Machine is 3.3000000000000007 m from shelf to shelf
    for (const [dx, dz] of dirs) {
      const metres = dx && dz ? 1.4 : 1, beside = this.spot(x + dx, y, z + dz);
      if (beside >= 0 && this.passes(i, beside)) {
        if (this.spot(x + dx, y, z) >= 0 && this.spot(x, y, z + dz) >= 0) this.link(i, beside, WALK, metres * COST.metre + (this.gate[beside] ? COST.gate : 0) + (this.tight[beside] ? COST.tight : 0));
        continue;
      }
      let there = false, below = false;
      // First as low as possible, then over a low block.
      for (const over of this.large ? [0.1, 1.6, 2.4] : [0.1, 1.6]) for (let k = beside >= 0 ? 2 : 1; k * metres <= (over > 2 ? 6 : over > 1 ? 4 : REACH) && !there; k++) {
        const to = this.at[this.square(x + dx * k, z + dz * k)];
        if (!to || (over > 1 && below)) break;
        for (const j of to) {
          const long = k * metres > 4.5, rise = this.y[j] - y, high = Math.max(y, this.y[j]) + over, drop = rise < -0.5 && k <= 2;
          if (this.gone[j] || rise > climb || k * metres + Math.max(0, rise * air) * 0.7 > REACH || (below && rise < -0.5) || (over > 1 && rise > 0.5)) continue;
          // Either straight up, across and straight down, or in a curve, for a lower ceiling at the ends.
          const ax = this.x[i], az = this.z[i], wx = this.x[j] - ax, wz = this.z[j] - az;
          let across = this.free(ax, az, y, high) && this.free(ax + wx, az + wz, this.y[j], high), curve = rise > -2 && rise <= k * metres && !long; // steeper than that it would go through the floor above
          for (const by of this.large ? [1, 0.5] : [1]) for (let n = 0; n <= k && (across || curve); n += by) { // the few squares first, because they rule out most jumps
            const feet = Math.min(high, y + 0.1 + n * metres, this.y[j] + 0.1 + (k - n) * metres);
            across &&= this.free(ax + (wx * n) / k, az + (wz * n) / k, high, long ? Math.max(high, y + 2) : high);
            curve &&= this.free(ax + (wx * n) / k, az + (wz * n) / k, feet, feet);
          }
          if (!across && !curve) continue;
          const from = v3(ax, high + this.tall / 2, az), way = v3(wx, 0, wz);
          if (across && !curve && segBoxes(from, way, this.still, this.tall * (this.large ? 0.3 : 1 / 3))) continue; // a corner between two squares
          this.link(i, j, drop ? DROP : JUMP, k * metres * COST.metre + (drop ? 0 : COST.jump) + (rise > hop || over > 1 || segBoxes(from, way, this.swept, this.tall / 3) ? COST.high : 0));
          if (rise < -0.5) below = true; else there = true;
          break;
        }
      }
    }
  }

  /** Where a lift pad leads: up to a higher floor, or over a wall and down again. */
  protected flights(p: Pad, still: Box[], half: number, reached: Set<number>): void {
    const starts = this.pad.flatMap((q, i) => (q === p ? [i] : [])), top = p.y + padHeight(p);
    for (let j = 0; j < this.x.length; j++) {
      const x = this.x[j], y = this.y[j], z = this.z[j], far = hypot(x - p.x, z - p.z);
      if (far < 1.5 || far > 8 || y > top + 1.2 || this.pad[j] || ((nearest(x) + nearest(z)) & 1 && reached.has(j))) continue; // every other place is enough, but for one that nothing else reaches
      const high = Math.max(top - 0.5, y + 0.1), mid = v3(p.x, high + this.tall / 2, p.z);
      if (!this.free(x, z, y, high) || segBoxes(v3(p.x, p.y + 0.1, p.z), v3(0, high - p.y + this.tall), still) || segBoxes(mid, v3(x - p.x, 0, z - p.z), still, half)) continue;
      for (const i of starts) this.link(i, j, PAD, far * COST.metre);
    }
  }

  /** Ways onto each floor that moves and off it, from every edge, from right beside it and from the others that move. */
  protected *boarding(arena: Arena, half: number): Generator {
    const others = this.x.flatMap((_, i) => (this.pad[i] ? [] : [i])), ends = this.x.map((x, i) => { const p = v3(x, this.y[i], this.z[i]); return [p, p]; });
    const reach = this.x.map((x, i) => (DIRS.some(([dx, dz]) => this.spot(nearest(x) + dx, this.y[i], nearest(this.z[i]) + dz) < 0) ? 6 : 1.5));
    /** Two corners of a floor at one of so many moments of a time. */
    const at = ({ min, max, move }: Box, k: number, time: number): V3[] => { const by = scale(move!, progress(move!, Math.round((time * k) / MOMENTS / DT)).f); return [add(min, by), add(max, by)]; };
    /** Everywhere it comes to, seen from above. */
    const all = ({ min, max, move }: Box): V3[] => [v3(min.x + Math.min(0, move!.x), 0, min.z + Math.min(0, move!.z)), v3(max.x + Math.max(0, move!.x), 0, max.z + Math.max(0, move!.z))];
    // Stairs of floors that lie on each other and move together, as in Squeeze Box: nobody rides one of their steps, people just walk over them.
    const stair = (b: Box): boolean => arena.boxes.some((o) => o !== b && o.move && o.kind === 'floor' && (['x', 'y', 'z', 'period', 'phase'] as const).every((k) => o.move![k] === b.move![k]) && o.min.x < b.max.x && o.max.x > b.min.x && o.min.z < b.max.z && o.max.z > b.min.z);
    for (const b of arena.boxes) {
      if (!b.move || b.kind !== 'floor' || stair(b)) continue;
      const i = this.x.length, { period } = b.move, [from, to] = all(b), own = Array.from({ length: MOMENTS }, (_, k) => at(b, k, period));
      this.x.push((b.min.x + b.max.x) / 2); this.y.push(b.max.y); this.z.push((b.min.z + b.max.z) / 2); this.floor.push(b); this.pad.push(undefined);
      this.rides.set(b, i);
      for (const j of others) {
        const other = this.floor[j], moves = other.move, wide = reach[j] ?? 6, [first, last] = moves ? all(other) : ends[j];
        if (first.x > to.x + wide || last.x < from.x - wide || first.z > to.z + wide || last.z < from.z - wide) continue;
        // How often one can jump on and off, and when the two are nearest.
        const time = Math.max(period, (moves?.period ?? 0) * 2), can = (far: number, up: number): boolean => far < wide && up < 3 && up > -8 && far < 6 - Math.max(0, up);
        let on = 0, off = 0, near = Infinity, line: V3[] = [], rise = 0;
        for (let k = 0; k < MOMENTS; k++) {
          const [min, max] = moves ? at(b, k, time) : own[k], [low, high] = moves ? at(other, k, time) : ends[j], up = max.y - high.y;
          const far = hypot(Math.max(0, min.x - high.x, low.x - max.x), Math.max(0, min.z - high.z, low.z - max.z)), a = can(far, up), o = can(far, -up);
          if (a) on++;
          if (o) off++;
          if (!(a || o) || far + Math.abs(up) >= near) continue;
          near = far + Math.abs(up);
          rise = up;
          const x = clamp((min.x + max.x) / 2, low.x, high.x), z = clamp((min.z + max.z) / 2, low.z, high.z);
          line = [v3(x, high.y + 0.2 + this.tall / 2, z), v3(clamp(x, min.x, max.x), max.y + 0.2 + this.tall / 2, clamp(z, min.z, max.z))];
        }
        if (near === Infinity) continue;
        // Up beside the higher one, then across.
        const [a, c] = line, y = Math.max(a.y, c.y), under = rise > 0 ? a : c;
        if (segBoxes(under, v3(0, y - under.y, 0), this.still, half) || segBoxes(v3(a.x, y, a.z), v3(c.x - a.x, 0, c.z - a.z), this.still, half)) continue;
        const cost = (often: number): number => near * COST.metre + COST.jump + (1 - often / MOMENTS) * time * 0.5 * COST.second;
        if (on) this.link(j, i, RIDE, cost(on));
        if (off) this.link(i, j, RIDE, cost(off));
      }
      others.push(i);
      yield;
    }
  }
}
