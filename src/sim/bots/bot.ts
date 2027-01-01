// How a bot decides: which card, whom to shoot at, when to block. How it walks is in walker.ts, what it remembers in ground.ts.
import { CARDS, TIERS } from '../cards/cards.ts';
import { BODY, BOT, DOLLS, DT, GUN, POWER, ROUND } from '../config.ts';
import { add, copy, dist, hypot, lerp, lob, segBoxes, segSphere, sub, v3 } from '../math.ts';
import type { V3 } from '../math.ts';
import { feetOf, fools, sheetsAt } from '../mechanics.ts';
import { centre, eye, MODE, solid } from '../match/match.ts';
import type { Cmd, Match, Player } from '../match/match.ts';
import { pathsOf } from './paths.ts';
import { fallOf } from '../cards/powers.ts';
import { Walker } from './walker.ts';

/** By Rules.bots: easy, normal, hard. */
const LEVELS = [
  { ...BOT, reactionTicks: 18, aimError: 0.12, aimFollow: 6, blockChance: 0.15, fallBlockChance: 0.2, dodgeChance: 0.1, careless: 0.6, heed: 1.2, swift: 0 },
  BOT,
  { ...BOT, reactionTicks: 7, aimError: 0.035, aimFollow: 13, blockChance: 0.6, fallBlockChance: 0.8, dodgeChance: 0.45, careless: 0.2, heed: 0.25, swift: 1 },
];

export class Bot extends Walker {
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
    this.seen.push({ pos: centre(foe), vel: copy(foe.vel), grounded: foe.grounded });
    if (this.seen.length > this.skill.reactionTicks) this.seen.shift();
    let target: { pos: V3; vel: V3 } = this.seen[0];
    const from = eye(me), sees = this.sees(m, me, foe, target.pos), top = this.bounces(m, this.seen[0], sees);
    if (top && !segBoxes(from, sub(top, from), this.solid)) target = { pos: top, vel: v3() };
    const d = dist(from, target.pos);
    this.perils = m.bullets.filter((b) => ((b.mode === MODE.stuck && b.life < POWER.clingTime - this.skill.heed) || (b.mode === MODE.hole && b.life < POWER.vacuumTime - this.skill.heed)) && m.canHit(b.owner, me));

    this.aimAt(me, target, d, cmd);
    this.move(m, me, foe, sees, cmd);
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
    } else if (me.ammo < me.stats.ammo * 0.5) cmd.reload = true;
    return cmd;
  }

  /** Whether it sees somebody, who is or was at this place. */
  protected sees(m: Match, me: Player, foe: Player, at: V3): boolean {
    const from = eye(me), sheets = sheetsAt(m.arena, m.clock), feet = v3(at.x, at.y - (BODY.height * foe.stats.size) / 2 + 0.25, at.z);
    const clear = (to: V3): boolean => !segBoxes(from, sub(to, from), this.solid) && !segBoxes(from, sub(to, from), sheets);
    if (!solid(foe) || fools(m.arena, m.boxes, foe)) return false;
    return clear(at) || (this.solid.some((b) => b.skin === 'door') && clear(feet)) || (sheets.length > 0 && dist(from, feet) < BOT.feetFrom && clear(feet)); // feet below a door, or from near below a sheet
  }

  /** Somebody who passes for a doll could be any of those nearby. So the bot goes and looks at one after the other, and sometimes shoots. */
  protected among(m: Match, foe: Player): Player {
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
  protected chooseTarget(m: Match, me: Player): Player {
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

  /**
   * Somebody who stays on a lift pad goes up and down too fast for the aim. Whoever has seen that once aims at the place where they turn round,
   * because they are slow there. null for everybody else: who takes a pad only once, jumps beside it, or stands anywhere.
   */
  protected bounces(m: Match, { pos, vel, grounded }: { pos: V3; vel: V3; grounded: boolean }, sees: boolean): V3 | null {
    const rises = vel.y > 0;
    if (!this.bounce.pad && !rises) return null; // nearly always
    const pad = grounded ? undefined : m.arena.pads?.find((p) => Math.abs(p.x - pos.x) < p.w / 2 + 0.5 && Math.abs(p.z - pos.z) < p.d / 2 + 0.5 && pos.y > p.y);
    if (pad !== this.bounce.pad) this.bounce = { pad, rises: false, top: null, again: false };
    if (!pad) return null;
    const { bounce } = this, thrown = vel.y > pad.up * Math.sqrt(m.gravity) * 0.9; // and not a jump onto the pad or in the air
    bounce.again ||= !!bounce.top && thrown;
    if (!rises && bounce.rises && sees) bounce.top = copy(pos);
    bounce.rises = rises && (bounce.rises || thrown);
    return bounce.again ? bounce.top : null;
  }

  protected mateInLine(m: Match, me: Player, to: V3): boolean {
    if (!m.rules.friendlyFire) return false;
    const from = eye(me), d = sub(to, from);
    return m.players.some((p) => p !== me && p.team === me.team && p.alive && segSphere(from, d, centre(p), 0.8 * p.stats.size) >= 0);
  }

  protected aimAt(me: Player, target: { pos: V3; vel: V3 }, d: number, cmd: Cmd): void {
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

  protected defend(m: Match, me: Player, cmd: Cmd): void {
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
