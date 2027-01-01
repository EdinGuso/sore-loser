// What a bot remembers, and what it knows about the ground. Ground, Walker and Bot are one class in three steps, each in its own file.
import type { Pad } from '../arenas/arenas.ts';
import { BOT, DT } from '../config.ts';
import { add, clamp, hypot, lerp, makeRng, scale, v3 } from '../math.ts';
import type { Box, V3 } from '../math.ts';
import { progress } from '../mechanics.ts';
import type { Bullet, Match, Player } from '../match/match.ts';
import type { Step } from './paths.ts';

export const inside = (b: Box, x: number, z: number, pad = 0): boolean =>
  x > b.min.x - pad && x < b.max.x + pad && z > b.min.z - pad && z < b.max.z + pad;

type Room = Pick<Box, 'min' | 'max'>;
/** Gap between two platforms seen from above, or between a platform and a place. */
export const gap = (a: Room, b: Room): number =>
  hypot(Math.max(0, a.min.x - b.max.x, b.min.x - a.max.x), Math.max(0, a.min.z - b.max.z, b.min.z - a.max.z));

/** What a bot remembers, and what it knows about the ground around it. */
export class Ground {
  protected seen: { pos: V3; vel: V3; grounded: boolean }[] = [];
  protected aim = v3();
  protected err = v3();
  protected errTo = v3();
  protected errT = 0;
  /** Where it walks right now. pad: the lift pad that leads there. how: set on the stretches of a way that was searched. */
  protected goal: Omit<Step, 'how'> & Partial<Step> | null = null;
  /** The end of that way, null while it walks straight to its goal. */
  protected way: V3 | null = null;
  protected hunts = false; // on the way to somebody it does not see
  protected blind = 0; // seconds since it saw its opponent
  protected wayT = 0;
  protected goalT = 0;
  protected backT = 0; // so long it backs away from somebody near, without a look at the ground behind it
  protected slipT = 0; // since when it has been beyond an edge that it backed over
  protected stuck = 0;
  protected barred = false; // it jumps because something is in the way
  /** Where it was when it last got on, and for how long it has not since. */
  protected last = v3();
  protected held = 0;
  protected burst = 0;
  protected rest = 0.5;
  protected judged = new Set<number>();
  protected lifted = false; // since a pad threw it up, it has not stood anywhere
  protected fell = false; // since it fell, it has not stood anywhere
  protected fallPlan: 'none' | 'block' | 'panic' = 'none';
  protected fight = -1;
  protected solid: Box[] = []; // what it cannot see through
  protected target: Player | null = null;
  protected targetT = 0;
  /** Which doll it takes for its target, or by chance the right one, and whether it shoots at it. */
  protected guess = { pos: v3(), shoots: false, time: 0 };
  /** Somebody over a lift pad: whether they rise, where it last saw them turn round up there, and whether the pad has thrown them up once more since. */
  protected bounce: { pad?: Pad; rises: boolean; top: V3 | null; again: boolean } = { rises: false, top: null, again: false };
  protected pickT = 0;
  /** Slime and open Vacuum Cleaners of enemies that it has noticed, which way it goes because of them, and how long until it thinks about that again. */
  protected perils: Bullet[] = [];
  protected away: { x: number; z: number } | null = null;
  protected awayT = 0;
  protected skill = BOT;
  protected aims: V3[] = []; // where it aimed lately, seen from the target, to know whether the aim is steady
  protected rng: () => number; // its own sequence, so a recorded match replays without the bot

  constructor(seed: number) { this.rng = makeRng(seed); }

  protected groundBelow(boxes: Box[], x: number, y: number, z: number, depth: number, pad = 0): boolean {
    return boxes.some((b) => inside(b, x, z, pad) && b.max.y <= y + 0.6 && b.max.y >= y - depth);
  }

  /** The longest stretch without anything below on the straight way from here to x, z. y: the higher end of it. */
  protected hole(boxes: Box[], { x: fromX, z: fromZ }: V3, x: number, y: number, z: number): number {
    const far = hypot(x - fromX, z - fromZ), n = Math.ceil(far * 4) || 1;
    let most = 0, air = 0;
    for (let k = 0; k <= n; k++) {
      air = this.groundBelow(boxes, lerp(fromX, x, k / n), y, lerp(fromZ, z, k / n), 12, -0.3) ? 0 : air + 1;
      most = Math.max(most, air);
    }
    return (most / n) * far;
  }

  /** How far two jumps reach to this platform. Slower or heavier players reach less, but always the next island. Light air on the way helps. */
  protected far(m: Match, me: Player, { min, max }: Box): number {
    return clamp((7.5 * m.rules.speed) / 100 / Math.min(m.gravityAt(me.pos), m.gravityAt(v3((min.x + max.x) / 2, max.y, (min.z + max.z) / 2))), 5.5, 14) - Math.max(0, max.y - me.pos.y) * 0.7;
  }

  /** The moving floor at the feet of somebody. */
  protected under({ boxes }: Match, { x, y, z }: V3): Box | undefined {
    return boxes.find((b) => b.src !== undefined && b.kind === 'floor' && inside(b, x, z, 0.3) && Math.abs(b.max.y - y) < 0.6);
  }

  /** Whether a jump to this platform arrives. It counts where the platform is at the end of the jump, 0.75 s later. While a lift still brings the two closer, it waits. */
  protected ready(m: Match, me: Player, f: Box): boolean {
    const goes = (b?: Box): V3 => { const move = m.arena.boxes[b?.src!]?.move; return move ? scale(move, progress(move, m.clock + 0.75 / DT).f - progress(move, Math.max(0, m.clock)).f) : v3(); };
    const by = goes(f), now = f.max.y - me.pos.y, rise = now + by.y;
    if (now > 1 && rise - goes(this.under(m, me.pos)).y < now - 0.1) return false;
    return rise < 3 / m.gravityAt(me.pos) && gap({ min: add(f.min, by), max: add(f.max, by) }, { min: me.pos, max: me.pos }) < this.far(m, me, f);
  }

  /** The distance this bot likes, which depends on what it and the opponent have. */
  protected wanted(me: Player, foe: Player): number {
    const s = me.stats;
    if (foe.fx.ghost) return 40;
    if (s.ram) return 1;
    if (s.pellets > 1 || s.stomp) return 6;
    if (foe.stats.bulletSpeed < 25) return 4; // hardly anything comes out of a slow gun up close
    return s.bulletSpeed > 90 || s.bloom ? 18 : BOT.preferredDistance;
  }
}
