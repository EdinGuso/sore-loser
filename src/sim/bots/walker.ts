// How a bot walks: where it goes, how it gets there, and what it keeps away from.
import { padHeight } from '../arenas/arenas.ts';
import type { Pad } from '../arenas/arenas.ts';
import { BODY, BOT, DT, MOVE, POWER } from '../config.ts';
import { clamp, copy, cos, dist, hypot, lerp, segBoxes, sin, sub, v3 } from '../math.ts';
import type { Box, V3 } from '../math.ts';
import { sheetsAt, standsOn } from '../mechanics.ts';
import { centre, eye, MODE } from '../match/match.ts';
import type { Cmd, Match, Player } from '../match/match.ts';
import { pathsOf } from './paths.ts';
import { pace, wind } from '../cards/powers.ts';
import { DEADLY } from '../rules.ts';
import { Ground, inside, gap } from './ground.ts';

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

/** Where a bot goes, and how it gets there. */
export class Walker extends Ground {
  /** The next stretch of its way. False when there is none, then the way is over. */
  protected follow(m: Match, me: Player): boolean {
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

  protected chooseGoal(m: Match, me: Player, foe: Player, sees: boolean): void {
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

  protected move(m: Match, me: Player, foe: Player, sees: boolean, cmd: Cmd): void {
    const boxes = m.boxes, rnd = this.rng;
    this.goalT -= DT;
    this.backT -= DT;
    this.blind = sees ? 0 : this.blind + DT;
    if (this.goal?.floor.src !== undefined) { // it moves, and the goal with it
      const { x, z, floor } = this.goal, now = boxes.find((b) => b.src === floor.src);
      this.goal = now ? { ...this.goal, x: x + now.min.x - floor.min.x, z: z + now.min.z - floor.min.z, floor: now } : null;
    }
    if (this.goal?.floor.glass && !boxes.includes(this.goal.floor)) this.goal = null; // it broke
    this.held = !m.clock || this.away ? 0 : this.held + DT;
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
      }
      // A higher platform close by: it jumps up beside it, not when it is already below its edge or touches a bouncy one.
      const rise = (this.goal?.floor.max.y ?? 0) - me.pos.y, up = this.goal?.floor.bouncy ? rise + 0.5 : Math.max(0, lift + 0.1);
      if (rise > 0.6 && rise < 3.3 / m.gravityAt(me.pos) && beside > (lift > -0.1 ? 0 : -0.1) && beside < 0.3 + pace(m, me) * up * 0.1) cmd.jump = true;
      this.stuck = hypot(me.vel.x, me.vel.z) < 2 ? this.stuck + DT : 0;
      if (this.stuck > 0.2) { cmd.jump = true; this.barred = !wind(m, me); this.stuck = 0; }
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
      if (this.fell && !over) {
        dir = this.recover(m, me);
        // Whole glass in front of its body: it shoots its way in.
        const way = flat(this.goal.x - me.pos.x, this.goal.z - me.pos.z), from = eye(me), front = segBoxes(from, v3(way.x * 3, 0, way.z * 3), boxes, BODY.half * me.stats.size)?.box;
        if (front?.glass && front.kind === 'cover') {
          cmd.aim = v3(clamp(from.x, front.min.x + 0.2, front.max.x - 0.2), from.y, clamp(from.z, front.min.z + 0.2, front.max.z - 0.2));
          cmd.fire = true;
        }
      } else if ((floor.bouncy ? me.pos.y < floor.max.y : lift > -0.1) && me.vel.y > 0 && beside > 0 && beside < 0.4) dir = { x: -dir.x, z: -dir.z }; // not under its edge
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
  protected getAway(m: Match, me: Player, dir: { x: number; z: number }): { x: number; z: number } {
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
  protected giveUp(boxes: Box[], me: Player, { x, z }: { x: number; z: number }): void {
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
  protected fly(m: Match, me: Player, x: number, z: number): { x: number; z: number } {
    const dx = x - me.pos.x, dz = z - me.pos.z, dir = flat(dx, dz), part = clamp(Math.sqrt(1.7 * MOVE.airAccel * hypot(dx, dz)) / pace(m, me), this.groundBelow(m.boxes, x + dir.x * 4, me.pos.y, z + dir.z * 4, 12) ? this.skill.swift : 0, 1);
    return { x: dir.x * part, z: dir.z * part };
  }

  /** Through the air to x, z, and first past the nearer end of a wall that stands in between. */
  protected around(m: Match, me: Player, x: number, z: number): { x: number; z: number } {
    const half = BODY.half * me.stats.size, wall = segBoxes(centre(me), v3(x - me.pos.x, 0, z - me.pos.z), m.boxes.filter((b) => b.kind === 'cover' && !b.glass), half - 0.01); // 0.01: also when it touches the wall
    if (!wall) return this.fly(m, me, x, z);
    const { min, max } = wall.box, room = half + 0.3, beside = (k: 'x' | 'z'): number => (wall.n[k] ? wall.n[k] > 0 : 2 * me.pos[k] > min[k] + max[k]) ? max[k] + room - me.pos[k] : min[k] - room - me.pos[k];
    return flat(beside('x'), beside('z'));
  }

  /** Steers to the nearest platform where nothing hangs above the way up, and no wall stands in the way once above: beside it while below its top, then onto it. */
  protected recover(m: Match, me: Player): { x: number; z: number } {
    const { x, y, z } = me.pos, pad = me.stats.size * 0.5 + 0.3, old = this.goal?.floor;
    let best = Infinity, dir = { x: 0, z: 0 };
    for (const f of m.boxes) {
      if (f.kind !== 'floor') continue;
      const { min, max } = f, high = Math.max(0, max.y - 1) * 2 - (f === old ? 1 : 0), a = margin(min.x, max.x), b = margin(min.z, max.z), cx = clamp(x, min.x + a, max.x - a), cz = clamp(z, min.z + b, max.z - b);
      const above = y > max.y - 0.3, px = clamp(x, min.x - pad, max.x + pad), pz = clamp(z, min.z - pad, max.z + pad);
      const ways = above ? [[clamp(x, min.x, max.x), clamp(z, min.z, max.z)]] : inside(f, x, z, pad) ? [[min.x - pad, z], [max.x + pad, z], [x, min.z - pad], [x, max.z + pad]] : [[px, pz]];
      for (const [wx, wz] of ways) {
        const far = hypot(wx - x, wz - z), score = far + high;
        if (score >= best || (above ? segBoxes(v3(x, Math.max(y, max.y) + 0.5, z), v3(wx - x, 0, wz - z), m.boxes) : segBoxes(v3(wx, y, wz), v3(0, max.y - y + 1, 0), m.boxes, pad - 0.29))) continue;
        best = score;
        this.goal = { x: cx, z: cz, floor: f };
        dir = above ? this.fly(m, me, cx, cz) : this.around(m, me, wx, wz);
      }
    }
    return dir;
  }
}
