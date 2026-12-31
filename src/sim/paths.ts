import { padHeight } from './arenas.ts';
import type { Arena, Pad } from './arenas.ts';
import { BODY, DT } from './config.ts';
import { add, clamp, hypot, scale, segBoxes, v3 } from './math.ts';
import type { Box, V3 } from './math.ts';
import { gravityAt, progress } from './mechanics.ts';
import type { Panes } from './mechanics.ts';
import type { Match } from './match.ts';

/** Math.round goes up from 1.5 and from -1.5. Both sides of an arena need the same. */
const nearest = (x: number): number => Math.sign(x) * Math.round(Math.abs(x));

/**
 * The next stretch of a way: straight to x, z. drop: just walk over the edge. pad: the lift pad to step on first. ride: onto a floor that moves or off it, as soon as it is near enough.
 * pane: the wall of glass that has to break first.
 */
export interface Step { x: number; z: number; floor: Box; how: 'walk' | 'jump' | 'drop' | 'pad' | 'ride'; pad?: Pad; pane?: Box }

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] as const;
const WALK = 0, JUMP = 1, DROP = 2, PAD = 3, RIDE = 4, KINDS = ['walk', 'jump', 'drop', 'pad', 'ride'] as const;
/** How far two jumps carry somebody in normal air, with some room left. A jump up reaches less. */
const REACH = 9.2;
/** So many moments of its time decide how often a floor that moves is near enough. */
const MOMENTS = 24;
/** What a way costs, in fifths of a metre. A high jump costs so much that bots go to a lift pad when one is near. pane: a wall of glass that is shot away. */
const COST = { metre: 5, jump: 12, high: 60, gate: 25, second: 45, tight: 6, pane: 80 };

/**
 * The places in an arena where somebody can stand, one for each square metre and floor, and the ways between them: walking,
 * dropping, jumping and lift pads. A floor that moves is one more place, and to wait for it counts as a long way. So does a way
 * through a block that moves.
 */
export class Paths {
  private x: number[] = []; private y: number[] = []; private z: number[] = [];
  private floor: Box[] = [];
  private pad: (Pad | undefined)[] = [];
  private tight: boolean[] = []; // room for the body and hardly more
  private gate: boolean[] = []; // a block passes here
  /** Half the width and depth of the grid. The middle of the arena is the middle of a square. */
  private w: number; private d: number;
  /** For each square: the places in it from the highest to the lowest, and the boxes that reach into it. */
  private at: number[][] = [];
  private near: Box[][] = [];
  private tall: number;
  private half: number;
  private large: boolean;
  private arena: Arena;
  private from: number[] = []; private to: number[] = []; private cost: number[] = []; private how: number[] = [];
  /** The walls of glass that a link goes through. Most have none. */
  private through: (Box[] | undefined)[] = [];
  /** The links that end at place i are into[first[i]] to into[first[i + 1] - 1]. Those from whole on are only there since some glass is broken. */
  private first!: Int32Array; private into!: Int32Array;
  private whole = 0;
  /** The place of each floor that moves. */
  private rides = new Map<Box, number>();
  /** Places whose floor of glass is broken, all that is broken, and the panes of the match that say so. */
  private gone: boolean[] = [];
  private broken: Box[] = [];
  /** The boxes that stand still and are whole, and all the room that the others move through. */
  private still: Box[];
  private swept: Box[];
  private panes: Panes = [];
  /** By target: for each place the link to take, -1 if there is none. */
  private known = new Map<number, Int32Array>();

  /** The rest of the work, a few milliseconds at a time. */
  private work: Generator;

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

  private *build(arena: Arena, size: number): Generator {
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
    for (const p of arena.pads ?? []) this.flights(p, still, 0.45 * size);
    yield;
    yield* this.boarding(arena, 0.45 * size);
    this.whole = this.to.length;
    this.sort();
  }

  /** Sorts the links by where they end, because every search starts at the end. */
  private sort(): void {
    this.first = new Int32Array(this.x.length + 1);
    this.into = new Int32Array(this.to.length);
    for (const t of this.to) this.first[t + 1]++;
    for (let i = 0; i < this.x.length; i++) this.first[i + 1] += this.first[i];
    const next = this.first.slice();
    this.to.forEach((t, l) => { this.into[next[t]++] = l; });
  }

  /**
   * Takes away the places on broken floors, opens broken walls, and looks for jumps across the hole or down through it. shortcut: nobody jumps through a broken wall,
   * because to search all ways again takes too long for the middle of a fight. Without a way, bots go straight on and find that out themselves.
   */
  leaveOut(panes: Panes): void {
    if (panes === this.panes) return;
    this.panes = panes;
    const broken = panes.flatMap(([i, hp]) => (hp <= 0 ? [this.arena.boxes[i]] : [])), gone = this.floor.map((f) => broken.includes(f));
    if (broken.length === this.broken.length && broken.every((b) => this.broken.includes(b))) return;
    this.broken = broken;
    this.known.clear();
    if (gone.every((g, i) => g === !!this.gone[i])) return;
    if (this.gone.some((g, i) => g && !gone[i])) { // a new fight
      for (const list of [this.from, this.to, this.how, this.cost, this.through]) list.length = this.whole;
      this.gone = [];
    }
    const old = this.gone, again = new Set<number>(), side = (a: number, b: number): number => Math.sign(nearest(b) - nearest(a));
    this.gone = gone;
    this.still = this.arena.boxes.filter((b) => !b.move && !broken.includes(b));
    // Every way that ended there now goes on in the same direction.
    gone.forEach((g, t) => {
      if (g && !old[t]) for (const l of this.into.subarray(this.first[t], this.first[t + 1])) { const f = this.from[l]; if (l < this.to.length && this.how[l] < PAD && !gone[f]) again.add(f * 9 + side(this.x[f], this.x[t]) * 3 + side(this.z[f], this.z[t]) + 4); }
    });
    for (const a of again) { const d = a % 9; this.walks((a - d) / 9, this.arena, [[Math.floor(d / 3) - 1, (d % 3) - 1]]); }
    this.sort();
  }

  private square(x: number, z: number): number { return Math.abs(x) > this.w || Math.abs(z) > this.d ? -1 : x + this.w + (z + this.d) * (2 * this.w + 1); }

  /** The place in this square at this height, or -1. */
  private spot(x: number, y: number, z: number): number { return this.at[this.square(x, z)]?.find((i) => !this.gone[i] && Math.abs(this.y[i] - y) < 0.05) ?? -1; }

  /** How near to this box the middle of a body comes. Who touches a bouncy one is thrown away. */
  private room(b: Box): number { return b.bouncy ? this.half + 0.4 : this.half; }

  /** Whether a player has room here with the feet anywhere between these heights. */
  private free(x: number, z: number, low: number, high: number): boolean {
    return !(this.near[this.square(nearest(x), nearest(z))] ?? []).some((b) => {
      if (b.max.y <= low + 0.05 || b.min.y >= high + this.tall || this.broken.includes(b)) return false;
      const room = this.room(b);
      return !this.large || (x > b.min.x - room && x < b.max.x + room && z > b.min.z - room && z < b.max.z + room);
    });
  }

  /** Where a large body has room in this square, close beside a block, when it has none in the middle. Otherwise most of the narrow ways would be missing. */
  private aside(x: number, y: number, z: number, stands: (x: number, z: number) => boolean): [number, number] | null {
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
  private passes(i: number, j: number): boolean {
    const ax = this.x[i], az = this.z[i], bx = this.x[j], bz = this.z[j], y = this.y[i];
    if (!this.large || (ax % 1 === 0 && az % 1 === 0 && bx % 1 === 0 && bz % 1 === 0)) return true;
    const line = (cx: number, cz: number, dx: number, dz: number): boolean => [0.35, 0.7, 1].every((t) => this.free(cx + (dx - cx) * t, cz + (dz - cz) * t, y, y));
    return line(ax, az, bx, bz) || (line(ax, az, bx, az) && line(bx, az, bx, bz)) || (line(ax, az, ax, bz) && line(ax, bz, bx, bz));
  }

  private link(from: number, to: number, how: number, cost: number): void { this.from.push(from); this.to.push(to); this.how.push(how); this.cost.push(Math.round(cost)); }

  /** The walls of glass that a link goes through and that still stand. */
  private shut(link: number): Box[] { return this.through[link]?.filter((b) => !this.broken.includes(b)) ?? []; }

  /** Straight through a wall of glass to the place behind it. */
  private smash(i: number, dx: number, dz: number): void {
    const y = this.y[i], walls = new Set<Box>();
    for (let k = 1; k < 5; k++) {
      const x = nearest(this.x[i]) + dx * k, z = nearest(this.z[i]) + dz * k, near = this.near[this.square(x, z)] ?? [], to = this.spot(x, y, z);
      if (to >= 0) {
        if (walls.size) { this.through[this.to.length] = [...walls]; this.link(i, to, WALK, k * COST.metre); }
        return;
      }
      if (!near.some((b) => Math.abs(b.max.y - y) < 0.05 && b.kind === 'floor' && x >= b.min.x && x <= b.max.x && z >= b.min.z && z <= b.max.z)) return;
      for (const b of near) if (b.max.y > y + 0.05 && b.min.y < y + this.tall && x > b.min.x - this.room(b) && x < b.max.x + this.room(b) && z > b.min.z - this.room(b) && z < b.max.z + this.room(b)) { if (!b.glass || b.kind === 'floor') return; walls.add(b); }
    }
  }

  /** Where somebody gets from here on foot. */
  private walks(i: number, arena: Arena, dirs: readonly (readonly [number, number])[] = DIRS): void {
    const x = nearest(this.x[i]), y = this.y[i], z = nearest(this.z[i]), air = gravityAt(arena, v3(x, y, z)), climb = 3.3 / air + 0.01; // 0.01: Snack Machine is 3.3000000000000007 m from shelf to shelf
    for (const [dx, dz] of dirs) {
      const metres = dx && dz ? 1.4 : 1, beside = this.spot(x + dx, y, z + dz);
      if (beside >= 0 && this.passes(i, beside)) {
        if (this.spot(x + dx, y, z) >= 0 && this.spot(x, y, z + dz) >= 0) this.link(i, beside, WALK, metres * COST.metre + (this.gate[beside] ? COST.gate : 0) + (this.tight[beside] ? COST.tight : 0));
        continue;
      }
      if (!dx || !dz) this.smash(i, dx, dz);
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
          this.link(i, j, drop ? DROP : JUMP, k * metres * COST.metre + (drop ? 0 : COST.jump) + (rise > 1.9 / air || over > 1 || segBoxes(from, way, this.swept, this.tall / 3) ? COST.high : 0));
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
      if (far < 1.5 || far > 8 || y > top + 1.2 || this.pad[j] || (nearest(x) + nearest(z)) & 1) continue;
      const high = Math.max(top - 0.5, y + 0.1), mid = v3(p.x, high + this.tall / 2, p.z);
      if (!this.free(x, z, y, high) || segBoxes(v3(p.x, p.y + 0.1, p.z), v3(0, high - p.y + this.tall), still) || segBoxes(mid, v3(x - p.x, 0, z - p.z), still, half)) continue;
      for (const i of starts) this.link(i, j, PAD, far * COST.metre);
    }
  }

  /** Ways onto each floor that moves and off it, from every edge, from right beside it and from the others that move. */
  private *boarding(arena: Arena, half: number): Generator {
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

  /** Whether somebody can walk straight from place a to b, on the same height and past every pad, gate and tight place. */
  private straight(a: number, b: number): boolean {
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
    let at = a, pane: Box | undefined;
    for (let l = next[a]; l >= 0; l = next[at]) {
      const to = this.to[l], how = this.how[l];
      if (how === PAD) {
        const pad = this.pad[at]!; // a block can stand so near to it that a large body does not get to its middle
        return step(to, how, !this.large || this.free(pad.x, pad.z, pad.y, pad.y) ? pad : { ...pad, x: this.x[at], z: this.z[at] });
      }
      if (how === JUMP && at === a) { // not right at the edge, when the way goes on in the same direction
        const on = next[to] >= 0 && this.how[next[to]] === WALK && !this.shut(next[to]).length ? this.to[next[to]] : to, same = (k: 'x' | 'z'): boolean => Math.sign(nearest(this[k][on]) - nearest(this[k][to])) === Math.sign(nearest(this[k][to]) - nearest(this[k][a]));
        return step(same('x') && same('z') ? on : to, how);
      }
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
