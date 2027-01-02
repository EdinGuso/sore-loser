import { LARGEST } from './cards.ts';
import { BLOCK, BODY, DT, GUN, MOVE, POWER } from '../config.ts';
import { add, clamp, copy, dist, dot, hypot, len, lob, norm, scale, sub, v3 } from '../math.ts';
import type { V3 } from '../math.ts';
import { centre, LOOK, MAX_CARDS, MODE, solid } from '../match/state.ts';
import type { Bullet, Match, Player } from '../match/match.ts';

/*
 * What the special cards do, called from fixed places in src/sim/match. What they do with bullets is in
 * powers-bullets.ts. No card has code of its own in the match: everything
 * hangs on a value from statsFor. Only the host decides who is hit, healed or marked, but everybody runs `bonus`,
 * `pace` and the timers, so that a guest predicts its own steps and shots correctly.
 */

/** What a player carries for a while. Values ending in T, and mark, fly, angle, moon, ghost, early and ram, are times that run out. */
export const FX = [
  'slow', 'slowT', // Cold Feet: how many copies of it
  'mark',
  'pep', 'pepT', // Pep Talk: how many copies of it
  'fly',
  'wrap', // hits that Bubble Wrap still softens
  'fed', 'swapped', // 1 when this block has already healed, or changed places
  'ghost', 'ghosted', 'ghostBy', // ghosted: 1 when used in this fight. ghostBy: number of the player who did it + 1
  'angle', 'moon', // until the next one
  'lap', // 1 when the last fight was won
  'coin', // 1 when the next shot is a lucky one
  'early',
  'burn', 'burnT', 'burnBy', // Spicy Rounds: damage that is still to come, and number of the player who did it + 1
  'nap', 'still', // Power Nap: health that is left in this fight, and how long the player has not moved
  'kept', 'keep', // Keep the Change: how many bullets, and the damage of each
  'ram', // until the next one
  'piano', // Special Delivery: who has already sent this player one in this fight, one bit for each
  'vacs', // Vacuum Cleaner: shots since the last one that opened
  'again', // 1 when Loyalty Card or Boomerang Tax has put a bullet into an empty gun: until the gun is loaded anew, its last bullet is no Last Word
  'fried', // no card: 1 after a blocked touch of the energy field, until the player stands on something
] as const;
export type Fx = Record<(typeof FX)[number], number>;
const NO_FX = Object.fromEntries(FX.map((k) => [k, 0])) as Fx;
export const noFx = (): Fx => ({ ...NO_FX });
const TIMERS = ['slowT', 'mark', 'pepT', 'fly', 'angle', 'moon', 'early', 'burnT', 'ram'] as const;

/** Whether the shield stands still: whoever blocked the energy field has to land before it loads on, or cards for jumps let them live on the field for nothing. */
export const fried = ({ fx, blockT }: Player): boolean => !!fx.fried && blockT <= 0;

const low = (p: Player): boolean => p.hp < p.stats.maxHp * POWER.moodBelow;

/**
 * The factor of this many copies of a card that each give this much more, or less. Math.pow is not the same in every browser.
 * How many copies others have comes from the network, so there is an end.
 */
export function times(more: number, copies: number): number {
  let x = 1;
  for (let i = 0; i < Math.min(copies, MAX_CARDS); i++) x *= 1 + more;
  return Math.min(x, LARGEST);
}

/** Factor for the damage of a shot, from all bonuses that come and go. */
export function bonus(p: Player): number {
  const { stats: s, fx } = p;
  return times(POWER.moodMore, low(p) ? s.mood : 0) * times(POWER.pepMore, fx.pepT > 0 ? fx.pep : 0) * times(POWER.flyMore, fx.fly > 0 ? s.flyer : 0) *
    times(POWER.lapMore, fx.lap ? s.lap : 0) * times(POWER.earlyMore, fx.early > 0 ? s.early : 0);
}

/**
 * Damage of a whole shot right now, with all its bullets. Whatever else a player does takes a part of it, so that it grows with the
 * cards. Not of one bullet: Scatterbrain makes those weaker.
 */
export const shotDamage = (p: Player): number => p.stats.damage * p.stats.pellets * bonus(p);

/** Blank Cheque: whether an empty gun shoots on for health, also while it reloads. */
export const pays = (p: Player): boolean => p.stats.cheque > 0 && p.ammo <= 0 && p.hp > POWER.chequeStop;

/** How many shots come before the next one that is a Vacuum Cleaner. 0: the next one is it. */
export const beforeVacuum = (p: Player): number => POWER.vacuumEvery - 1 - p.fx.vacs;

/** Top speed on the ground right now. */
export function pace(m: Match, p: Player): number {
  const { stats: s, fx } = p;
  return m.speed * s.speed * times(POWER.moodMore / 2, low(p) ? s.mood : 0) * times(POWER.lapMore / 2, fx.lap ? s.lap : 0) * times(POWER.earlyMore / 2, fx.early > 0 ? s.early : 0) *
    times(POWER.retreatMore, p.reloadT > 0 ? s.retreat : 0) * times(-POWER.chillSlow, fx.slowT > 0 ? fx.slow : 0);
}
/** Faster than this, somebody of this size could be on the other side of the thinnest wall after one step. The only limit for the speed of a player. */
export const topSpeed = (size: number): number => (2 * BODY.half * size + MOVE.thinnest) / DT;

/** Runs the timers. False when the player is out: burnt, or a ghost that is gone for good. */
export function runTimers(m: Match, p: Player): boolean {
  const { fx } = p, parts = (): number => Math.ceil((fx.burnT * POWER.burnTicks) / POWER.burnTime), before = parts();
  for (const k of TIMERS) fx[k] = Math.max(0, fx[k] - DT);
  if (fx.burn > 0 && parts() < before && !m.predict) {
    const part = fx.burn / before;
    fx.burn -= part;
    m.effect('spicy', p, centre(p));
    m.hurt(p, part, v3(0, 1, 0), m.players[fx.burnBy - 1]);
    if (!p.alive) return false;
  }
  if (!fx.ghost) return true;
  fx.ghost = Math.max(m.predict ? 1e-3 : 0, fx.ghost - DT); // the guest waits for the host to end it
  if (fx.ghost || p.hp > 0) return true; // with health: a burn has knocked somebody out for it in this step
  m.die(p, fx.ghostBy ? m.players[fx.ghostBy - 1] : null);
  return false;
}

/** A player's block has caught a bullet that came from another one. */
export function onCatch(m: Match, p: Player, b: Bullet, from: Player): void {
  const { stats: s, fx } = p;
  if (s.parry && p.blockT > s.blockTime - POWER.parryTime) {
    b.damage *= POWER.parryDamage;
    // Once, however many bullets it catches.
    const rest = Math.max(p.blockT + BLOCK.rest, s.blockCooldown * POWER.parryCooldown);
    if (rest < p.blockCd) {
      p.blockCd = rest;
      m.effect('parry', p, b.pos);
    }
  }
  if (s.snack && !fx.fed) {
    fx.fed = 1;
    m.heal(p, s.snack);
    m.effect('snack', p, b.pos);
  }
  if (s.pep) {
    for (const q of m.players) {
      if (q.team !== p.team || !q.alive || dist(q.pos, p.pos) > POWER.pepReach) continue;
      q.fx.pep = q.fx.pepT > 0 ? Math.max(q.fx.pep, s.pep) : s.pep;
      q.fx.pepT = POWER.pepTime;
    }
    m.effect('pep', p, centre(p));
  }
  const swap = m.swaps.find(([a, q]) => a === p && q === from);
  if (swap) swap[2].push(b);
  else if (s.swap && !fx.swapped && from !== p && solid(from)) {
    fx.swapped = 1;
    m.swaps.push([p, from, [b]]);
  }
}

/** Two players change places, and the bullets caught in this step fly on from the new one, side by side. */
export function swapPlaces(m: Match, a: Player, b: Player, bullets: Bullet[]): void {
  if (!a.alive || !b.alive) return;
  const was = copy(a.pos);
  m.effect('swap', a, centre(a), centre(b));
  // Do Not Disturb has thrown them: they fly on, away from the new place of its owner. Whoever only runs stops, as without that card.
  const flies = a.stats.shove && hypot(b.vel.x, b.vel.z) > pace(m, b) * 1.15 ? v3(-b.vel.x, b.vel.y, -b.vel.z) : v3();
  m.moveTo(a, b.pos);
  m.moveTo(b, was);
  b.vel = flies;
  const from = centre(a), way = norm(sub(centre(b), from)), side = norm(v3(-way.z, 0, way.x)), n = bullets.length;
  bullets.forEach((x, i) => {
    const speed = len(x.vel);
    if (!speed) return; // on its way back to a delayed player it already sticks to a wall
    x.pos = add(add(from, way, 1.2), side, (i - (n - 1) / 2) * Math.min(0.2, 0.6 / (n - 1))); // no wider than a player, who has room there
    x.prev = copy(x.pos);
    x.vel = scale(norm(lob(sub(centre(b), x.pos), speed, fallOf(m, x))), speed);
  });
}

/** Whether a hit of this bullet is one for the cards of its maker. Of what cards make, only the small ones of Family Pack. */
export const counts = (b: Bullet): boolean => !b.child || b.look === LOOK.kid;

/** A bullet or its blast has hit a player. Only its maker's cards count: a blocked one does nothing extra to them. */
export function onHit(m: Match, p: Player, b: Bullet, damage: number): void {
  const from = m.players[b.by], s = from.stats, { fx } = p;
  if (b.look === LOOK.piano) m.effect('piano', from, b.pos);
  if (!counts(b) || b.by !== b.owner || m.predict) return;
  if (s.spicy && solid(p)) {
    fx.burn += damage * s.spicy;
    // Longer by whole parts, so that the next one still comes in time. From the start again, quick hits kept putting it off.
    const part = POWER.burnTime / POWER.burnTicks;
    fx.burnT += fx.burnT > 0 ? Math.floor((POWER.burnTime - fx.burnT) / part) * part : POWER.burnTime;
    fx.burnBy = from.id + 1;
  }
  if (s.loyal && from.reloadT <= 0 && from.ammo < s.ammo) {
    if (from.ammo <= 0) from.fx.again = 1;
    from.ammo = Math.min(s.ammo, from.ammo + s.loyal);
    m.effect('loyal', from, centre(from));
  }
  if (s.chill && p.alive) {
    fx.slow = fx.slowT > 0 ? Math.max(fx.slow, s.chill) : s.chill;
    fx.slowT = POWER.chillTime;
    m.effect('chill', p, b.pos);
  }
  if (s.mark && p.alive) {
    if (!fx.mark) m.effect('mark', p, b.pos);
    fx.mark = POWER.markTime;
  }
  if (s.one) {
    from.ammo = s.ammo + s.loyal; // the bullet of Loyalty Card comes on top
    from.reloadT = 0;
    m.effect('one', from, b.pos);
  }
}

/** How much is left of the damage, after what the victim carries. */
export function soften(m: Match, p: Player, damage: number, from: Player | null): number {
  if (!from || from === p) return damage;
  if (p.fx.mark > 0 && from.team !== p.team) damage *= Math.max(times(POWER.markMore, from.stats.mark), 1 + POWER.markTeam);
  if (p.fx.wrap <= 0 || damage < POWER.wrapFrom) return damage;
  p.fx.wrap--;
  m.effect('wrap', p, centre(p));
  return damage * POWER.wrapDamage;
}

/** Health has reached 0. True when the player stays as a ghost. */
export function onDown(m: Match, p: Player, from: Player | null): boolean {
  if (from && from.team !== p.team && from.alive && from.fx.ghost && !from.hp) {
    from.hp = from.stats.maxHp * POWER.ghostBack; // a ghost with health is alive again at the end of the step
    m.effect('sore', from, centre(from), centre(p));
  }
  if (from && from.team !== p.team && from.stats.lap && from.alive) {
    from.ammo = Math.max(from.ammo, from.stats.ammo); // One and Done with Loyalty Card can have one more
    from.reloadT = from.fx.again = 0;
    m.heal(from, POWER.lapHeal * from.stats.lap);
    m.effect('lap', from, centre(from));
  }
  if (!p.stats.sore || p.fx.ghosted) return false;
  p.fx.ghosted = 1;
  p.fx.ghost = POWER.ghostTime;
  p.fx.ghostBy = from ? from.id + 1 : 0;
  p.fx.burn = 0; // or it could end the way back at once
  p.ammo = p.stats.ammo;
  p.reloadT = p.fx.again = 0;
  m.effect('sore', p, centre(p));
  return true;
}

/** speed: how fast the player came down. */
export function onLand(m: Match, p: Player, speed: number): void {
  const { stomp } = p.stats, [least, most] = POWER.stompDamage;
  if (!stomp || speed < POWER.stompFrom || m.predict || m.phase !== 'fight') return;
  const damage = clamp(least + (speed - POWER.stompFrom) * POWER.stompMore, least, most) * stomp * shotDamage(p);
  m.effect('stomp', p, p.pos);
  for (const q of m.players) {
    const c = centre(q);
    if (!solid(q) || q.blockT > 0 || !m.canHit(p.id, q) || dist(c, p.pos) > POWER.stompReach) continue;
    m.push(q, norm(add(sub(c, p.pos), v3(0, 2, 0))), POWER.stompPush);
    m.hurt(q, damage, v3(0, 1, 0), p);
  }
}

/** How fast a bullet falls. Neither the option for gravity nor light air changes it, and what is steered does not fall. */
export function fallOf(m: Match, b: Bullet): number {
  if (b.homing > 0 || b.back === 2) return 0;
  return b.look === LOOK.piano ? POWER.pianoFall : GUN.bulletGravity * (b.child && b.look !== LOOK.kept ? 1 : m.players[b.by].stats.gravity);
}

/** Whether this player's Rush Hour slows this bullet down. Only what flies: slime, an open Vacuum Cleaner and a waiting echo would just stay longer. */
export const slows = (m: Match, p: Player, b: Bullet): boolean => p.stats.rush > 0 && (b.mode === MODE.fly || b.mode === MODE.hoover) && p.alive && m.canHit(b.owner, p) && dist(centre(p), b.pos) < POWER.rushReach;
/** How much of a step a bullet flies. */
export const flow = (m: Match, b: Bullet): number => (m.players.some((p) => slows(m, p, b)) ? POWER.rushSpeed : 1);

/** Do Not Disturb: a block throws all opponents nearby away, except those who block too. */
export function shove(m: Match, p: Player): void {
  if (m.predict || m.phase !== 'fight') return;
  m.effect('shove', p, centre(p));
  for (const q of m.enemies(p)) {
    if (!solid(q) || q.blockT > 0 || dist(q.pos, p.pos) >= POWER.shoveReach) continue;
    const way = norm(add(norm(sub(q.pos, p.pos)), v3(0, POWER.shoveUp, 0)));
    m.push(q, way, POWER.shovePush * p.stats.shove);
    m.hurt(q, POWER.shoveDamage * p.stats.shove * shotDamage(p), way, p);
  }
}

/** Seconds that a fired bullet with this speed lives: every one flies as far as a normal one. */
export const flightOf = (speed: number): number => Math.min(GUN.longestLife, (GUN.bulletLife * GUN.bulletSpeed) / speed);

/** Damage of a bullet right now: with Late Bloomer it grows on the way. */
export function ripe(m: Match, b: Bullet): number {
  const { bulletSpeed, bloom } = m.players[b.by].stats, whole = flightOf(b.owner === b.by ? bulletSpeed : Math.min(BLOCK.fastest, bulletSpeed)); // a blocked one may come back slower
  return b.damage * (b.child ? 1 : times(POWER.bloomMore * Math.max(0, whole - b.life), bloom));
}

/** How an open Vacuum Cleaner pulls at a player, as a speed that is added to their own. Null when there is none. */
export function wind(m: Match, p: Player): V3 | null {
  let sum: V3 | null = null;
  for (const b of m.bullets) {
    if (b.mode !== MODE.hole || !m.canHit(b.owner, p) || p.fx.ghost) continue;
    const way = sub(b.pos, centre(p)), d = len(way);
    if (d > POWER.vacuumReach) continue;
    sum = add(sum ?? v3(), way, (POWER.vacuumPull * Math.min(1, d / 1.5)) / (d || 1));
  }
  const l = sum ? len(sum) : 0;
  return sum && l > POWER.vacuumPull ? scale(sum, POWER.vacuumPull / l) : sum;
}

/** Excuse Me: whoever is in the way gets hurt and flies, on the host only. */
export function ram(m: Match, p: Player): void {
  const speed = hypot(p.vel.x, p.vel.z), way = norm(v3(p.vel.x, 0, p.vel.z));
  if (m.predict || m.phase !== 'fight' || !p.alive || p.fx.ram > 0 || speed < POWER.ramFrom) return;
  for (const q of m.enemies(p)) {
    const to = v3(q.pos.x - p.pos.x, 0, q.pos.z - p.pos.z);
    if (!solid(q) || len(to) > (p.stats.size + q.stats.size) * 0.5 + 0.35 || Math.abs(q.pos.y - p.pos.y) > 1.3 || dot(norm(to), way) < 0.4) continue;
    p.fx.ram = POWER.ramEvery;
    m.effect('ram', p, centre(q));
    if (q.blockT > 0) { p.vel = scale(p.vel, -0.6); return; }
    m.push(q, norm(add(way, v3(0, 0.6, 0))), POWER.ramPush);
    m.hurt(q, POWER.ramDamage * p.stats.ram * shotDamage(p), way, p);
    return;
  }
}

/** Counts how long somebody has not moved or shot, which the dolls of Doll Shop notice, too. Power Nap heals them. */
export function nap(m: Match, p: Player): void {
  const { fx, stats: s } = p, was = fx.still;
  fx.still = p.grounded && hypot(p.vel.x, p.vel.z) < 0.5 && p.fireCd <= 0 && m.phase === 'fight' ? fx.still + DT : 0;
  if (fx.still < POWER.napAfter || fx.nap <= 0 || fx.ghost || p.hp >= s.maxHp || m.predict) return;
  if (was < POWER.napAfter) m.effect('nap', p, centre(p));
  const part = Math.min(fx.nap, s.nap * POWER.napHeal * DT, s.maxHp - p.hp);
  m.heal(p, part);
  fx.nap -= part; // exactly 0 at the end. Measured by the health, a tiny rest stayed for good
}
