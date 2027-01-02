// What the special cards do with bullets, and what they leave in the world. Everything else that cards do is in powers.ts.
import type { Stats } from './cards.ts';
import { DT, FALL, GUN, POWER } from '../config.ts';
import { add, clamp, copy, cos, dist, dot, len, lob, norm, scale, segBoxes, sin, sub, v3 } from '../math.ts';
import type { Box, V3 } from '../math.ts';
import { centre, LOOK, MAX_BULLETS, MODE, solid } from '../match/state.ts';
import type { Bullet, Match, Player } from '../match/match.ts';
import { shotDamage, flightOf, bonus, ripe } from './powers.ts';

/** A bullet made by a card. It triggers no other card, except for the small ones of Family Pack. */
const plain = (p: Player, id: number, pos: V3, vel: V3, damage: number, size: number, more: Partial<Bullet> = {}): Bullet => ({
  id, owner: p.id, by: p.id, child: true, look: LOOK.normal, pos: copy(pos), prev: copy(pos), vel, damage, size, bounces: 0, homing: 0, blast: 0, life: GUN.bulletLife,
  pierce: 0, skip: -1, back: 0, mode: MODE.fly, thrown: 0, turn: null, ...more,
});
/** The number of a bullet that comes from another one. The same on host and guest, and practically never one that is in use. */
function kin(id: number, k: number): number {
  const x = Math.imul(id + Math.imul(k + 1, 0x9e3779b1), 0x85ebca6b); // every bit of id counts, or copies of copies get numbers that were there a few shots before
  return (x ^ (x >>> 16)) >>> 0;
}
/** The number of what a bullet leaves at this wall: another one at each, because each costs a bounce, or a shield has thrown the bullet back since. */
const leftAt = (b: Bullet): number => kin(b.id, 700 + b.bounces + 1000 * b.thrown);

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

/** A missed bullet of Boomerang Tax turns around. */
export function turnBack(m: Match, b: Bullet): void {
  const was = ripe(m, b);
  b.back = 2;
  b.homing = 0;
  b.turn = null;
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
    if (p.reloadT <= 0) {
      if (p.ammo <= 0) p.fx.again = 1;
      p.ammo = Math.max(p.ammo, Math.min(p.stats.ammo, p.ammo + 1)); // with Loyalty Card there can be more
    }
    return true;
  }
  b.vel = scale(norm(add(scale(b.vel, 1 / speed), norm(way), 0.35)), speed);
  return false;
}

/** Keep the Change: a copy of the blocked bullet stays with the player. */
export function keep(p: Player, b: Bullet): void {
  const { fx } = p;
  if (!p.stats.change || fx.kept >= POWER.bulletsEach) return; // more could never be in the air
  fx.keep = (fx.keep * fx.kept + b.damage) / (fx.kept + 1);
  fx.kept++;
}
/** They fly out side by side with the next shot, and just like it. More than three only get closer together: about as wide as Scatterbrain, so that all can hit one player. */
export function throwKept(m: Match, p: Player, from: V3, dir: V3, right: V3): void {
  const { fx, stats: s } = p, n = Math.min(POWER.bulletsEach, fx.kept), id = p.shots * m.players.length + p.id;
  for (let i = 0; i < n; i++) {
    const d = norm(add(dir, right, (i - (n - 1) / 2) * Math.min(0.05, 0.1 / (n - 1))));
    m.bullets.push(plain(p, kin(id, 1e6 + i), from, scale(d, s.bulletSpeed), fx.keep * bonus(p), Math.max(0.2, s.bulletSize), { look: LOOK.kept, homing: s.homing }));
  }
  fx.kept = fx.keep = 0;
  m.effect('change', p, from);
}

/** Echo Chamber: the same bullet once more. It waits where it was fired, and has all cards. */
export const echoOf = (b: Bullet, s: Stats): Bullet =>
  ({ ...b, id: kin(b.id, 0), pos: copy(b.pos), prev: copy(b.pos), vel: copy(b.vel), damage: b.damage * s.echo, life: flightOf(s.bulletSpeed) + POWER.echoAfter, mode: MODE.wait });

/** What a bullet of Through and Through leaves at a thing while it goes on. With Rubber Rounds this one bounces off and has all cards. Without, it must not fly home too, or Boomerang Tax doubles. */
export const twin = (b: Bullet): Bullet => ({ ...b, id: kin(b.id, 600 + b.pierce), first: b.first ?? b.id, pos: copy(b.pos), prev: copy(b.pos), pierce: 0, turn: null, back: b.bounces > 0 || b.back === 2 ? b.back : 0 });

/** Family Pack: small ones fly away from the wall in all directions. They explode and steer as their bullet does. */
export function split(m: Match, b: Bullet, n: V3): void {
  const p = m.players[b.by], s = p.stats, speed = clamp(len(b.vel) * 0.7, 18, 60);
  const way = norm(add(norm(add(b.vel, n, -2 * dot(b.vel, n))), n, 0.4)), u = Math.abs(n.y) > 0.5 ? v3(1) : v3(0, 1), w = v3(n.y * u.z - n.z * u.y, n.z * u.x - n.x * u.z, n.x * u.y - n.y * u.x);
  for (let i = 0; i < s.pack && m.born.length < MAX_BULLETS; i++) {
    const a = (i / s.pack) * Math.PI * 2 + (b.id % 7), d = norm(add(add(way, u, cos(a) * POWER.packSpread), w, sin(a) * POWER.packSpread));
    m.born.push(plain(p, kin(leftAt(b), 1 + i), b.pos, scale(d, speed), ripe(m, b) * POWER.packDamage, Math.max(0.1, b.size * 0.7), { owner: b.owner, look: LOOK.kid, bounces: b.bounces, life: 1.5, blast: b.blast, homing: b.homing }));
  }
}

/** Clingy: stays on the wall. goes: only a copy does, because the bullet itself bounces on or flies home. */
export function stick(m: Match, b: Bullet, n: V3, goes: boolean): void {
  const s: Bullet = goes ? { ...b, id: leftAt(b), first: b.first ?? b.id, pos: copy(b.pos), prev: copy(b.pos), bounces: 0, back: 0 } : b;
  Object.assign(s, { mode: MODE.stuck, vel: v3(), life: POWER.clingTime, damage: ripe(m, b) * POWER.clingDamage, blast: Math.max(b.blast, POWER.clingBlast), homing: 0 });
  if (goes) m.born.push(s);
  m.events.push({ type: 'impact', owner: s.owner, pos: copy(s.pos), n, size: s.size, key: `c${s.id}` });
}

/** Vacuum Cleaner: the bullet opens here and stands for its whole shot, see shotDamage. n: of the wall it has hit. Always true, because it goes on. */
export function openHole(m: Match, b: Bullet, n = v3()): boolean {
  Object.assign(b, { mode: MODE.hole, turn: null, vel: v3(), pos: add(b.pos, n, 0.8), life: POWER.vacuumTime, damage: ripe(m, b) * m.players[b.by].stats.pellets * POWER.vacuumDamage, blast: Math.max(b.blast, POWER.vacuumBlast) });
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
    const c = centre(q);
    if (!solid(q) || q.fx.piano & (1 << p.id) || q.hp >= q.stats.maxHp * POWER.pianoBelow || c.y < FALL.y + 2) continue;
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

/** Clearance Sale: with a reload, some bullets for each one that was used fly out in a ring. */
export function clearance(m: Match, p: Player): void {
  const { stats: s } = p, n = clamp(POWER.saleEach * (s.ammo - p.ammo), POWER.saleLeast, POWER.bulletsEach), id = p.shots * m.players.length + p.id;
  for (let i = 0; i < n; i++) {
    const a = p.yaw + (i / n) * Math.PI * 2;
    m.bullets.push(plain(p, kin(id, 2e6 + i), centre(p), scale(norm(v3(sin(a), i % 2 ? 0.02 : 0.14, cos(a))), Math.min(40, s.bulletSpeed)), shotDamage(p), s.bulletSize, { look: LOOK.sale, bounces: s.bounces, life: 1.5 }));
  }
  m.effect('sale', p, centre(p));
}
