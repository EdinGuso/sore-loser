import { padHeight } from './arenas.ts';
import type { Pad } from './arenas.ts';
import { CARDS, TIERS } from './cards.ts';
import { BODY, BOT, DOLLS, DT, GUN, MOVE, POWER, ROUND } from './config.ts';
import { add, clamp, copy, cos, dist, hypot, lerp, lob, makeRng, norm, scale, segBoxes, segSphere, sin, sub, v3 } from './math.ts';
import type { Box, V3 } from './math.ts';
import { feetOf, fools, onIce, progress, sheetsAt, standsOn } from './mechanics.ts';
import { centre, eye, MODE, solid } from './match.ts';
import type { Bullet, Cmd, Match, Player } from './match.ts';
import { pathsOf } from './paths.ts';
import type { Step } from './paths.ts';
import { fallOf, pace, wind } from './powers.ts';
import { DEADLY } from './rules.ts';

const inside = (b: Box, x: number, z: number, pad = 0): boolean =>
  x > b.min.x - pad && x < b.max.x + pad && z > b.min.z - pad && z < b.max.z + pad;

type Room = Pick<Box, 'min' | 'max'>;
/** Gap between two platforms seen from above, or between a platform and a place. */
const gap = (a: Room, b: Room): number =>
  hypot(Math.max(0, a.min.x - b.max.x, b.min.x - a.max.x), Math.max(0, a.min.z - b.max.z, b.min.z - a.max.z));

/** How near to its sides somebody wants to stand on a platform. In the middle of a narrow one. */
const margin = (low: number, high: number): number => Math.min(1.2, (high - low) / 2);

/** It keeps so far away from slime. */
const CLEAR = POWER.clingNear + 0.3;
/** The turns it tries to get around slime, and away from a Vacuum Cleaner. */
const TURNS = [0, 0.5, -0.5, 1, -1, 1.57, -1.57, 2.1, -2.1, 2.6, -2.6, Math.PI];

const flat = (dx: number, dz: number): { x: number; z: number } => {
  const l = hypot(dx, dz) || 1;
  return { x: dx / l, z: dz / l };
};

/** By Rules.bots: easy, normal, hard. */
const LEVELS = [
  { ...BOT, reactionTicks: 18, aimError: 0.12, aimFollow: 6, blockChance: 0.15, fallBlockChance: 0.2, dodgeChance: 0.1, careless: 0.6, heed: 1.2, swift: 0 },
  BOT,
  { ...BOT, reactionTicks: 7, aimError: 0.035, aimFollow: 13, blockChance: 0.6, fallBlockChance: 0.8, dodgeChance: 0.45, careless: 0.2, heed: 0.25, swift: 1 },
];

export class Bot {
  private seen: { pos: V3; vel: V3 }[] = [];
  private aim = v3();
  private err = v3();
  private errTo = v3();
  private errT = 0;
  /** Where it walks right now. pad: the lift pad that leads there. how: set on the stretches of a way that was searched. */
  private goal: Omit<Step, 'how'> & Partial<Step> | null = null;
  /** The end of that way, null while it walks straight to its goal. */
  private way: V3 | null = null;
  private hunts = false; // on the way to somebody it does not see
  private blind = 0; // seconds since it saw its opponent
  private wayT = 0;
  private goalT = 0;
  private backT = 0; // so long it backs away from somebody near, without a look at the ground behind it
  private slipT = 0; // since when it has been beyond an edge that it backed over
  private stuck = 0;
  private barred = false; // it jumps because something is in the way
  /** Where it was when it last got on, and for how long it has not since. */
  private last = v3();
  private held = 0;
  private burst = 0;
  private rest = 0.5;
  private judged = new Set<number>();
  private lifted = false; // since a pad threw it up, it has not stood anywhere
  private fell = false; // since it fell, it has not stood anywhere
  private fallPlan: 'none' | 'block' | 'panic' = 'none';
  private fight = -1;
  private solid: Box[] = []; // what it cannot see through
  private target: Player | null = null;
  private targetT = 0;
  /** Which doll it takes for its target, or by chance the right one, and whether it shoots at it. */
  private guess = { pos: v3(), shoots: false, time: 0 };
  private pickT = 0;
  private paneT = 0; // how long a wall of glass has been in its way
  /** Slime and open Vacuum Cleaners of enemies that it has noticed, which way it goes because of them, and how long until it thinks about that again. */
  private perils: Bullet[] = [];
  private away: { x: number; z: number } | null = null;
  private awayT = 0;
  private skill = BOT;
  private aims: V3[] = []; // where it aimed lately, seen from the target, to know whether the aim is steady
  private rng: () => number; // its own sequence, so a recorded match replays without the bot

  constructor(seed: number) { this.rng = makeRng(seed); }

  /**
   * The card this bot takes, or null while it still thinks about it. With its number it takes the best one, if
   * possible one that fits what it has. Without, as in balance tests, any.
   */
  pick(m: Match, id: number | null = null): number | null {
    if (this.pickT === 0) this.pickT = lerp(ROUND.botPick[0], ROUND.botPick[1], this.rng());
    if (m.phaseT < this.pickT) return null;
    this.pickT = 0;
    const any = Math.floor(this.rng() * 3), offer = m.picks.find((p) => p.id === id)?.offer;
    if (!offer) return any;
    const groups = m.players[id!].cards.map((c) => CARDS[c].group);
    const worth = offer.map((c) => TIERS.indexOf(CARDS[c].tier) * 2 + Number(groups.includes(CARDS[c].group)));
    return worth.indexOf(Math.max(...worth));
  }

  think(m: Match, id: number): Cmd {
    const me = m.players[id], rnd = this.rng;
    const cmd: Cmd = { moveX: 0, moveZ: 0, aim: this.aim, fire: false, jump: false, block: false, reload: false };

    // The introduction is the time to work out the ways. All at once would stop the picture, so every bot does a little of it in turn.
    if (m.phase === 'intro') {
      if (Math.round(m.phaseT / DT) % m.players.length === id) pathsOf(m, me.stats.size, true);
      return cmd;
    }
    const fresh = this.fight !== m.fight;
    if (fresh) {
      this.fight = m.fight;
      this.target = null;
      this.pickT = 0;
      this.goal = this.way = null;
      this.held = this.blind = this.backT = 0;
      this.judged.clear();
      this.fallPlan = 'none';
      pathsOf(m, me.stats.size); // what is left of it
    }
    if (!me.alive) return { ...cmd, jump: m.waits }; // it may have taken over from somebody just now
    this.solid = m.boxes.filter((b) => !b.glass || b.skin === 'door');
    this.skill = LEVELS[m.rules.bots];
    const foe = this.among(m, this.chooseTarget(m, me));
    if (fresh) this.aim = centre(foe);

    // The bot reacts to where the opponent was a moment ago.
    this.seen.push({ pos: centre(foe), vel: copy(foe.vel) });
    if (this.seen.length > this.skill.reactionTicks) this.seen.shift();
    const target = this.seen[0];
    const from = eye(me);
    const d = dist(from, target.pos);
    const sees = this.sees(m, me, foe, target.pos), pane = sees ? null : this.paneAhead(m, from);
    this.perils = m.bullets.filter((b) => ((b.mode === MODE.stuck && b.life < POWER.clingTime - this.skill.heed) || (b.mode === MODE.hole && b.life < POWER.vacuumTime - this.skill.heed)) && m.canHit(b.owner, me));

    if (pane) this.aimAt(me, { pos: pane.at, vel: v3() }, dist(from, pane.at), cmd);
    else this.aimAt(me, target, d, cmd);
    this.move(m, me, foe, sees, !!pane && dist(from, pane.at) < 1.5 * me.stats.size, cmd);
    this.aims.push(sub(this.aim, target.pos));
    if (this.aims.length > 6) this.aims.shift();
    this.defend(m, me, cmd);

    // Shoot in bursts
    if (sees && d < 50 && !this.mateInLine(m, me, target.pos)) {
      const { stats: s } = me, careful = (s.ammo === 1 || s.bulletSpeed > 90) && dist(this.aims.at(-1)!, this.aims[0]) > 0.3;
      if (this.rest > 0 && !(s.cheque && me.hp > 50)) this.rest -= DT;
      else if (!careful) {
        cmd.fire = true;
        this.burst -= DT;
        if (this.burst <= 0) { this.burst = 0.4 + rnd() * 0.9; this.rest = 0.25 + rnd() * 0.7; }
      }
    } else if (pane) cmd.fire = me.ammo > 0 && segBoxes(from, scale(norm(sub(this.aim, from)), 10), m.boxes)?.box === pane.box && !this.mateInLine(m, me, pane.at);
    else if (me.ammo < me.stats.ammo * 0.5) cmd.reload = true;
    return cmd;
  }

  /** The wall of glass that it has to shoot away to go on, and where. */
  private paneAhead(m: Match, from: V3): { box: Box; at: V3 } | null {
    const box = this.goal?.pane, inner = (k: 'x' | 'y' | 'z'): number => clamp(from[k], box!.min[k] + 0.15, box!.max[k] - 0.15), at = box && v3(inner('x'), inner('y'), inner('z'));
    if (!at || dist(from, at) > BOT.paneFrom || !m.boxes.includes(box)) { this.paneT = 0; return null; }
    this.paneT += DT;
    return this.paneT > this.skill.heed ? { box, at } : null;
  }

  /** Whether it sees somebody, who is or was at this place. */
  private sees(m: Match, me: Player, foe: Player, at: V3): boolean {
    const from = eye(me), sheets = sheetsAt(m.arena, m.clock), feet = v3(at.x, at.y - (BODY.height * foe.stats.size) / 2 + 0.25, at.z);
    const clear = (to: V3): boolean => !segBoxes(from, sub(to, from), this.solid) && !segBoxes(from, sub(to, from), sheets);
    if (!solid(foe) || fools(m.arena, m.boxes, foe)) return false;
    return clear(at) || (this.solid.some((b) => b.skin === 'door') && clear(feet)) || (sheets.length > 0 && dist(from, feet) < BOT.feetFrom && clear(feet)); // feet below a door, or from near below a sheet
  }

  /** Somebody who passes for a doll could be any of those nearby. So the bot goes and looks at one after the other, and sometimes shoots. */
  private among(m: Match, foe: Player): Player {
    const { guess } = this, rnd = this.rng;
    if (!fools(m.arena, m.boxes, foe)) { guess.time = 0; return foe; }
    guess.time -= DT;
    if (guess.time <= 0) {
      const all = [foe.pos, ...m.boxes.flatMap((b) => (b.skin === 'doll' ? [feetOf(b)] : [])).filter((p) => dist(p, foe.pos) < DOLLS.near)];
      this.guess = { pos: copy(all[Math.floor(rnd() * all.length)]), shoots: rnd() < BOT.dollChance, time: 0.8 + rnd() };
    }
    return { ...foe, pos: copy(this.guess.pos), vel: v3(), fx: { ...foe.fx, still: this.guess.shoots ? 0 : foe.fx.still } };
  }

  /** The nearest opponent in sight, otherwise the nearest one. Looks around again once per second. */
  private chooseTarget(m: Match, me: Player): Player {
    this.targetT -= DT;
    const old = this.target;
    if (old?.alive && this.targetT > 0) return old;
    const foes = m.enemies(me), from = eye(me);
    let best = Infinity, next = old ?? foes[0];
    for (const p of foes) {
      if (!solid(p)) continue;
      const c = centre(p), d = dist(from, c) + (this.sees(m, me, p, c) ? 0 : 1000);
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

  private aimAt(me: Player, target: { pos: V3; vel: V3 }, d: number, cmd: Cmd): void {
    const { bulletSpeed, gravity, homing } = me.stats, from = eye(me), t = d / bulletSpeed + this.skill.reactionTicks * DT * 0.6;
    const want = v3(target.pos.x + target.vel.x * t, target.pos.y + target.vel.y * t * 0.35, target.pos.z + target.vel.z * t);
    this.errT -= DT;
    if (this.errT <= 0) {
      this.errT = 0.3 + this.rng() * 0.5;
      const e = d * this.skill.aimError * 1.7;
      this.errTo = v3((this.rng() - 0.5) * 2 * e, (this.rng() - 0.5) * e, (this.rng() - 0.5) * 2 * e);
    }
    this.err = add(this.err, sub(this.errTo, this.err), 6 * DT);
    const k = Math.fround(1 - Math.exp(-this.skill.aimFollow * DT)); // fround: the same in every browser
    const goal = add(add(from, lob(sub(want, from), bulletSpeed, homing ? 0 : GUN.bulletGravity * gravity * BOT.dropGuess)), this.err);
    this.aim = v3(lerp(this.aim.x, goal.x, k), lerp(this.aim.y, goal.y, k), lerp(this.aim.z, goal.z, k));
    cmd.aim = this.aim;
  }

  private groundBelow(boxes: Box[], x: number, y: number, z: number, depth: number, pad = 0): boolean {
    return boxes.some((b) => inside(b, x, z, pad) && b.max.y <= y + 0.6 && b.max.y >= y - depth);
  }

  /** The longest stretch without anything below on the straight way from here to x, z. y: the higher end of it. */
  private hole(boxes: Box[], { x: fromX, z: fromZ }: V3, x: number, y: number, z: number): number {
    const far = hypot(x - fromX, z - fromZ), n = Math.ceil(far * 4) || 1;
    let most = 0, air = 0;
    for (let k = 0; k <= n; k++) {
      air = this.groundBelow(boxes, lerp(fromX, x, k / n), y, lerp(fromZ, z, k / n), 12, -0.3) ? 0 : air + 1;
      most = Math.max(most, air);
    }
    return (most / n) * far;
  }

  /** How far two jumps reach to this platform. Slower or heavier players reach less, but always the next island. Light air on the way helps. */
  private far(m: Match, me: Player, { min, max }: Box): number {
    return clamp((7.5 * m.rules.speed) / 100 / Math.min(m.gravityAt(me.pos), m.gravityAt(v3((min.x + max.x) / 2, max.y, (min.z + max.z) / 2))), 5.5, 14) - Math.max(0, max.y - me.pos.y) * 0.7;
  }

  /** The moving floor at the feet of somebody. */
  private under({ boxes }: Match, { x, y, z }: V3): Box | undefined {
    return boxes.find((b) => b.src !== undefined && b.kind === 'floor' && inside(b, x, z, 0.3) && Math.abs(b.max.y - y) < 0.6);
  }

  /** Whether a jump to this platform arrives. It counts where the platform is at the end of the jump, 0.75 s later. While a lift still brings the two closer, it waits. */
  private ready(m: Match, me: Player, f: Box): boolean {
    const goes = (b?: Box): V3 => { const move = m.arena.boxes[b?.src!]?.move; return move ? scale(move, progress(move, m.clock + 0.75 / DT).f - progress(move, Math.max(0, m.clock)).f) : v3(); };
    const by = goes(f), now = f.max.y - me.pos.y, rise = now + by.y;
    if (now > 1 && rise - goes(this.under(m, me.pos)).y < now - 0.1) return false;
    return rise < 3 / m.gravityAt(me.pos) && gap({ min: add(f.min, by), max: add(f.max, by) }, { min: me.pos, max: me.pos }) < this.far(m, me, f);
  }

  /** The distance this bot likes, which depends on what it and the opponent have. */
  private wanted(me: Player, foe: Player): number {
    const s = me.stats;
    if (foe.fx.ghost) return 40;
    if (s.ram) return 1;
    if (s.pellets > 1 || s.stomp) return 6;
    if (foe.stats.bulletSpeed < 25) return 4; // hardly anything comes out of a slow gun up close
    return s.bulletSpeed > 90 || s.bloom ? 18 : BOT.preferredDistance;
  }

  /** The next stretch of its way. False when there is none, then the way is over. */
  private follow(m: Match, me: Player): boolean {
    const on = (at: V3): Box | undefined => m.arena.boxes[this.under(m, at)?.src!];
    const step = this.way && pathsOf(m, me.stats.size).next(me.pos, this.way, on(me.pos), on(this.way));
    if (!step) { this.way = null; return false; }
    this.goal = step;
    this.wayT = step.how === 'ride' ? 3 : step.how === 'drop' ? 1 : 0.3; // it stays with the floor for which it waits, and until it is down
    if (step.floor.move) {
      const src = m.arena.boxes.indexOf(step.floor), floor = m.boxes.find((b) => b.src === src)!, { min, max } = floor, a = margin(min.x, max.x), b = margin(min.z, max.z);
      this.goal = { ...step, floor, x: clamp(me.pos.x, min.x + a, max.x - a), z: clamp(me.pos.z, min.z + b, max.z - b) };
    }
    return true;
  }

  private chooseGoal(m: Match, me: Player, foe: Player, sees: boolean): void {
    const floors = m.boxes.filter((b) => b.kind === 'floor');
    const here = floors
      .filter((f) => inside(f, me.pos.x, me.pos.z, 0.5) && f.max.y <= me.pos.y + 0.5)
      .sort((a, b) => b.max.y - a.max.y)[0];
    // On a large floor, whoever is pressed looks at the opponent and not behind, unless the edge is very near. Not again soon, not in overtime, and not when a fall costs half of its health.
    const back = flat(me.pos.x - foe.pos.x, me.pos.z - foe.pos.z), pressed = here && Math.min(here.max.x - here.min.x, here.max.z - here.min.z) > 15 && me.grounded && sees && dist(foe.pos, me.pos) < BOT.pressed && this.wanted(me, foe) > BOT.pressed;
    if (pressed && !this.perils.length && this.backT < -BOT.careful && m.overtime < 0 && 2 * m.rules.fallDamage * me.stats.field < Math.min(DEADLY, me.hp) && this.groundBelow(m.boxes, me.pos.x + back.x * 3, me.pos.y, me.pos.z + back.z * 3, 1.6) && this.rng() < this.skill.careless) {
      this.goal = { x: me.pos.x + back.x * 9, z: me.pos.z + back.z * 9, floor: here };
      this.way = null;
      this.goalT = this.backT = 0.5 + this.rng() * 0.5;
      return;
    }
    const climb = 3.3 / m.gravityAt(me.pos), far = (f: Box): number => this.far(m, me, f);
    const options = here ? floors.filter((f) => f === here || (me.grounded && gap(f, here) < far(f) && f.max.y - here.max.y < climb)) : floors; // in the air a jump may be missing for another one
    // Higher floors that a pad on this floor leads to. The nearest pad counts.
    const lifts = new Map<Box, Pad>(), way = (p: Pad): number => hypot(p.x - me.pos.x, p.z - me.pos.z);
    for (const pad of here ? m.arena.pads ?? [] : []) {
      if (here.max.y !== pad.y || !inside(here, pad.x, pad.z) || (!me.grounded && (way(pad) > 1.5 || me.vel.y < 8))) continue; // in the air only while one throws it up
      const top = pad.y + padHeight(pad) + 1.5; // with the jump that is left in the air
      for (const f of floors) {
        const old = lifts.get(f), reach = hypot(clamp(pad.x, f.min.x, f.max.x) - pad.x, clamp(pad.z, f.min.z, f.max.z) - pad.z) < 9;
        if (reach && f.max.y < top && f.max.y > pad.y + 1 && (!old || way(pad) < way(old))) lifts.set(f, pad);
      }
    }
    for (const f of lifts.keys()) if (!options.includes(f)) options.push(f);
    const bouncy = m.boxes.filter((b) => b.bouncy);
    let best = -Infinity, straight = false, leap = false, good = false;
    for (let i = 0; i < 9; i++) {
      const f = options[Math.floor(this.rng() * options.length)];
      const a = margin(f.min.x, f.max.x), b = margin(f.min.z, f.max.z), x = lerp(f.min.x + a, f.max.x - a, this.rng()), z = lerp(f.min.z + b, f.max.z - b, this.rng());
      if (m.boxes.some((b) => b !== f && inside(b, x, z, 0.7) && b.max.y > f.max.y + 0.1 && b.min.y < f.max.y + BODY.height * me.stats.size)) continue; // no room to stand
      if (m.arena.pads?.some((q) => q.y === f.max.y && Math.abs(q.x - x) < q.w / 2 + 0.5 && Math.abs(q.z - z) < q.d / 2 + 0.5)) continue; // nobody stays on a pad
      const p = v3(x, f.max.y + 1, z), c = centre(foe), slimy = this.perils.some((b) => dist(b.pos, p) < CLEAR) ? 5 : 0;
      const clear = !segBoxes(p, sub(c, p), this.solid) && !segBoxes(p, sub(c, p), sheetsAt(m.arena, m.clock));
      const pad = lifts.get(f), to = pad ?? { x, z };
      if (pad && hypot(x - pad.x, z - pad.z) > 10) continue; // too far for the flight
      const score = -Math.abs(dist(p, c) - this.wanted(me, foe)) * 0.5 + (clear ? 4 : 0) + f.max.y * 0.4 + this.rng() * 6 - (f === here || lifts.has(f) ? 0 : 1.5);
      const bumps = bouncy.length > 0 && !!segBoxes(v3(me.pos.x, f.max.y + 0.7, me.pos.z), v3(x - me.pos.x, 0, z - me.pos.z), bouncy, 0.6) ? 6 : 0; // a wall on the way would throw it back
      const crowd = m.players.some((q) => q !== me && q.team === me.team && q.alive && dist(q.pos, p) < BOT.elbowRoom) ? 5 : 0;
      if (score - crowd - bumps - slimy <= best) continue;
      best = score - crowd - bumps - slimy;
      const chest = Math.max(me.pos.y, pad ? pad.y : f.max.y) + 0.8;
      this.goal = { x, z, floor: f, pad };
      straight = !segBoxes(v3(me.pos.x, chest, me.pos.z), v3(to.x - me.pos.x, 0, to.z - me.pos.z), m.boxes, 0.4);
      const hole = pad ? 0 : this.hole(m.boxes, me.pos, x, Math.max(me.pos.y, f.max.y), z);
      leap = hole > 2.5 || hole > far(f) || (hole > 1 && !!segBoxes(v3(me.pos.x, chest, me.pos.z), v3(x - me.pos.x, 0, z - me.pos.z), m.boxes, 0.4)); // glass does not break in time for a jump
      good = sees || (clear && straight);
    }
    this.goalT = 1 + this.rng() * 1.6 + (this.goal?.pad ? way(this.goal.pad) / m.speed : 0); // time to get to the pad
    // Around walls it needs a way, but glass breaks and hides nobody. When it does not get to see anybody from here, it goes to where they are.
    this.hunts = !good;
    // Two who go to where the other one was would run around the same block after each other for ever, so after a while it goes somewhere else half of the time.
    const elsewhere = !good && this.blind > BOT.search && this.rng() < 0.5;
    this.way = good || elsewhere ? ((good && straight && !leap) || !this.goal ? null : v3(this.goal.x, this.goal.floor.max.y, this.goal.z)) : copy(foe.pos);
    this.follow(m, me);
  }

  private move(m: Match, me: Player, foe: Player, sees: boolean, shoots: boolean, cmd: Cmd): void {
    const boxes = m.boxes, rnd = this.rng;
    this.goalT -= DT;
    this.backT -= DT;
    this.blind = sees ? 0 : this.blind + DT;
    if (this.goal?.floor.src !== undefined) { // it moves, and the goal with it
      const { x, z, floor } = this.goal, now = boxes.find((b) => b.src === floor.src);
      this.goal = now ? { ...this.goal, x: x + now.min.x - floor.min.x, z: z + now.min.z - floor.min.z, floor: now } : null;
    }
    if (this.goal?.floor.glass && !boxes.includes(this.goal.floor)) this.goal = null; // it broke
    this.held = !m.clock || shoots || this.away ? 0 : this.held + DT;
    if (hypot(me.pos.x - this.last.x, me.pos.z - this.last.z) > 1.5) { this.last = copy(me.pos); this.held = 0; }
    if (this.held > BOT.patience && me.grounded && this.goal && hypot(this.goal.x - me.pos.x, this.goal.z - me.pos.z) >= 0.8) this.giveUp(boxes, me, this.goal);
    this.wayT -= DT;
    if (this.way && this.hunts && sees) this.goalT = Math.min(this.goalT, 0); // not later than that in the air
    const over = !me.grounded && this.groundBelow(boxes, me.pos.x, me.pos.y, me.pos.z, 12);
    // A wide body still stands on the edge when its middle is there already.
    const drops = this.goal?.how === 'drop' && me.grounded && me.pos.y > this.goal.floor.max.y + 0.5;
    const there = !this.goal || (!drops && hypot(this.goal.x - me.pos.x, this.goal.z - me.pos.z) < 0.8);
    // Somebody whom a pad throws up again and again never stands anywhere, so it thinks again in the air.
    const thrown = me.vel.y > 0 && there && !this.goal?.pad && !!this.way && !!m.arena.pads?.some((p) => Math.abs(p.x - me.pos.x) < p.w / 2 && Math.abs(p.z - me.pos.z) < p.d / 2);
    if (me.grounded || (over && (!this.goal || this.goalT < -1 || thrown))) {
      const goesOn = this.goalT > 0 && this.way && (there || this.wayT <= 0) ? this.follow(m, me) : !there;
      if (this.goalT <= 0 || !goesOn) this.chooseGoal(m, me, foe, sees);
    }
    // It backed over an edge. At first it only stops in the air, so it drops close to the edge, and a jump saves it only if it is quick.
    const slips = !!this.goal && !me.grounded && !over && !inside(this.goal.floor, this.goal.x, this.goal.z, 0.1);
    this.slipT = slips ? this.slipT + DT : 0;
    if (slips) {
      if (this.slipT < this.skill.heed) {
        const speed = hypot(me.vel.x, me.vel.z);
        if (speed > 1) { cmd.moveX = (-0.1 * me.vel.x) / speed; cmd.moveZ = (-0.1 * me.vel.z) / speed; } // the least that brakes
        return;
      }
      this.goal = null;
      this.backT = 0;
    }
    if (!this.goal && !me.grounded && !over) this.recover(m, me); // knocked off an edge with nothing in mind
    if (!this.goal) return;
    // Excuse Me: straight at whoever stands on the same floor.
    if (me.stats.ram && !me.fx.ram && sees && Math.abs(foe.pos.y - me.pos.y) < 1.5 && inside(this.goal.floor, foe.pos.x, foe.pos.z)) this.goal = { ...this.goal, x: foe.pos.x, z: foe.pos.z, pad: undefined };
    // Power Nap: rests while nobody looks.
    if (me.stats.nap && me.fx.nap && me.grounded && !sees && me.hp < me.stats.maxHp * 0.7 && m.overtime < 0 && !this.perils.length) return;
    const to = (me.grounded && this.goal.pad) || this.goal;
    let dir = flat(to.x - me.pos.x, to.z - me.pos.z);
    if (this.perils.length && (me.grounded || (over && !this.goal.pad))) dir = this.getAway(m, me, dir);
    else this.away = null;
    // Up in the air it is further from where a Vacuum Cleaner bursts, unless that one is above.
    const bursts = this.perils.some((b) => b.mode === MODE.hole && b.life < BOT.burstJump && b.pos.y < centre(me).y + 0.5 && dist(b.pos, centre(me)) < b.blast + BODY.height * me.stats.size);

    // How far the head is below the underside of the goal, and how far the body is beside it.
    const lift = this.goal.floor.min.y - me.pos.y - BODY.height * me.stats.size, beside = this.goal.pad ? -1 : gap(this.goal.floor, { min: me.pos, max: me.pos }) - BODY.half * me.stats.size;
    if (me.grounded) {
      this.fell = this.lifted = false;
      this.fallPlan = 'none';
      this.barred = false;
      let look = Math.max(1, pace(m, me) / MOVE.speed);
      if (this.goal.how === 'walk') look = Math.min(look, hypot(to.x - me.pos.x, to.z - me.pos.z));
      const ax = me.pos.x + dir.x * look, az = me.pos.z + dir.z * look;
      if (this.backT <= 0 && !this.groundBelow(boxes, ax, me.pos.y, az, 1.6, 0.05)) { // 0.05: where two floors meet, that is in neither of them
        const { x, z, floor, how } = this.goal;
        if (inside(floor, me.pos.x, me.pos.z)) this.goal = null;
        else if ((floor.src !== undefined || how === 'ride') && !this.ready(m, me, floor)) {
          // Waits until it comes near, but not below its edge.
          this.stuck = 0;
          if (how === 'ride') this.held = 0; // otherwise it gives up after a while, as everywhere
          const side = Math.floor(m.clock / 40 + me.id) % 2 ? 1 : -1, along = { x: dir.z * side, z: -dir.x * side };
          if (lift > -0.1 && beside < 0.2) { cmd.moveX = -dir.x; cmd.moveZ = -dir.z; }
          else if (sees && this.groundBelow(boxes, me.pos.x + along.x, me.pos.y, me.pos.z + along.z, 1.6)) { cmd.moveX = along.x; cmd.moveZ = along.z; } // nobody stands still while somebody shoots
          return;
        } else if (!how && this.hole(boxes, me.pos, x, Math.max(me.pos.y, floor.max.y), z) > this.far(m, me, floor)) {
          // Not from here: it was pushed, or the platform has moved.
          this.way = v3(x, floor.max.y, z);
          if (!this.follow(m, me)) this.goal = null;
          return;
        } else if (how !== 'drop') cmd.jump = true;
      } else if (this.goal.how === 'jump' && segBoxes(v3(me.pos.x, me.pos.y + 0.5, me.pos.z), v3(dir.x * look, 0, dir.z * look), boxes, 0.4)) {
        cmd.jump = true; // over what is in the way. On foot it would slide along it, to where another way begins, and come back again and again
      } else if (inside(this.goal.floor, me.pos.x, me.pos.z) && onIce(boxes, me)) {
        // It slides on for a while. When that ends beside the ice, it has to push back now.
        const speed = hypot(me.vel.x, me.vel.z), slide = speed / (2 * MOVE.iceAccel) + 0.12;
        if (speed > 2 && !this.groundBelow(boxes, me.pos.x + me.vel.x * slide, me.pos.y, me.pos.z + me.vel.z * slide, 1.6)) dir = flat(-me.vel.x, -me.vel.z);
      }
      // A higher platform close by: it jumps up beside it, not when it is already below its edge or touches a bouncy one.
      const rise = (this.goal?.floor.max.y ?? 0) - me.pos.y, up = this.goal?.floor.bouncy ? rise + 0.5 : Math.max(0, lift + 0.1);
      if (rise > 0.6 && rise < 3.3 / m.gravityAt(me.pos) && beside > (lift > -0.1 ? 0 : -0.1) && beside < 0.3 + pace(m, me) * up * 0.1) cmd.jump = true;
      this.stuck = hypot(me.vel.x, me.vel.z) < 2 ? this.stuck + DT : 0;
      if (this.stuck > (shoots ? 3 : 0.2)) { cmd.jump = true; this.barred = !wind(m, me); this.stuck = 0; } // it does not hop at glass that it shoots at
      if (bursts) cmd.jump = true;
      const near = me.stats.stomp > 0 && foe.alive && hypot(foe.pos.x - me.pos.x, foe.pos.z - me.pos.z) < 4;
      if (sees && rnd() < (near ? 6 : 0.5) * DT) cmd.jump = true;
    } else if (this.backT <= 0 || over) {
      // Over its own platform, the second jump is only for climbing onto the next one. Otherwise it is missing at the edge.
      const { x, z, floor, pad, how } = this.goal;
      this.lifted ||= !!m.arena.pads?.some((p) => me.vel.y > p.up * Math.sqrt(m.gravity) * 0.9 && Math.abs(p.x - me.pos.x) < p.w && Math.abs(p.z - me.pos.z) < p.d);
      const hops = pad && !this.lifted && me.pos.y < floor.max.y, to = hops ? pad : { x, z }; // after a hop on its way to the pad, it still has to get there
      dir = this.away ?? this.fly(m, me, to.x, to.z);
      const climbs = !hops && how !== 'drop' && floor.max.y > me.pos.y - 0.2 && !inside(floor, me.pos.x, me.pos.z) && (how === 'jump' || how === 'ride' || !!pad || inside(floor, me.pos.x, me.pos.z, 2.5));
      // Not while it still rises: right after the start of a jump, every higher goal is out of reach.
      if (!over && me.vel.y < 0 && me.pos.y < floor.max.y - (me.jumpsLeft ? 1.9 / m.gravityAt(me.pos) : 0.2)) this.fell = true;
      if (this.fell && !over) dir = this.recover(m, me);
      else if ((floor.bouncy ? me.pos.y < floor.max.y : lift > -0.1) && me.vel.y > 0 && beside > 0 && beside < 0.4) dir = { x: -dir.x, z: -dir.z }; // not under its edge
      // Thrown up by a pad, it stays above the pad until it is higher than its goal, or it would hit the underside.
      else if (pad && me.vel.y > 0 && me.pos.y < floor.max.y) dir = { x: clamp(pad.x - me.pos.x, -1, 1), z: clamp(pad.z - me.pos.z, -1, 1) };
      const slam = me.stats.stomp > 0 && over && hypot(foe.pos.x - me.pos.x, foe.pos.z - me.pos.z) < 4;
      if (me.vel.y < 0 && me.jumpsLeft > 0) {
        // It keeps the second jump when it arrives without. Under a ceiling, where a jump is lost, it waits as long as it can.
        const to = this.goal.floor, g = MOVE.gravity * m.gravityAt(me.pos), left = (me.vel.y + Math.sqrt(Math.max(0, me.vel.y ** 2 + 2 * g * (me.pos.y - to.max.y)))) / g;
        const arrives = gap(to, { min: me.pos, max: me.pos }) < pace(m, me) * (left - 0.05), low = me.pos.y < to.max.y + 0.3, roof = !low && !!segBoxes(centre(me), v3(0, 1.5 + BODY.height * me.stats.size * 0.5, 0), boxes, 0.4);
        if (((!over && !roof && !arrives) || climbs || slam || this.barred || bursts) && (me.pos.y > m.fieldY + 5 || me.pos.y > to.max.y - 1.9)) cmd.jump = true;
      }
      // Recoil Therapy carries it back up.
      if (me.stats.recoil && !over && me.vel.y < 0 && !me.jumpsLeft && me.ammo > 0) {
        cmd.aim = v3(me.pos.x - dir.x, me.pos.y - 10, me.pos.z - dir.z);
        cmd.fire = true;
      }
    }
    cmd.moveX = dir.x;
    cmd.moveZ = dir.z;
  }

  /**
   * Which way to go because of slime and open Vacuum Cleaners. It tries some directions in its mind, with walls, edges, belts and the pull.
   * Slime: only a way around it that still goes on, otherwise straight through. A Vacuum Cleaner: wherever it will be furthest away when that bursts.
   */
  private getAway(m: Match, me: Player, dir: { x: number; z: number }): { x: number; z: number } {
    this.awayT -= DT;
    if (this.awayT > 0) return this.away ?? dir;
    this.awayT = 0.1;
    const y = centre(me).y, body = BODY.height * me.stats.size, holes = this.perils.filter((b) => b.mode === MODE.hole && dist(b.pos, centre(me)) < POWER.vacuumReach), slime = this.perils.filter((b) => b.mode === MODE.stuck && dist(b.pos, centre(me)) < 9);
    const time = holes.length ? Math.max(...holes.map((b) => b.life)) : 0.6, top = pace(m, me), boxes = m.boxes.filter((b) => b.max.y > me.pos.y + 0.1 && b.min.y < me.pos.y + body);
    let least = Infinity, best: { x: number; z: number } | null = null;
    for (const turn of TURNS) {
      if (!holes.length && Math.abs(turn) > 1.2) break;
      const s = sin(turn), c = cos(turn), way = { x: dir.x * c - dir.z * s, z: dir.x * s + dir.z * c }, at = copy(me.pos);
      let cost = Math.abs(turn) * 0.5 - (this.away ? way.x * this.away.x + way.z * this.away.z : 0) * 0.4;
      for (let t = 0; t < time; t += 0.1) {
        const pull = wind(m, { ...me, pos: at }), belt = standsOn(m.arena.belts, { pos: at, grounded: me.grounded });
        for (const k of ['x', 'z'] as const) {
          const step = v3();
          step[k] = (way[k] * top + (pull?.[k] ?? 0) + (belt?.[k === 'x' ? 'vx' : 'vz'] ?? 0)) * 0.1;
          at[k] += step[k] * (segBoxes(v3(at.x, y, at.z), step, boxes, 0.45 * me.stats.size) ? 0 : 1);
        }
        if (slime.some((b) => dist(b.pos, v3(at.x, y, at.z)) < CLEAR)) { cost += 8; break; }
        if (turn && !this.groundBelow(m.boxes, at.x, me.pos.y, at.z, 1.6)) { cost += 20; break; }
      }
      for (const b of holes) cost += 4 * Math.max(0, b.blast + body - dist(b.pos, v3(at.x, y, at.z)));
      if (!turn && cost < 1) { best = null; break; } // nothing in the way
      if (cost < least) { least = cost; best = turn ? way : null; }
    }
    return (this.away = best) ?? dir;
  }

  /** It does not get on, for example because somebody pushes the same block from the other side. So it goes back a little, and then looks for another way. */
  private giveUp(boxes: Box[], me: Player, { x, z }: { x: number; z: number }): void {
    const under = (pad: number): Box | undefined => boxes.find((b) => inside(b, me.pos.x, me.pos.z, pad) && Math.abs(b.max.y - me.pos.y) < 0.1);
    const floor = under(0) ?? under(BODY.half * me.stats.size), dir = flat(x - me.pos.x, z - me.pos.z);
    this.held = -BOT.patience; // long enough to look for another way before it gives up again
    if (!floor) return;
    const back = (at: number, d: number, low: number, high: number): number => clamp(at - d * 4 + (this.rng() - 0.5) * 4, low + 0.7, high - 0.7);
    this.goal = { x: back(me.pos.x, dir.x, floor.min.x, floor.max.x), z: back(me.pos.z, dir.z, floor.min.z, floor.max.z), floor };
    this.way = null;
    this.goalT = 0.8;
  }

  /** Through the air to x, z. It brakes at the end, to land there and not behind it. Where nobody can fall off, good bots hardly do: whoever is slow gets hit. */
  private fly(m: Match, me: Player, x: number, z: number): { x: number; z: number } {
    const dx = x - me.pos.x, dz = z - me.pos.z, dir = flat(dx, dz), part = clamp(Math.sqrt(1.7 * MOVE.airAccel * hypot(dx, dz)) / pace(m, me), this.groundBelow(m.boxes, x + dir.x * 4, me.pos.y, z + dir.z * 4, 12) ? this.skill.swift : 0, 1);
    return { x: dir.x * part, z: dir.z * part };
  }

  /** Steers to the nearest platform where nothing hangs above the way up: beside it while below its top, onto it once above. */
  private recover(m: Match, me: Player): { x: number; z: number } {
    const { x, y, z } = me.pos, pad = me.stats.size * 0.5 + 0.3, old = this.goal?.floor;
    let best = Infinity, dir = { x: 0, z: 0 };
    for (const f of m.boxes) {
      if (f.kind !== 'floor') continue;
      const { min, max } = f, high = Math.max(0, max.y - 1) * 2 - (f === old ? 1 : 0), a = margin(min.x, max.x), b = margin(min.z, max.z), cx = clamp(x, min.x + a, max.x - a), cz = clamp(z, min.z + b, max.z - b);
      const above = y > max.y - 0.3, px = clamp(x, min.x - pad, max.x + pad), pz = clamp(z, min.z - pad, max.z + pad);
      const ways = above ? [[clamp(x, min.x, max.x), clamp(z, min.z, max.z)]] : inside(f, x, z, pad) ? [[min.x - pad, z], [max.x + pad, z], [x, min.z - pad], [x, max.z + pad]] : [[px, pz]];
      for (const [wx, wz] of ways) {
        const far = hypot(wx - x, wz - z), score = far + high;
        if (score >= best || (!above && segBoxes(v3(wx, y, wz), v3(0, max.y - y + 1, 0), m.boxes, pad - 0.29))) continue;
        best = score;
        this.goal = { x: cx, z: cz, floor: f };
        dir = above ? this.fly(m, me, cx, cz) : this.fly(m, me, wx, wz);
      }
    }
    return dir;
  }

  private defend(m: Match, me: Player, cmd: Cmd): void {
    // Falling: decide once per fall whether the timing works out.
    if (me.vel.y < 0 && me.pos.y < m.fieldY + 5) {
      if (this.fallPlan === 'none') this.fallPlan = this.rng() < this.skill.fallBlockChance ? 'block' : 'panic';
      if (this.fallPlan === 'block' && me.pos.y + me.vel.y * 0.15 < m.fieldY) cmd.block = true;
    } else if (me.vel.y > 0) this.fallPlan = 'none';

    const c = centre(me);
    if (me.stats.shove && me.blockCd <= 0 && m.enemies(me).some((q) => solid(q) && dist(q.pos, me.pos) < 4) && this.rng() < 2 * DT) cmd.block = true;
    for (const b of m.bullets) {
      if (b.mode && b.mode !== MODE.hoover) continue; // it does not fly
      // All of them are looked at in every step, so the cheap test comes first and nothing is allocated.
      const x = c.x - b.pos.x, y = c.y - b.pos.y, z = c.z - b.pos.z, { vel } = b;
      const speed = hypot(vel.x, vel.y, vel.z), reach = speed * 0.22 + 1.7;
      if (x * x + y * y + z * z > reach * reach || !m.canHit(b.owner, me) || this.judged.has(b.id)) continue;
      const t = (x * vel.x + y * vel.y + z * vel.z) / (speed * speed);
      if (t < 0 || t > 0.22 || hypot(x - vel.x * t, y - vel.y * t + (fallOf(m, b) * t * t) / 2, z - vel.z * t) > 1.6) continue;
      this.judged.add(b.id);
      const roll = this.rng();
      if (roll < this.skill.blockChance && me.blockCd <= 0) cmd.block = true;
      else if (roll > 1 - this.skill.dodgeChance) cmd.jump = true;
    }
  }
}
