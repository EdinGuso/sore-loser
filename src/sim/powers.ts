import { LARGEST } from './cards.ts';
import type { Stats } from './cards.ts';
import { BLOCK, BODY, DT, FALL, GUN, MOVE, POWER } from './config.ts';
import { add, clamp, copy, cos, dist, dot, hypot, len, lob, norm, scale, segBoxes, sin, sub, v3 } from './math.ts';
import type { Box, V3 } from './math.ts';
import { centre, LOOK, MAX_BULLETS, MAX_CARDS, MODE, solid } from './match.ts';
import type { Bullet, Match, Player } from './match.ts';

/*
 * What the special cards do, called from fixed places in match.ts. No card has code of its own there: everything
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
  'top', // Heavy Landing: height from which the player is falling
  'vacs', // Vacuum Cleaner: shots since the last one that opened
] as const;
export type Fx = Record<(typeof FX)[number], number>;
const NO_FX = Object.fromEntries(FX.map((k) => [k, 0])) as Fx;
export const noFx = (): Fx => ({ ...NO_FX });
const TIMERS = ['slowT', 'mark', 'pepT', 'fly', 'angle', 'moon', 'early', 'burnT', 'ram'] as const;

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

/** Two players change places, and the bullets caught in this step fly on from the new one, side by side as before. */
export function swapPlaces(m: Match, a: Player, b: Player, bullets: Bullet[]): void {
  if (!a.alive || !b.alive) return;
  const was = copy(a.pos);
  m.effect('swap', a, centre(a), centre(b));
  // Do Not Disturb has thrown them: they fly on, away from the new place of its owner.
  const flies = a.stats.shove ? v3(-b.vel.x, b.vel.y, -b.vel.z) : v3();
  m.moveTo(a, b.pos);
  m.moveTo(b, was);
  b.vel = flies;
  const from = centre(a), start = add(from, norm(sub(centre(b), from)), 1.2), first = copy(bullets[0].pos);
  for (const x of bullets) {
    const speed = len(x.vel);
    if (!speed) continue; // on its way back to a delayed player it already sticks to a wall
    x.pos = add(start, sub(x.pos, first));
    x.prev = copy(x.pos);
    x.vel = scale(norm(lob(sub(centre(b), x.pos), speed, fallOf(m, x))), speed);
  }
}

/** A bullet, or its blast, has hit a player. Only its maker's cards count: a blocked one does nothing extra to them. */
export function onHit(m: Match, p: Player, b: Bullet, damage: number): void {
  const from = m.players[b.by], s = from.stats, { fx } = p;
  if (b.look === LOOK.piano) m.effect('piano', from, b.pos);
  if (b.child || b.by !== b.owner || m.predict) return;
  if (s.spicy && solid(p)) {
    fx.burn += damage * s.spicy;
    // Longer by whole parts, so that the next one still comes in time. From the start again, quick hits kept putting it off.
    const part = POWER.burnTime / POWER.burnTicks;
    fx.burnT += fx.burnT > 0 ? Math.floor((POWER.burnTime - fx.burnT) / part) * part : POWER.burnTime;
    fx.burnBy = from.id + 1;
  }
  if (s.loyal && from.reloadT <= 0 && from.ammo < s.ammo) {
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
    from.ammo = from.stats.ammo;
    from.reloadT = 0;
    m.heal(from, POWER.lapHeal * from.stats.lap);
    m.effect('lap', from, centre(from));
  }
  if (!p.stats.sore || p.fx.ghosted) return false;
  p.fx.ghosted = 1;
  p.fx.ghost = POWER.ghostTime;
  p.fx.ghostBy = from ? from.id + 1 : 0;
  p.fx.burn = 0; // or it could end the way back at once
  p.ammo = p.stats.ammo;
  p.reloadT = 0;
  m.effect('sore', p, centre(p));
  return true;
}

/** speed: how fast the player came down. The height of the fall counts when that is more, so whatever slows a fall takes nothing away. */
export function onLand(m: Match, p: Player, speed: number): void {
  const { stomp } = p.stats, [least, most] = POWER.stompDamage;
  speed = Math.max(speed, Math.sqrt(2 * MOVE.gravity * m.gravityAt(p.pos) * Math.max(0, p.fx.top - p.pos.y)));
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

/** A bullet made by a card. It triggers no other card. */
const plain = (p: Player, id: number, pos: V3, vel: V3, damage: number, size: number, more: Partial<Bullet> = {}): Bullet => ({
  id, owner: p.id, by: p.id, child: true, look: LOOK.normal, pos: copy(pos), prev: copy(pos), vel, damage, size, bounces: 0, homing: 0, blast: 0, life: GUN.bulletLife,
  pierce: 0, skip: -1, back: 0, mode: MODE.fly, thrown: 0, ...more,
});
/** The number of a bullet that comes from another one. The same on host and guest, and practically never one that is in use. */
export const kin = (id: number, k: number): number => Math.imul(id * 1024 + k + 1, 0x9e3779b1) >>> 0;

/** How far up from here something can float: this high, or below a roof, and glass is one too. gap: how far from the roof, but at most half of the way. */
function room(boxes: Box[], at: V3, high: number, gap: number, pad = 0): number {
  const up = high * (segBoxes(at, v3(0, high, 0), boxes, pad)?.t ?? 1);
  return up < high ? Math.max(up - gap, up / 2) : up;
}

const MOON = 0.12; // size of its bullets
/** How far above the feet the moon of Unpaid Intern floats, in sizes of the player: this high, or below the roof. */
export function moonUp(m: Match, p: Player, high = 2.4): number {
  const c = centre(p), up = p.pos.y + high * p.stats.size - c.y, free = room(m.boxes, c, up, 0.25 * p.stats.size, MOON * 0.6);
  return free < up ? (c.y + free - p.pos.y) / p.stats.size : high;
}

/** The little moon of Unpaid Intern shoots by itself, on the host only. Its bullets trigger no other card. */
export function moonShot(m: Match, p: Player): void {
  if (!p.stats.moon || p.fx.moon > 0 || m.predict || m.phase !== 'fight' || !p.alive) return;
  const from = v3(p.pos.x, p.pos.y + moonUp(m, p) * p.stats.size, p.pos.z);
  const walls = m.boxes.filter((b) => !b.glass); // it shoots at whoever it sees, and glass breaks
  let best = POWER.moonReach, to = null;
  for (const q of m.enemies(p)) {
    const c = centre(q), d = dist(c, from);
    if (!solid(q) || d >= best || segBoxes(from, sub(c, from), walls)) continue;
    best = d; to = c;
  }
  if (!to) return;
  p.fx.moon = POWER.moonEvery;
  const speed = (POWER.moonSpeed * m.rules.bulletSpeed) / 100;
  // Numbers that a guest never gives to its own shots.
  m.bullets.push(plain(p, 2 ** 31 + m.clock * m.players.length + p.id, from, scale(norm(lob(sub(to, from), speed, GUN.bulletGravity)), speed), POWER.moonDamage * shotDamage(p), MOON));
  m.effect('moon', p, from, to);
}

/** How fast a bullet falls. Neither the option for gravity nor light air changes it, and what is steered does not fall. */
export function fallOf(m: Match, b: Bullet): number {
  if (b.homing > 0 || b.back === 2) return 0;
  return b.look === LOOK.piano ? POWER.pianoFall : GUN.bulletGravity * (b.child && b.look !== LOOK.kept ? 1 : m.players[b.by].stats.gravity);
}

/** Whether this player's Rush Hour slows this bullet down. Not what lies in wait, or slime, an open Vacuum Cleaner and an echo would only stay longer. */
export const slows = (m: Match, p: Player, b: Bullet): boolean => p.stats.rush > 0 && (b.mode === MODE.fly || b.mode === MODE.hoover) && p.alive && m.canHit(b.owner, p) && dist(centre(p), b.pos) < POWER.rushReach;
/** How much of a step a bullet flies. */
export const flow = (m: Match, b: Bullet): number => (m.players.some((p) => slows(m, p, b)) ? POWER.rushSpeed : 1);

/** A missed bullet of Boomerang Tax turns around. */
export function turnBack(m: Match, b: Bullet): void {
  const was = ripe(m, b);
  b.back = 2;
  b.homing = 0;
  b.skip = -1;
  b.life = Math.max(b.life, 2);
  b.damage *= POWER.backDamage * (was / (ripe(m, b) || 1)); // what Late Bloomer has given stays, although the life is longer now
  b.vel = scale(b.vel, Math.min(1, GUN.bulletSpeed / (len(b.vel) || 1)));
  m.effect('back', m.players[b.by], b.pos);
}

/** Steers a returning bullet to its maker. True when it has been caught. */
export function comeBack(m: Match, b: Bullet): boolean {
  const p = m.players[b.by], way = sub(centre(p), b.pos), speed = len(b.vel);
  if (!p.alive) return false;
  if (len(way) < POWER.backCatch) {
    if (p.stats.one && b.look !== LOOK.paid) p.reloadT = 0; // its only bullet is back, so there is nothing left to reload
    if (p.reloadT <= 0) p.ammo = Math.max(p.ammo, Math.min(p.stats.ammo, p.ammo + 1));
    return true;
  }
  b.vel = scale(norm(add(scale(b.vel, 1 / speed), norm(way), 0.35)), speed);
  return false;
}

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

/** Keep the Change: a copy of the blocked bullet stays with the player. */
export function keep(p: Player, b: Bullet): void {
  const { fx } = p;
  if (!p.stats.change || fx.kept >= POWER.bulletsEach) return; // more could never be in the air
  fx.keep = (fx.keep * fx.kept + b.damage) / (fx.kept + 1);
  fx.kept++;
}
/** They fly out side by side with the next shot, and just like it. */
export function throwKept(m: Match, p: Player, from: V3, dir: V3, right: V3): void {
  const { fx, stats: s } = p, n = Math.min(POWER.bulletsEach, fx.kept), id = p.shots * m.players.length + p.id;
  for (let i = 0; i < n; i++) {
    const d = norm(add(dir, right, (i - (n - 1) / 2) * 0.05));
    m.bullets.push(plain(p, kin(id, 200 + i), from, scale(d, s.bulletSpeed), fx.keep * bonus(p), Math.max(0.2, s.bulletSize), { look: LOOK.kept, homing: s.homing }));
  }
  fx.kept = fx.keep = 0;
  m.effect('change', p, from);
}

/** Seconds that a fired bullet with this speed lives: every one flies as far as a normal one. */
export const flightOf = (speed: number): number => Math.min(GUN.longestLife, (GUN.bulletLife * GUN.bulletSpeed) / speed);

/** Damage of a bullet right now: with Late Bloomer it grows on the way. */
export function ripe(m: Match, b: Bullet): number {
  const { bulletSpeed, bloom } = m.players[b.by].stats, speed = b.owner === b.by ? bulletSpeed : Math.min(BLOCK.fastest, bulletSpeed); // a blocked one may come back slower
  const pace = b.back === 2 ? 1 : Math.max(1, speed / GUN.bulletSpeed); // a fast bullet has less time, so its metres count
  return b.damage * (b.child ? 1 : times(POWER.bloomMore * pace * Math.max(0, flightOf(speed) - b.life), bloom));
}

/** Echo Chamber: the same bullet once more. It waits where it was fired, and has all cards. */
export const echoOf = (b: Bullet, s: Stats): Bullet =>
  ({ ...b, id: kin(b.id, 0), pos: copy(b.pos), prev: copy(b.pos), vel: copy(b.vel), damage: b.damage * s.echo, life: flightOf(s.bulletSpeed) + POWER.echoAfter, mode: MODE.wait });

/** Family Pack: small ones fly away from the wall in all directions. */
export function split(m: Match, b: Bullet, n: V3): void {
  const p = m.players[b.by], s = p.stats, speed = clamp(len(b.vel) * 0.7, 18, 60);
  const way = norm(add(norm(add(b.vel, n, -2 * dot(b.vel, n))), n, 0.4)), u = Math.abs(n.y) > 0.5 ? v3(1) : v3(0, 1), w = v3(n.y * u.z - n.z * u.y, n.z * u.x - n.x * u.z, n.x * u.y - n.y * u.x);
  for (let i = 0; i < s.pack && m.born.length < MAX_BULLETS; i++) {
    const a = (i / s.pack) * Math.PI * 2 + (b.id % 7), d = norm(add(add(way, u, cos(a) * POWER.packSpread), w, sin(a) * POWER.packSpread));
    m.born.push(plain(p, kin(b.id, 1 + i), b.pos, scale(d, speed), ripe(m, b) * POWER.packDamage, Math.max(0.1, b.size * 0.7), { owner: b.owner, look: LOOK.kid, bounces: b.bounces, life: 1.5 }));
  }
}

/** Clingy: stays on the wall. goes: only a copy does, because the bullet itself bounces on or flies home. */
export function stick(m: Match, b: Bullet, n: V3, goes: boolean): void {
  if (goes && m.born.length >= MAX_BULLETS) return;
  const s = goes ? { ...b, id: kin(b.id, 600), pos: copy(b.pos), prev: copy(b.pos), bounces: 0, back: 0 } : b;
  Object.assign(s, { mode: MODE.stuck, vel: v3(), life: POWER.clingTime, damage: ripe(m, b) * POWER.clingDamage, blast: Math.max(b.blast, POWER.clingBlast), homing: 0 });
  if (goes) m.born.push(s);
  m.events.push({ type: 'impact', owner: b.owner, pos: copy(b.pos), n, size: b.size, key: `c${b.id}` });
}

/** Vacuum Cleaner: the bullet opens here and stands for its whole shot, see shotDamage. n: of the wall it has hit. Always true, because it goes on. */
export function openHole(m: Match, b: Bullet, n = v3()): boolean {
  Object.assign(b, { mode: MODE.hole, vel: v3(), pos: add(b.pos, n, 0.8), life: POWER.vacuumTime, damage: ripe(m, b) * m.players[b.by].stats.pellets * POWER.vacuumDamage, blast: Math.max(b.blast, POWER.vacuumBlast) });
  m.effect('vacuum', m.players[b.by], b.pos);
  return true;
}

/** One step of a bullet that does not fly. before and after: the boxes one step apart. False when it is gone. */
export function stay(m: Match, b: Bullet, before: Box[], after: Box[]): boolean {
  let gone = b.life <= 0, sure = false;
  if (b.mode === MODE.stuck) {
    const pad = 0.4, i = before.findIndex(({ min, max }) => b.pos.x > min.x - pad && b.pos.x < max.x + pad && b.pos.y > min.y - pad && b.pos.y < max.y + pad && b.pos.z > min.z - pad && b.pos.z < max.z + pad);
    if (i < 0) gone = true; // the glass it was on has broken
    else if (after[i].src !== undefined) b.pos = add(b.pos, sub(after[i].min, before[i].min));
    // Whether somebody is near enough is only certain on the host.
    sure = !gone && !m.predict && m.players.some((p) => solid(p) && m.canHit(b.owner, p) && dist(centre(p), b.pos) < POWER.clingNear);
  }
  if (gone || sure) m.explode(b, b.damage, null, sure);
  return !gone && !sure;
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

const pianoSpeed = (m: Match): number => (POWER.pianoSpeed * m.rules.bulletSpeed) / 100;
/**
 * Where a piano for this player belongs, and the place below that it falls on: as high as there is room, right under a roof, and glass is one too.
 * run: how they move while it falls. It comes down where they will be then, but always 0.4 m less far: it is so wide that it would land on top of a wall.
 */
function above(m: Match, boxes: Box[], q: Player, run = v3()): [V3, V3] {
  const c = centre(q);
  /** The free way from here, at most this far. */
  const free = (from: V3, way: V3): number => segBoxes(from, way, boxes)?.t ?? 1;
  const high = (at: V3): number => room(boxes, at, POWER.pianoHeight, 1);
  const lead = scale(v3(run.x, 0, run.z), (high(c) / pianoSpeed(m)) * 0.8), at = add(c, lead, Math.max(0, free(c, lead) - 0.4 / (len(lead) || 1)));
  return [add(at, v3(0, high(at), 0)), at];
}

/** Special Delivery: one piano for each opponent below half health, on the host only. It hangs above them first. */
export function pianoDrop(m: Match, p: Player): void {
  if (!p.stats.piano || m.predict || m.phase !== 'fight' || !p.alive) return;
  for (const q of m.enemies(p)) {
    const c = centre(q), half = q.stats.maxHp * POWER.pianoBelow;
    // Exactly half counts when one more shot would be enough. Otherwise it never came for somebody who loses half with each hit.
    if (!solid(q) || q.fx.piano & (1 << p.id) || q.hp > half || (q.hp === half && shotDamage(p) < q.hp) || c.y < FALL.y + 2) continue;
    q.fx.piano |= 1 << p.id;
    const [from] = above(m, m.boxes, q);
    m.bullets.push(plain(p, kin(2 ** 31 + m.clock * m.players.length + p.id, q.id), from, v3(), POWER.pianoDamage * shotDamage(p), POWER.pianoSize, { look: LOOK.piano, mode: MODE.hang, skip: q.id, life: POWER.pianoHang }));
    m.effect('piano', p, c, from); // up to where it hangs. When it falls, the way goes down
  }
}

/** One step of a piano that hangs: it follows whoever is below, and falls when its time is over. False when there is nobody left. */
export function hang(m: Match, b: Bullet, boxes: Box[]): boolean {
  const q = m.players[b.skip];
  if (m.phase !== 'fight' || !q || !solid(q)) return false;
  b.life -= DT;
  const falls = b.life < DT / 2, [from, at] = above(m, boxes, q, falls ? q.vel : undefined);
  b.pos = from;
  if (!falls) return true;
  Object.assign(b, { mode: MODE.fly, skip: -1, life: GUN.bulletLife, vel: v3(0, -pianoSpeed(m), 0) });
  m.effect('piano', m.players[b.by], from, at);
  return true;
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

/** Clearance Sale: with a reload, some bullets for each one that was used fly out in a ring. */
export function clearance(m: Match, p: Player): void {
  const { stats: s } = p, n = clamp(POWER.saleEach * (s.ammo - p.ammo), POWER.saleLeast, POWER.bulletsEach), id = p.shots * m.players.length + p.id;
  for (let i = 0; i < n; i++) {
    const a = p.yaw + (i / n) * Math.PI * 2;
    m.bullets.push(plain(p, kin(id, 400 + i), centre(p), scale(norm(v3(sin(a), i % 2 ? 0.02 : 0.14, cos(a))), Math.min(40, s.bulletSpeed)), shotDamage(p), s.bulletSize, { look: LOOK.sale, bounces: s.bounces, life: 1.5 }));
  }
  m.effect('sale', p, centre(p));
}
