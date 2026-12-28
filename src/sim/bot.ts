import { BOT, DT, ROUND } from './config.ts';
import { add, clamp, copy, dist, hypot, lerp, makeRng, segBoxes, segSphere, sub, v3 } from './math.ts';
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

/** By Rules.bots: easy, normal, hard. */
const LEVELS = [
  { ...BOT, reactionTicks: 18, aimError: 0.12, aimFollow: 6, blockChance: 0.15, fallBlockChance: 0.2, dodgeChance: 0.1 },
  BOT,
  { ...BOT, reactionTicks: 7, aimError: 0.035, aimFollow: 13, blockChance: 0.6, fallBlockChance: 0.8, dodgeChance: 0.45 },
];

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
  private fight = -1;
  private target: Player | null = null;
  private targetT = 0;
  private pickT = 0;
  private skill = BOT;
  private rng: () => number; // its own sequence, so a recorded match replays without the bot

  constructor(seed: number) { this.rng = makeRng(seed); }

  /** The card this bot takes, or null while it still thinks about it. */
  pick(m: Match): number | null {
    if (this.pickT === 0) this.pickT = lerp(ROUND.botPick[0], ROUND.botPick[1], this.rng());
    if (m.phaseT < this.pickT) return null;
    this.pickT = 0;
    return Math.floor(this.rng() * 3);
  }

  think(m: Match, id: number): Cmd {
    const me = m.players[id], rnd = this.rng;
    const cmd: Cmd = { moveX: 0, moveZ: 0, aim: this.aim, fire: false, jump: false, block: false, reload: false };

    const fresh = this.fight !== m.fight;
    if (fresh) {
      this.fight = m.fight;
      this.target = null;
      this.pickT = 0;
      this.goal = null;
      this.judged.clear();
      this.fallPlan = 'none';
    }
    if (!me.alive) return cmd;
    this.skill = LEVELS[m.rules.bots];
    const foe = this.chooseTarget(m, me);
    if (fresh) this.aim = centre(foe);

    // The bot reacts to where the opponent was a moment ago.
    this.seen.push({ pos: centre(foe), vel: copy(foe.vel) });
    if (this.seen.length > this.skill.reactionTicks) this.seen.shift();
    const target = this.seen[0];
    const boxes = m.arena.boxes;
    const from = eye(me);
    const d = dist(from, target.pos);
    const sees = foe.alive && !segBoxes(from, sub(target.pos, from), boxes);

    this.aimAt(m, me, target, d, cmd);
    this.move(m, me, foe, sees, cmd);
    this.defend(m, me, cmd);

    // Shoot in bursts
    if (sees && d < 50 && !this.mateInLine(m, me, target.pos)) {
      if (this.rest > 0) this.rest -= DT;
      else {
        cmd.fire = true;
        this.burst -= DT;
        if (this.burst <= 0) { this.burst = 0.4 + rnd() * 0.9; this.rest = 0.25 + rnd() * 0.7; }
      }
    } else if (me.ammo < me.stats.ammo * 0.5) cmd.reload = true;
    return cmd;
  }

  /** The nearest opponent in sight, otherwise the nearest one. Looks around again once per second. */
  private chooseTarget(m: Match, me: Player): Player {
    this.targetT -= DT;
    const old = this.target;
    if (old?.alive && this.targetT > 0) return old;
    const foes = m.enemies(me), from = eye(me);
    let best = Infinity, next = old ?? foes[0];
    for (const p of foes) {
      if (!p.alive) continue;
      const c = centre(p), d = dist(from, c) + (segBoxes(from, sub(c, from), m.arena.boxes) ? 1000 : 0);
      if (d < best) { best = d; next = p; }
    }
    this.targetT = BOT.keepTarget;
    if (next !== old) { this.target = next; this.seen = []; }
    return next;
  }

  private mateInLine(m: Match, me: Player, to: V3): boolean {
    if (!m.rules.friendlyFire) return false;
    const from = eye(me), d = sub(to, from);
    return m.players.some((p) => p !== me && p.team === me.team && p.alive && segSphere(from, d, centre(p), 0.8 * p.stats.size) >= 0);
  }

  private aimAt(m: Match, me: Player, target: { pos: V3; vel: V3 }, d: number, cmd: Cmd): void {
    const t = d / me.stats.bulletSpeed + this.skill.reactionTicks * DT * 0.6;
    const want = v3(target.pos.x + target.vel.x * t, target.pos.y + target.vel.y * t * 0.35, target.pos.z + target.vel.z * t);
    this.errT -= DT;
    if (this.errT <= 0) {
      this.errT = 0.3 + this.rng() * 0.5;
      const e = d * this.skill.aimError * 1.7;
      this.errTo = v3((this.rng() - 0.5) * 2 * e, (this.rng() - 0.5) * e, (this.rng() - 0.5) * 2 * e);
    }
    this.err = add(this.err, sub(this.errTo, this.err), 6 * DT);
    const k = Math.fround(1 - Math.exp(-this.skill.aimFollow * DT)); // fround: the same in every browser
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
    // How far and high two jumps reach. Slower or heavier players reach less.
    const far = Math.min(14, (7.5 * m.rules.speed) / 100 / m.gravity);
    const options = here ? floors.filter((f) => f === here || (gap(f, here) < far && f.max.y - here.max.y < 3.3 / m.gravity)) : floors;
    let best = -Infinity;
    for (let i = 0; i < 9; i++) {
      const f = options[Math.floor(this.rng() * options.length)];
      const x = lerp(f.min.x + 1.2, f.max.x - 1.2, this.rng()), z = lerp(f.min.z + 1.2, f.max.z - 1.2, this.rng());
      if (m.arena.boxes.some((b) => b.kind === 'cover' && inside(b, x, z, 0.7))) continue;
      const p = v3(x, f.max.y + 1, z), c = centre(foe);
      const clear = !segBoxes(p, sub(c, p), m.arena.boxes);
      const score = -Math.abs(dist(p, c) - BOT.preferredDistance) * 0.5 + (clear ? 4 : 0) + f.max.y * 0.4 + this.rng() * 6 - (f === here ? 0 : 1.5);
      const crowd = m.players.some((q) => q !== me && q.team === me.team && q.alive && dist(q.pos, p) < BOT.elbowRoom) ? 5 : 0;
      if (score - crowd > best) { best = score - crowd; this.goal = { x, z, floor: f }; }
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
      // Over its own platform, the second jump is only for climbing onto the next one. Otherwise it is missing at the edge.
      const { floor } = this.goal, climbs = floor.max.y > me.pos.y - 0.2 && inside(floor, me.pos.x, me.pos.z, 2.5);
      // Not while it still rises: right after the start of a jump, every higher goal is out of reach.
      if (!over && me.vel.y < 0 && me.pos.y < this.goal.floor.max.y - 1.2) dir = this.recover(m, me);
      if (me.vel.y < 0 && me.jumpsLeft > 0 && (!over || climbs) && me.pos.y > m.fieldY + 5) cmd.jump = true;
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
    if (me.vel.y < 0 && me.pos.y < m.fieldY + 5) {
      if (this.fallPlan === 'none') this.fallPlan = this.rng() < this.skill.fallBlockChance ? 'block' : 'panic';
      if (this.fallPlan === 'block' && me.pos.y + me.vel.y * 0.15 < m.fieldY) cmd.block = true;
    } else if (me.vel.y > 0) this.fallPlan = 'none';

    const c = centre(me);
    for (const b of m.bullets) {
      // All of them are looked at in every step, so the cheap test comes first and nothing is allocated.
      const x = c.x - b.pos.x, y = c.y - b.pos.y, z = c.z - b.pos.z, { vel } = b;
      const speed = hypot(vel.x, vel.y, vel.z), reach = speed * 0.22 + 1.7;
      if (x * x + y * y + z * z > reach * reach || !m.canHit(b.owner, me) || this.judged.has(b.id)) continue;
      const t = (x * vel.x + y * vel.y + z * vel.z) / (speed * speed);
      if (t < 0 || t > 0.22 || hypot(x - vel.x * t, y - vel.y * t, z - vel.z * t) > 1.6) continue;
      this.judged.add(b.id);
      const roll = this.rng();
      if (roll < this.skill.blockChance && me.blockCd <= 0) cmd.block = true;
      else if (roll > 1 - this.skill.dodgeChance) cmd.jump = true;
    }
  }
}
