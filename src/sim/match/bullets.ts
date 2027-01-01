// One step of all bullets: their flight, what they hit, and explosions.
import { BLOCK, DT, FALL, GUN, POWER } from '../config.ts';
import { add, around, clamp, copy, dist, dot, len, lob, norm, scale, segBoxes, segSphere, sub, v3 } from '../math.ts';
import type { Box, V3 } from '../math.ts';
import { fallOf, flightOf, flow, onCatch, onHit, times } from '../cards/powers.ts';
import { comeBack, hang, keep, openHole, split, stay, stick, turnBack } from '../cards/powers-bullets.ts';
import type { Match } from './match.ts';
import { MODE, LOOK, solid, centre, FAR, hitRadius } from './state.ts';
import type { Bullet, Player } from './state.ts';

/** Glass loses health. Only the host decides, so a guest sees it break a moment later. */
export function chip(m: Match, pane: Box, damage: number, pos: V3): void {
  if (!pane.glass || m.predict) return;
  const i = m.arena.boxes.indexOf(pane), hp = (m.panes.find(([k]) => k === i)?.[1] ?? pane.glass) - damage;
  m.panes = [...m.panes.filter(([k]) => k !== i), [i, hp]];
  m.events.push({ type: 'glass', i, pos: copy(pos), broken: hp <= 0 });
}

export function stepBullets(m: Match, only: number | null): void {
  const keep: Bullet[] = [];
  for (const b of m.bullets) {
    const by = b.owner;
    const waits = only !== null && !m.canHit(by, m.players[only]);
    // A bullet with a new owner was just reflected.
    if (waits || (stepBullet(m, b) && (b.owner === by || catchUp(m, b)))) keep.push(b);
  }
  m.bullets = [...m.born, ...keep];
  m.born = [];
  // The first ones make room: the small ones of Family Pack, then the oldest. A Vacuum Cleaner stays, because it waits for its burst, and a piano, because there are few.
  if (m.bullets.length <= POWER.bulletsEach) return;
  const spare = m.players.map((p) => m.bullets.filter((b) => b.by === p.id).length - POWER.bulletsEach);
  m.bullets = m.bullets.filter((b) => b.mode === MODE.hoover || b.mode === MODE.hole || b.look === LOOK.piano || spare[b.by]-- <= 0);
}

/**
 * A delayed player shoots at others from a moment ago. So the bullet starts at that moment and flies
 * through the real past of everything else up to now: what was hit on the shooter's screen is hit.
 * The others then see the bullet already on its way, just as the delayed player sees theirs.
 */
export function catchUp(m: Match, b: Bullet): boolean {
  const by = b.owner, steps = m.predict ? m.lag[by] : Math.min(m.lag[by], m.past.length);
  if (!steps) return true;
  const others = m.players.filter((p) => p.id !== by), now = others.map(({ pos, blockT }) => ({ pos, blockT }));
  let flying = true;
  for (let i = steps; i > 0 && flying && b.owner === by; i--) {
    for (const p of others) Object.assign(p, m.past.at(-i)?.[p.id]);
    flying = stepBullet(m, b, m.clock - i);
  }
  others.forEach((p, i) => Object.assign(p, now[i]));
  return flying;
}

export function stepBullet(m: Match, b: Bullet, clock = m.clock): boolean {
  const maker = m.players[b.by].stats, flight = flightOf(maker.bulletSpeed), boxes = m.boxesAt(clock), part = flow(m, b);
  b.prev = copy(b.pos);
  if (b.mode === MODE.hang) return hang(m, b, boxes);
  b.life -= DT * part;
  if (b.mode === MODE.stuck || b.mode === MODE.hole) return stay(m, b, m.boxesAt(clock - 1), boxes);
  if (b.mode === MODE.wait) {
    if (b.life > flight) return true;
    b.mode = MODE.fly;
  }
  if (b.mode === MODE.hoover && m.players.some((p) => solid(p) && p.blockT <= 0 && m.canHit(b.owner, p) && dist(centre(p), b.pos) < POWER.vacuumOpens)) return openHole(m, b);
  if (b.life <= 0 || b.pos.y < FALL.y - 1 || len(b.pos) > FAR) return false;

  if (b.back === 1 && flight - b.life > POWER.backAfter) turnBack(m, b);
  if (b.back === 2) {
    if (comeBack(m, b)) return false;
  } else if (b.homing > 0) {
    const speed = len(b.vel), cur = scale(b.vel, 1 / speed);
    // Curves towards the enemy closest to its direction, and only when that one is roughly ahead.
    let best = 0.2, want: V3 | null = null;
    for (const p of m.players) {
      if (!solid(p) || p.team === m.players[b.owner].team) continue;
      const to = norm(sub(centre(p), b.pos)), ahead = dot(to, cur);
      if (ahead > best) { best = ahead; want = to; }
    }
    if (want) b.vel = scale(norm(add(cur, want, 2.6 * b.homing * DT * part)), speed);
  } else b.vel.y -= fallOf(m, b) * DT * part;

  let left = part;
  for (let guard = 0; guard < 4 && left > 1e-3; guard++) {
    const d = scale(b.vel, DT * left);
    const wall = segBoxes(b.pos, d, around(b.pos, d, boxes), Math.min(0.35, b.size * 0.6)); // thicker than 0.5 would miss walls, see around
    const wallT = wall ? wall.t : 1.0001;

    // The first one on the way counts. A shield is larger than its player, so it always comes first.
    let foe: Player | null = null, first = wallT, shield = false;
    for (const p of m.players) {
      if (!solid(p) || p.id === b.skip || !m.canHit(b.owner, p)) continue;
      const blocks = p.blockT > 0 || (p.stats.angle > 0 && p.fx.angle <= 0);
      const t = segSphere(b.pos, d, centre(p), hitRadius(p) + (blocks ? (p.blockT > 0 ? p.stats.reach : 0.2) + b.size : b.size * 0.6));
      if (t >= 0 && (t < first || (!foe && t <= wallT))) { foe = p; first = t; shield = blocks; }
    }
    if (foe) {
      b.pos = add(b.pos, d, first);
      if (shield) {
        const from = m.players[b.owner], speed = Math.min(BLOCK.fastest, len(b.vel) * BLOCK.reflectSpeed);
        b.owner = foe.id;
        b.life = b.child ? GUN.bulletLife : Math.max(flight, flightOf(speed)); // very fast ones come back slower
        b.back = 0;
        b.thrown++;
        b.vel = scale(norm(lob(sub(centre(from), b.pos), speed, fallOf(m, b))), speed);
        b.skip = -1;
        if (foe.blockT <= 0) { // Guardian Angle, which triggers none of the cards for blocking
          foe.fx.angle = POWER.angleEvery;
          m.effect('angle', foe, b.pos);
        } else if (!m.predict) onCatch(m, foe, b, from);
        m.events.push({ type: 'reflect', id: foe.id, pos: copy(b.pos), key: `r${b.id}:${b.thrown}` });
        if (foe.blockT > 0) keep(foe, b);
        return true;
      }
      if (b.mode === MODE.hoover) return openHole(m, b); // so fast that it was never near before
      const whole = b.owner === b.by ? flight : flightOf(Math.min(BLOCK.fastest, maker.bulletSpeed)); // a blocked one may come back slower
      const dir = norm(b.vel), grown = b.child ? 1 : times(POWER.bloomMore * Math.max(0, whole - b.life), maker.bloom);
      const damage = b.damage * grown;
      m.push(foe, dir, damage * GUN.knockback * (b.child ? 1 : maker.knock));
      m.hurt(foe, damage, dir, m.players[b.owner], b);
      onHit(m, foe, b, damage);
      if (b.blast > 0) m.explode(b, damage, foe);
      if (b.pierce <= 0) return false;
      b.pierce--;
      b.damage *= POWER.pierceDamage;
      b.skip = foe.id;
      left *= 1 - first;
      continue;
    }

    if (!wall) { b.pos = add(b.pos, d); return true; }
    b.pos = add(add(b.pos, d, wall.t), wall.n, 0.002);
    left *= 1 - wall.t;
    chip(m, wall.box, b.damage, b.pos);
    if (wall.box.bouncy && !wall.n.y) { // costs no bounce, and no card gets a bullet through
      b.vel = add(b.vel, wall.n, -2 * dot(b.vel, wall.n));
      m.events.push({ type: 'bounce', owner: b.owner, pos: copy(b.pos), n: wall.n, size: b.size, key: `b${b.id}:${b.bounces}:${Math.round(b.life / DT)}` });
      continue;
    }
    if (b.mode === MODE.hoover) return openHole(m, b, wall.n);
    if (b.pierce > 0 && (wall.box.kind === 'cover' || wall.box.glass)) {
      m.events.push({ type: 'impact', owner: b.owner, pos: copy(b.pos), n: wall.n, size: b.size, key: `p${b.id}:${b.pierce}` });
      b.pierce--;
      b.damage *= POWER.pierceDamage;
      b.pos = add(b.pos, wall.n, -0.01); // a block that holds the start of the way is not hit
      continue;
    }
    if (maker.pack && !b.child && b.back !== 2) split(m, b, wall.n);
    if (b.bounces <= 0 && maker.cling && !b.child && b.back !== 2) return stick(m, b, wall.n);
    if (b.bounces <= 0 && b.back === 1) turnBack(m, b);
    else if (b.bounces <= 0) {
      if (b.blast > 0) m.explode(b, b.damage, null);
      else m.events.push({ type: 'impact', owner: b.owner, pos: copy(b.pos), n: wall.n, size: b.size, key: `i${b.id}` });
      if (b.look === LOOK.piano) m.effect('piano', m.players[b.by], b.pos);
      return false;
    } else b.bounces--;
    b.vel = add(b.vel, wall.n, -2 * dot(b.vel, wall.n));
    m.events.push({ type: 'bounce', owner: b.owner, pos: copy(b.pos), n: wall.n, size: b.size, key: `b${b.id}:${b.bounces}:${b.back}` });
  }
  return true;
}

/** Blast damage fades with distance. It pushes everyone and hurts the shooter only a little. sure: whether only the host can know that it happened. */
export function explode(m: Match, b: Bullet, damage: number, direct: Player | null, sure = !!direct): void {
  for (const pane of m.boxes) {
    if (!pane.glass) continue;
    const near = v3(clamp(b.pos.x, pane.min.x, pane.max.x), clamp(b.pos.y, pane.min.y, pane.max.y), clamp(b.pos.z, pane.min.z, pane.max.z)), d = dist(near, b.pos);
    if (d < b.blast) chip(m, pane, damage * (1 - (d / b.blast) * 0.7) * 0.6, near);
  }
  m.events.push({ type: 'explode', owner: b.owner, pos: copy(b.pos), radius: b.blast, direct: sure, key: `e${b.id}:${b.pierce}` });
  for (const p of m.players) {
    const own = p.id === b.owner;
    if (!solid(p) || p.blockT > 0 || (!own && !m.canHit(b.owner, p))) continue;
    const c = centre(p);
    const d = Math.max(0, dist(c, b.pos) - hitRadius(p));
    if (d > b.blast) continue;
    const f = 1 - (d / b.blast) * 0.7;
    const dir = norm(add(sub(c, b.pos), v3(0, 0.6, 0)));
    m.push(p, dir, (5 + damage * 0.15) * f);
    if (p === direct) continue;
    m.hurt(p, damage * f * (own ? 0.15 : POWER.splash), dir, m.players[b.owner], b);
  }
}
