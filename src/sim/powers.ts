import { DT, GUN, POWER } from './config.ts';
import { add, clamp, copy, dist, len, norm, scale, segBoxes, sub, v3 } from './math.ts';
import { centre } from './match.ts';
import type { Bullet, Match, Player } from './match.ts';

/*
 * What the special cards do, called from fixed places in match.ts. No card has code of its own there: everything
 * hangs on a value from statsFor. Only the host decides who is hit, healed or marked, but everybody runs `bonus`,
 * `pace` and the timers, so that a guest predicts its own steps and shots correctly.
 */

/** What a player carries for a while. Values ending in T, and mark, fly, angle, moon and ghost, are times that run out. */
export const FX = [
  'slow', 'slowT', // Cold Feet: how much slower
  'mark',
  'pep', 'pepT', // Pep Talk: how much more damage
  'fly',
  'wrap', // hits that Bubble Wrap still softens
  'fed', // 1 when this block has already healed
  'ghost', 'ghosted', 'ghostBy', // ghosted: 1 when used in this fight. ghostBy: number of the player who did it + 1
  'angle', 'moon', // until the next one
  'lap', // 1 when the last fight was won
  'coin', // 1 when the next shot is a lucky one
] as const;
export type Fx = Record<(typeof FX)[number], number>;
export const noFx = (): Fx => Object.fromEntries(FX.map((k) => [k, 0])) as Fx;
const TIMERS = ['slowT', 'mark', 'pepT', 'fly', 'angle', 'moon'] as const;

const low = (p: Player): boolean => p.hp < p.stats.maxHp * POWER.moodBelow;

/** Factor for the damage of a shot. All bonuses that come and go are added, never multiplied with each other. */
export function bonus(p: Player): number {
  const { stats: s, fx } = p;
  return 1 + Math.min(POWER.bonusMax, (low(p) ? s.mood : 0) + (fx.pepT > 0 ? fx.pep : 0) + (fx.fly > 0 ? s.flyer : 0) + (fx.lap ? s.lap : 0));
}

/** Top speed on the ground right now. */
export function pace(m: Match, p: Player): number {
  const { stats: s, fx } = p;
  const fast = s.speed * (1 + (low(p) ? s.mood / 2 : 0) + (fx.lap ? s.lap / 2 : 0) + (p.reloadT > 0 ? s.retreat : 0));
  return m.speed * Math.min(POWER.paceMax, fast) * (fx.slowT > 0 ? 1 - fx.slow : 1);
}

/** Runs the timers. False when a ghost is gone for good. */
export function runTimers(m: Match, p: Player): boolean {
  const { fx } = p;
  for (const k of TIMERS) fx[k] = Math.max(0, fx[k] - DT);
  if (!fx.ghost) return true;
  fx.ghost = Math.max(m.predict ? 1e-3 : 0, fx.ghost - DT); // the guest waits for the host to end it
  if (fx.ghost) return true;
  m.die(p, fx.ghostBy ? m.players[fx.ghostBy - 1] : null);
  return false;
}

/** A player's block has caught a bullet that came from another one. */
export function onCatch(m: Match, p: Player, b: Bullet, from: Player): void {
  const { stats: s, fx } = p;
  if (s.parry && p.blockT > s.blockTime - POWER.parryTime) {
    // A bullet can fly back and forth between two shields many times.
    b.damage = Math.max(b.damage, Math.min(b.damage * POWER.parryDamage, m.players[b.by].stats.damage * POWER.parryMax));
    // Once, however many bullets it catches, and never so much that quick bullets keep it shielded most of the time.
    const rest = Math.max(p.blockT + POWER.parryRest, s.blockCooldown * POWER.parryCooldown);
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
  if (s.swap && from !== p && from.alive && !from.fx.ghost && !m.swaps.some(([a]) => a === p)) m.swaps.push([p, from, b]);
}

/** Two players change places, and the caught bullet flies on from the new one. */
export function swapPlaces(m: Match, a: Player, b: Player, bullet: Bullet): void {
  if (!a.alive || !b.alive) return;
  const was = copy(a.pos);
  m.effect('swap', a, centre(a), centre(b));
  m.moveTo(a, b.pos);
  m.moveTo(b, was);
  const from = centre(a), way = norm(sub(centre(b), from));
  bullet.pos = add(from, way, 1.2);
  bullet.prev = copy(bullet.pos);
  bullet.vel = scale(way, len(bullet.vel));
}

/** A bullet has hit a player directly. Only its maker's cards count: a blocked one does nothing extra to them. */
export function onHit(m: Match, p: Player, b: Bullet): void {
  const from = m.players[b.by], s = from.stats, { fx } = p;
  if (b.child || b.by !== b.owner || m.predict) return;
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
    from.ammo = s.ammo;
    from.reloadT = 0;
    m.effect('one', from, b.pos);
  }
}

/** How much is left of the damage, after what the victim carries. */
export function soften(m: Match, p: Player, damage: number, from: Player | null): number {
  if (!from || from === p) return damage;
  if (p.fx.mark > 0 && from.team !== p.team) damage *= 1 + Math.max(from.stats.mark, POWER.markTeam);
  if (p.fx.wrap <= 0 || damage < POWER.wrapFrom) return damage;
  p.fx.wrap--;
  m.effect('wrap', p, centre(p));
  return damage * POWER.wrapDamage;
}

/** Health has reached 0. True when the player stays as a ghost. */
export function onDown(m: Match, p: Player, from: Player | null): boolean {
  if (from && from.team !== p.team && from.stats.lap && from.alive) {
    from.ammo = from.stats.ammo;
    from.reloadT = 0;
    m.heal(from, POWER.lapHeal);
    m.effect('lap', from, centre(from));
  }
  if (!p.stats.sore || p.fx.ghosted) return false;
  p.fx.ghosted = 1;
  p.fx.ghost = POWER.ghostTime;
  p.fx.ghostBy = from ? from.id + 1 : 0;
  p.ammo = p.stats.ammo;
  p.reloadT = 0;
  m.effect('sore', p, centre(p));
  return true;
}

/** speed: how fast the player came down. */
export function onLand(m: Match, p: Player, speed: number): void {
  const { stomp } = p.stats, [least, most] = POWER.stompDamage;
  if (!stomp || speed < POWER.stompFrom || m.predict || m.phase !== 'fight') return;
  const damage = (Math.min(POWER.stompMax, clamp(least + (speed - POWER.stompFrom) * 2, least, most) * (0.5 + stomp / 2)) * m.rules.damage) / 100;
  m.effect('stomp', p, p.pos);
  for (const q of m.players) {
    const c = centre(q);
    if (!q.alive || q.fx.ghost || q.blockT > 0 || !m.canHit(p.id, q) || dist(c, p.pos) > POWER.stompReach) continue;
    m.push(q, norm(add(sub(c, p.pos), v3(0, 2, 0))), POWER.stompPush);
    m.hurt(q, damage, v3(0, 1, 0), p);
  }
}

/** The little moon of Unpaid Intern shoots by itself, on the host only. Its bullets trigger no other card. */
export function moonShot(m: Match, p: Player): void {
  if (!p.stats.moon || p.fx.moon > 0 || m.predict || m.phase !== 'fight' || !p.alive) return;
  const from = moonOf(p);
  const walls = m.boxes.filter((b) => !b.glass); // it shoots at whoever it sees, and glass breaks
  let best = POWER.moonReach, to = null;
  for (const q of m.enemies(p)) {
    const c = centre(q), d = dist(c, from);
    if (!q.alive || q.fx.ghost || d >= best || segBoxes(from, sub(c, from), walls)) continue;
    best = d; to = c;
  }
  if (!to) return;
  p.fx.moon = POWER.moonEvery;
  m.bullets.push({
    // Numbers that a guest never gives to its own shots.
    id: 2 ** 31 + m.clock * m.players.length + p.id, owner: p.id, by: p.id, child: true, look: 0, pos: copy(from), prev: copy(from),
    vel: scale(norm(sub(to, from)), (POWER.moonSpeed * m.rules.bulletSpeed) / 100), damage: (POWER.moonDamage * m.rules.damage) / 100, size: 0.12, bounces: 0, homing: 0, blast: 0, life: GUN.bulletLife,
    pierce: 0, skip: -1, back: 0,
  });
  m.effect('moon', p, from, to);
}
export const moonOf = (p: Player): { x: number; y: number; z: number } => v3(p.pos.x, p.pos.y + 2.4 * p.stats.size, p.pos.z);

/** How much of a step a bullet flies: less near an opponent with Rush Hour. */
export function flow(m: Match, b: Bullet): number {
  for (const p of m.players) {
    if (p.stats.rush && p.alive && m.canHit(b.owner, p) && dist(centre(p), b.pos) < POWER.rushReach) return POWER.rushSpeed;
  }
  return 1;
}

/** A missed bullet of Boomerang Tax turns around. */
export function turnBack(m: Match, b: Bullet): void {
  b.back = 2;
  b.homing = 0;
  b.damage *= POWER.backDamage;
  b.skip = -1;
  b.life = Math.max(b.life, 2);
  b.vel = scale(b.vel, Math.min(1, GUN.bulletSpeed / (len(b.vel) || 1)));
  if (!m.predict) m.effect('back', m.players[b.by], b.pos);
}

/** Steers a returning bullet to its maker. True when it has been caught. */
export function comeBack(m: Match, b: Bullet): boolean {
  const p = m.players[b.by], way = sub(centre(p), b.pos), speed = len(b.vel);
  if (!p.alive) return false;
  if (len(way) < POWER.backCatch) {
    if (p.stats.one) p.reloadT = 0; // its only bullet is back, so there is nothing left to reload
    if (p.reloadT <= 0) p.ammo = Math.min(p.stats.ammo, p.ammo + 1);
    return true;
  }
  b.vel = scale(norm(add(scale(b.vel, 1 / speed), norm(way), 0.35)), speed);
  return false;
}
