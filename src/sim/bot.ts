import { BOT, DT, FALL } from './config.ts';
import { add, clamp, copy, dist, hypot, len, lerp, makeRng, norm, scale, segBoxes, sub, v3 } from './math.ts';
import type { Box, V3 } from './math.ts';
import { centre, eye } from './match.ts';
import type { Cmd, Match, Player } from './match.ts';

const inside = (b: Box, x: number, z: number, pad = 0): boolean =>
  x > b.min.x - pad && x < b.max.x + pad && z > b.min.z - pad && z < b.max.z + pad;

/** Gap between two platforms seen from above. */
const gap = (a: Box, b: Box): number =>
  hypot(Math.max(0, a.min.x - b.max.x, b.min.x - a.max.x), Math.max(0, a.min.z - b.max.z, b.min.z - a.max.z));

const flat = (dx: number, dz: number): { x: number; z: number } => {
  const l = hypot(dx, dz) || 1;
  return { x: dx / l, z: dz / l };
};

export class Bot {
  private seen: { pos: V3; vel: V3 }[] = [];
  private aim = v3();
  private err = v3();
  private errTo = v3();
  private errT = 0;
  private goal: { x: number; z: number; floor: Box } | null = null;
  private goalT = 0;
  private stuck = 0;
  private burst = 0;
  private rest = 0.5;
  private judged = new Set<number>();
  private fallPlan: 'none' | 'block' | 'panic' = 'none';
  private round = -1;
  private rng: () => number; // its own sequence, so a recorded match replays without the bot

  constructor(seed: number) { this.rng = makeRng(seed); }

  think(m: Match, id: 0 | 1): Cmd {
    const me = m.players[id], foe = m.players[1 - id];
    const rnd = this.rng;
    const cmd: Cmd = { moveX: 0, moveZ: 0, aim: this.aim, fire: false, jump: false, block: false, reload: false };

    if (this.round !== m.round) {
      this.round = m.round;
      this.seen = [];
      this.goal = null;
      this.aim = centre(foe);
      this.judged.clear();
      this.fallPlan = 'none';
    }

    // The bot reacts to where the opponent was a moment ago.
    this.seen.push({ pos: centre(foe), vel: copy(foe.vel) });
    if (this.seen.length > BOT.reactionTicks) this.seen.shift();
    const target = this.seen[0];
    const boxes = m.arena.boxes;
    const from = eye(me);
    const d = dist(from, target.pos);
    const sees = foe.alive && !segBoxes(from, sub(target.pos, from), boxes);

    this.aimAt(m, me, target, d, cmd);
    this.move(m, me, foe, sees, cmd);
    this.defend(m, me, cmd);

    // Shoot in bursts
    if (sees && d < 50) {
      if (this.rest > 0) this.rest -= DT;
      else {
        cmd.fire = true;
        this.burst -= DT;
        if (this.burst <= 0) { this.burst = 0.4 + rnd() * 0.9; this.rest = 0.25 + rnd() * 0.7; }
      }
    } else if (me.ammo < me.stats.ammo * 0.5) cmd.reload = true;
    return cmd;
  }

  private aimAt(m: Match, me: Player, target: { pos: V3; vel: V3 }, d: number, cmd: Cmd): void {
    const t = d / me.stats.bulletSpeed + BOT.reactionTicks * DT * 0.6;
    const want = v3(target.pos.x + target.vel.x * t, target.pos.y + target.vel.y * t * 0.35, target.pos.z + target.vel.z * t);
    this.errT -= DT;
    if (this.errT <= 0) {
      this.errT = 0.3 + this.rng() * 0.5;
      const e = d * BOT.aimError * 1.7;
      this.errTo = v3((this.rng() - 0.5) * 2 * e, (this.rng() - 0.5) * e, (this.rng() - 0.5) * 2 * e);
    }
    this.err = add(this.err, sub(this.errTo, this.err), 6 * DT);
    const k = Math.fround(1 - Math.exp(-BOT.aimFollow * DT)); // fround: the same in every browser
    const goal = add(want, this.err);
    this.aim = v3(lerp(this.aim.x, goal.x, k), lerp(this.aim.y, goal.y, k), lerp(this.aim.z, goal.z, k));
    cmd.aim = this.aim;
  }

  private groundBelow(boxes: Box[], x: number, y: number, z: number, depth: number): boolean {
    return boxes.some((b) => inside(b, x, z) && b.max.y <= y + 0.6 && b.max.y >= y - depth);
  }

  private chooseGoal(m: Match, me: Player, foe: Player): void {
    const floors = m.arena.boxes.filter((b) => b.kind === 'floor');
    const here = floors
      .filter((f) => inside(f, me.pos.x, me.pos.z, 0.5) && f.max.y <= me.pos.y + 0.5)
      .sort((a, b) => b.max.y - a.max.y)[0];
    const options = here ? floors.filter((f) => f === here || (gap(f, here) < 7.5 && f.max.y - here.max.y < 3.3)) : floors;
    let best = -Infinity;
    for (let i = 0; i < 9; i++) {
      const f = options[Math.floor(this.rng() * options.length)];
      const x = lerp(f.min.x + 1.2, f.max.x - 1.2, this.rng()), z = lerp(f.min.z + 1.2, f.max.z - 1.2, this.rng());
      if (m.arena.boxes.some((b) => b.kind === 'cover' && inside(b, x, z, 0.7))) continue;
      const p = v3(x, f.max.y + 1, z), c = centre(foe);
      const clear = !segBoxes(p, sub(c, p), m.arena.boxes);
      const score = -Math.abs(dist(p, c) - BOT.preferredDistance) * 0.5 + (clear ? 4 : 0) + f.max.y * 0.4 + this.rng() * 6 - (f === here ? 0 : 1.5);
      if (score > best) { best = score; this.goal = { x, z, floor: f }; }
    }
    this.goalT = 1 + this.rng() * 1.6;
  }

  private move(m: Match, me: Player, foe: Player, sees: boolean, cmd: Cmd): void {
    const boxes = m.arena.boxes, rnd = this.rng;
    this.goalT -= DT;
    if (me.grounded && (!this.goal || this.goalT <= 0 || hypot(this.goal.x - me.pos.x, this.goal.z - me.pos.z) < 0.8)) this.chooseGoal(m, me, foe);
    if (!this.goal) return;
    let dir = flat(this.goal.x - me.pos.x, this.goal.z - me.pos.z);

    if (me.grounded) {
      this.fallPlan = 'none';
      const ax = me.pos.x + dir.x * 1.0, az = me.pos.z + dir.z * 1.0;
      if (!this.groundBelow(boxes, ax, me.pos.y, az, 1.6)) {
        if (inside(this.goal.floor, me.pos.x, me.pos.z)) this.goal = null;
        else cmd.jump = true;
      }
      this.stuck = hypot(me.vel.x, me.vel.z) < 2 ? this.stuck + DT : 0;
      if (this.stuck > 0.2) { cmd.jump = true; this.stuck = 0; }
      if (sees && rnd() < 0.5 * DT) cmd.jump = true;
    } else {
      const over = this.groundBelow(boxes, me.pos.x, me.pos.y, me.pos.z, 12);
      const goalAbove = this.goal.floor.max.y > me.pos.y - 0.2;
      if (!over && me.pos.y < this.goal.floor.max.y - 1.2) dir = this.recover(m, me);
      if (me.vel.y < 0 && me.jumpsLeft > 0 && (!over || goalAbove) && me.pos.y > FALL.y + 5) cmd.jump = true;
    }
    cmd.moveX = dir.x;
    cmd.moveZ = dir.z;
  }

  /** Steers to the nearest platform: beside it while below its top, onto it once above. */
  private recover(m: Match, me: Player): { x: number; z: number } {
    const near = (f: Box): number =>
      hypot(me.pos.x - clamp(me.pos.x, f.min.x, f.max.x), me.pos.z - clamp(me.pos.z, f.min.z, f.max.z)) + Math.max(0, f.max.y - 1) * 2;
    const f = m.arena.boxes.filter((b) => b.kind === 'floor').sort((a, b) => near(a) - near(b))[0];
    const cx = (f.min.x + f.max.x) / 2, cz = (f.min.z + f.max.z) / 2;
    this.goal = { x: cx, z: cz, floor: f };
    if (me.pos.y > f.max.y - 0.3) return flat(cx - me.pos.x, cz - me.pos.z);
    const pad = me.stats.size * 0.5 + 0.3;
    if (inside(f, me.pos.x, me.pos.z, pad)) {
      const exits = [
        { d: me.pos.x - f.min.x, x: -1, z: 0 }, { d: f.max.x - me.pos.x, x: 1, z: 0 },
        { d: me.pos.z - f.min.z, x: 0, z: -1 }, { d: f.max.z - me.pos.z, x: 0, z: 1 },
      ].sort((a, b) => a.d - b.d)[0];
      return { x: exits.x, z: exits.z };
    }
    const px = clamp(me.pos.x, f.min.x - pad, f.max.x + pad), pz = clamp(me.pos.z, f.min.z - pad, f.max.z + pad);
    const l = hypot(px - me.pos.x, pz - me.pos.z);
    return l < 0.3 ? { x: 0, z: 0 } : flat(px - me.pos.x, pz - me.pos.z);
  }

  private defend(m: Match, me: Player, cmd: Cmd): void {
    // Falling: decide once per fall whether the timing works out.
    if (me.vel.y < 0 && me.pos.y < -4) {
      if (this.fallPlan === 'none') this.fallPlan = this.rng() < BOT.fallBlockChance ? 'block' : 'panic';
      if (this.fallPlan === 'block' && me.pos.y + me.vel.y * 0.15 < FALL.y) cmd.block = true;
    } else if (me.vel.y > 0) this.fallPlan = 'none';

    const c = centre(me);
    for (const b of m.bullets) {
      if (b.owner === me.id || this.judged.has(b.id)) continue;
      const rel = sub(c, b.pos), speed = len(b.vel);
      const t = (rel.x * b.vel.x + rel.y * b.vel.y + rel.z * b.vel.z) / (speed * speed);
      if (t < 0 || t > 0.22) continue;
      if (dist(add(b.pos, scale(norm(b.vel), speed * t)), c) > 1.6) continue;
      this.judged.add(b.id);
      const roll = this.rng();
      if (roll < BOT.blockChance && me.blockCd <= 0) cmd.block = true;
      else if (roll > 1 - BOT.dodgeChance) cmd.jump = true;
    }
  }
}
