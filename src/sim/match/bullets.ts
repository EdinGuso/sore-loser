// One step of all bullets: their flight, what they hit, and explosions.
import { BLOCK, DT, FALL, GUN, POWER } from '../config.ts';
import { add, around, clamp, copy, dist, dot, len, lob, norm, scale, segBoxes, segSphere, sub, v3 } from '../math.ts';
import type { Box, Hit, V3 } from '../math.ts';
import { counts, fallOf, flightOf, flow, onCatch, onHit, ripe } from '../cards/powers.ts';
import { comeBack, hang, keep, openHole, split, stay, stick, turnBack, twin } from '../cards/powers-bullets.ts';
import type { Match } from './match.ts';
import { MODE, LOOK, solid, centre, FAR, hitRadius } from './state.ts';
import type { Bullet, Player } from './state.ts';

/** How far from its middle a bullet hits walls. Thicker than 0.5 would miss some, see around. And it must not be in a wall already when it leaves the eye of somebody small, or it flies through. maker: size of that player. */
export const thick = (size: number, maker: number): number => Math.min(0.35, size * 0.6, 0.45 * maker);

/** Glass loses health. Only the host decides, so a guest sees it break a moment later. */
export function chip(m: Match, pane: Box, damage: number, pos: V3): void {
  if (!pane.glass || m.predict) return;
  const i = m.arena.boxes.indexOf(pane), hp = (m.panes.find(([k]) => k === i)?.[1] ?? pane.glass) - damage;
  m.panes = [...m.panes.filter(([k]) => k !== i), [i, hp]];
  m.events.push({ type: 'glass', i, pos: copy(pos), broken: hp <= 0 });
}

/** For glide: a ball around each player whom bullets of this one can reach, in which a shield, a body or Rush Hour could matter: x, y, z and radius of all in one list. */
export function ballsOf(m: Match, owner: number): number[] {
  const all: number[] = [];
  for (const p of m.players) {
    if (!p.alive || !m.canHit(owner, p)) continue;
    const c = centre(p), r = hitRadius(p) + Math.max(p.stats.reach, 0.2);
    all.push(c.x, c.y, c.z, p.stats.rush > 0 ? Math.max(r, POWER.rushReach) : r);
  }
  return all;
}
/**
 * One step of a bullet that only flies and surely meets nothing, as nearly all do in nearly all steps. Exactly what stepBullet does with it, but
 * several times as fast, because it makes no new objects and has no rare cases. When in doubt it changes nothing and gives false.
 */
export function glide(m: Match, b: Bullet, boxes: Box[], balls: number[]): boolean {
  const { pos, vel, prev } = b, life = b.life - DT;
  if (b.mode !== MODE.fly || b.back || b.homing > 0 || !(life > 0) || !(pos.y >= FALL.y - 1) || !(len(pos) <= FAR)) return false;
  const vy = vel.y - fallOf(m, b) * DT, d = v3(vel.x * DT, vy * DT, vel.z * DT), x = pos.x + d.x, y = pos.y + d.y, z = pos.z + d.z;
  const room = Math.min(0.35, b.size * 0.6) + 1e-6; // at least as thick as in stepBullet
  const x0 = Math.min(pos.x, x) - room, x1 = Math.max(pos.x, x) + room, y0 = Math.min(pos.y, y) - room, y1 = Math.max(pos.y, y) + room, z0 = Math.min(pos.z, z) - room, z1 = Math.max(pos.z, z) + room;
  for (const { min, max } of around(pos, d, boxes)) if (!(max.x < x0 || min.x > x1 || max.z < z0 || min.z > z1 || max.y < y0 || min.y > y1)) return false;
  const way = Math.abs(d.x) + Math.abs(d.y) + Math.abs(d.z) + b.size + 0.001;
  for (let i = 0; i < balls.length; i += 4) {
    const dx = pos.x - balls[i], dy = pos.y - balls[i + 1], dz = pos.z - balls[i + 2], r = balls[i + 3] + way;
    if (!(dx * dx + dy * dy + dz * dz > r * r)) return false;
  }
  prev.x = pos.x; prev.y = pos.y; prev.z = pos.z;
  pos.x = x; pos.y = y; pos.z = z;
  vel.y = vy;
  b.life = life;
  return true;
}

export function stepBullets(m: Match, only: number | null): void {
  const keep: Bullet[] = [], waits = m.players.map((p) => only !== null && !m.canHit(p.id, m.players[only])), balls = m.players.map((p) => ballsOf(m, p.id));
  let { panes, boxes } = m;
  for (const b of m.bullets) {
    const by = b.owner;
    if (panes !== m.panes) ({ panes, boxes } = m); // the one before has broken glass
    // A bullet with a new owner was just reflected.
    if (waits[by] || glide(m, b, boxes, balls[by]) || (stepBullet(m, b, m.clock, boxes) && (b.owner === by || catchUp(m, b)))) keep.push(b);
  }
  for (const b of m.born) keep.push(b);
  m.bullets = keep;
  m.born = [];
  // The first ones make room: the oldest small ones of Family Pack, then the oldest others. A Vacuum Cleaner stays, because it waits for its burst, and a piano, because there are few.
  if (keep.length <= POWER.bulletsEach) return;
  const spare = m.players.map(() => -POWER.bulletsEach), kids: Bullet[] = [], others: Bullet[] = [];
  for (const b of keep) {
    spare[b.by]++;
    (b.look === LOOK.kid ? kids : others).push(b);
  }
  m.bullets = [...kids, ...others];
  if (spare.some((n) => n > 0)) m.bullets = m.bullets.filter((b) => b.mode === MODE.hoover || b.mode === MODE.hole || b.look === LOOK.piano || spare[b.by]-- <= 0);
}

/**
 * A delayed player shoots at others from a moment ago. So the bullet starts at that moment and flies
 * through the real past of everything else up to now: what was hit on the shooter's screen is hit.
 * The others then see the bullet already on its way, just as the delayed player sees theirs.
 */
export function catchUp(m: Match, b: Bullet): boolean {
  const by = b.owner, steps = m.predict ? m.lag[by] : Math.min(m.lag[by], m.past.length);
  if (!steps) return true;
  const others = m.past.length ? m.players.filter((p) => p.id !== by) : [], now = others.map(({ pos, blockT }) => ({ pos, blockT })), first = m.born.length;
  let all = [b]; // and what it leaves at walls on the way: otherwise that would jump back on the shooter's screen
  for (let i = steps; i > 0 && all.length; i--) {
    for (const p of others) Object.assign(p, m.past.at(-i)?.[p.id]);
    const boxes = m.boxesAt(m.clock - i), balls = ballsOf(m, by);
    all = [...all.filter((x) => x.owner !== by || glide(m, x, boxes, balls) || stepBullet(m, x, m.clock - i)), ...m.born.splice(first)];
  }
  others.forEach((p, i) => Object.assign(p, now[i]));
  m.born.push(...all.filter((x) => x !== b));
  return all.includes(b);
}

/** boxes: those of this clock. They cost a little, and are the same for all bullets of a step. */
export function stepBullet(m: Match, b: Bullet, clock = m.clock, boxes = m.boxesAt(clock)): boolean {
  const maker = m.players[b.by].stats, flight = flightOf(maker.bulletSpeed), part = flow(m, b);
  b.prev = copy(b.pos);
  if (b.mode === MODE.hang) return hang(m, b, boxes);
  b.life -= DT * part;
  if (b.mode === MODE.stuck || b.mode === MODE.hole) return stay(m, b, m.boxesAt(clock - 1), boxes);
  if (b.mode === MODE.wait) {
    if (b.life > flight - (DT * part) / 2) return true; // exactly flight still waits, whatever rounding makes of it: otherwise its way is one step ahead of its life, see turn
    b.mode = MODE.fly;
  }
  if (b.mode === MODE.hoover && m.players.some((p) => solid(p) && p.blockT <= 0 && m.canHit(b.owner, p) && dist(centre(p), b.pos) < POWER.vacuumOpens)) return openHole(m, b);
  if (b.life <= 0 || b.pos.y < FALL.y - 1 || len(b.pos) > FAR) return false;

  if (b.back === 1 && flight - b.life > Math.max(1, flight / GUN.bulletLife) * POWER.backAfter) turnBack(m, b); // slow ones get as far as a normal one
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
    const pad = thick(b.size, maker.size), near = around(b.pos, d, boxes);
    // A guest gets places rounded by up to 4 mm, so a bullet right before a wall can begin in its edge. From there it would fly through.
    const wall = segBoxes(b.pos, d, near, pad) ?? (m.predict ? segBoxes(b.pos, d, near, pad - 0.005) : null);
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
        b.turn = null;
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
      const dir = norm(b.vel), damage = ripe(m, b);
      m.push(foe, dir, damage * GUN.knockback * (counts(b) ? maker.knock : 1));
      m.hurt(foe, damage, dir, m.players[b.owner], b);
      onHit(m, foe, b, damage);
      if (b.blast > 0) m.explode(b, damage, foe);
      if (b.pierce <= 0) return false;
      b.pierce--;
      b.damage *= POWER.pierceDamage;
      b.skip = foe.id;
      left *= 1 - first;
      turn(b, flight, left, b.size * 0.6, boxes, pad);
      continue;
    }

    if (!wall) { b.pos = add(b.pos, d); return true; }
    b.pos = add(add(b.pos, d, wall.t), wall.n, 0.002);
    left *= 1 - wall.t;
    chip(m, wall.box, b.damage, b.pos);
    if (wall.box.bouncy && !wall.n.y) { // costs no bounce, and no card gets a bullet through
      b.vel = add(b.vel, wall.n, -2 * dot(b.vel, wall.n));
      b.turn = null;
      m.events.push({ type: 'bounce', owner: b.owner, pos: copy(b.pos), n: wall.n, size: b.size, key: `b${b.id}:${b.bounces}:${Math.round(b.life / DT)}` });
      continue;
    }
    if (b.mode === MODE.hoover) return openHole(m, b, wall.n);
    if (b.pierce > 0 && opens(boxes, wall)) {
      const t = twin(b); // leaves everything here, and bounces off with Rubber Rounds, while this one goes through
      if (atWall(m, t, wall, boxes)) m.born.push(t);
      b.pierce--;
      b.damage *= POWER.pierceDamage;
      b.pos = add(b.pos, wall.n, -0.01); // a block that holds the start of the way is not hit
      turn(b, flight, left, (pad * len(b.vel)) / Math.abs(dot(b.vel, wall.n)), boxes, pad);
      continue;
    }
    if (!atWall(m, b, wall, boxes)) return false;
    if (b.mode === MODE.stuck) return true;
  }
  return true;
}

/**
 * Through and Through: behind what was under the crosshair a bullet flies on along the line of the crosshair. Until then it flies from the
 * gun to that point, which near a wall is far aside of the view. When it meets something else before, it keeps its way.
 * left: part of the step behind this place. deep: from here to the real side of the thing, because things are larger for thick bullets.
 */
function turn(b: Bullet, flight: number, left: number, deep: number, boxes: Box[], pad: number): void {
  if (!b.turn) return;
  const speed = len(b.vel), dir = scale(b.vel, 1 / speed), ahead = (b.life + DT * left - b.turn.at) * speed, on = clamp(Math.min(deep, ahead), 0, 1);
  if (ahead - on > Math.max(0.3, 0.15 * (flight - b.turn.at) * speed)) { if (!b.pierce) b.turn = null; return; }
  const next = segBoxes(b.pos, scale(dir, on), boxes, pad); // not into the next block, such as the ground below a wall, or that one holds the start of the way and is not hit
  b.pos = add(b.pos, dir, next ? Math.max(0, next.t * on - 0.002) : on);
  b.vel = scale(norm(add(dir, b.turn)), speed);
  b.turn = null;
}

/** Whether this place is inside a block, where nobody sees what a bullet leaves. */
const buried = (boxes: Box[], { x, y, z }: V3): boolean => boxes.some(({ min, max, glass }) => !glass && x > min.x && x < max.x && y > min.y && y < max.y && z > min.z && z < max.z);

/**
 * Whether Through and Through gets a bullet through this side of a block: always through cover and glass, and through floors as long as
 * they are no ground. From the side that is what is not too thick, from above also what is narrow, and from above and below thin upper
 * floors, with room for somebody right below and something to stand on there. Never through the walls around a closed room.
 */
export function opens(boxes: Box[], { n, box }: Pick<Hit, 'n' | 'box'>): boolean {
  const { min, max } = box, size = sub(max, min);
  if (max.y > POWER.pierceWalls) return false;
  if (box.kind === 'cover' || box.glass) return true;
  if (!n.y) return (n.x ? size.x : size.z) <= POWER.pierceSide;
  if (n.y > 0 && size.x <= POWER.pierceSide && size.z <= POWER.pierceSide) return true;
  if (size.y > POWER.pierceFloor) return false;
  // Asked for the whole floor and not for the place that was hit, so that one floor is the same everywhere.
  const low = min.y - POWER.pierceRoom, below = boxes.filter((b) => b !== box && b.min.y < min.y && b.min.x < max.x && b.max.x > min.x && b.min.z < max.z && b.max.z > min.z);
  if (!below.some((b) => b.max.y <= low)) return false;
  const nx = Math.ceil(size.x), nz = Math.ceil(size.z); // one place in each metre
  for (let i = 0; i < nx * nz; i++) {
    const x = min.x + (size.x * ((i % nx) + 0.5)) / nx, z = min.z + (size.z * (Math.floor(i / nx) + 0.5)) / nz;
    const here = below.filter((b) => x > b.min.x && x < b.max.x && z > b.min.z && z < b.max.z);
    if (here.length && here.every((b) => b.max.y <= low)) return true;
  }
  return false;
}

/** A wall that the bullet does not pass. First it leaves everything it has there, then it goes on. A small one of Family Pack does so only once: as slime it stays, and after a blast it goes on without one. Inside another block it leaves nothing. False when it is gone. */
function atWall(m: Match, b: Bullet, { n, box }: Hit, boxes: Box[]): boolean {
  const maker = m.players[b.by].stats, kid = b.look === LOOK.kid, hidden = maker.pierce > 0 && buried(boxes, b.pos), leaves = !hidden && !b.child && b.back !== 2, slime = (leaves || (kid && !hidden)) && maker.cling > 0 && b.pos.y <= (box.seen ?? Infinity), goes = (b.bounces > 0 || b.back === 1) && !(kid && slime);
  b.turn = null; // only for what it goes through
  if (leaves && maker.pack) split(m, b, n);
  if (b.blast > 0 && !hidden) m.explode(b, ripe(m, b), null);
  else if (!goes && !slime && !hidden) m.events.push({ type: 'impact', owner: b.owner, pos: copy(b.pos), n, size: b.size, key: `i${b.id}` });
  if (slime) stick(m, b, n, goes);
  if (!goes) {
    if (b.look === LOOK.piano) m.effect('piano', m.players[b.by], b.pos);
    return slime;
  }
  if (kid) b.blast = 0;
  if (b.bounces > 0) b.bounces--;
  else turnBack(m, b);
  b.vel = add(b.vel, n, -2 * dot(b.vel, n));
  m.events.push({ type: 'bounce', owner: b.owner, pos: copy(b.pos), n, size: b.size, key: `b${b.id}:${b.bounces}:${b.back}` });
  return true;
}

/** Blast damage fades with distance. It pushes everyone, hurts the shooter only a little, and is a hit for the cards of whoever sent it. sure: whether only the host can know that it happened. */
export function explode(m: Match, b: Bullet, damage: number, direct: Player | null, sure = !!direct): void {
  for (const pane of m.boxes) {
    if (!pane.glass) continue;
    const near = v3(clamp(b.pos.x, pane.min.x, pane.max.x), clamp(b.pos.y, pane.min.y, pane.max.y), clamp(b.pos.z, pane.min.z, pane.max.z)), d = dist(near, b.pos);
    if (d < b.blast) chip(m, pane, damage * (1 - (d / b.blast) * 0.7) * 0.6, near);
  }
  m.events.push({ type: 'explode', owner: b.owner, pos: copy(b.pos), radius: b.blast, direct: sure, key: `e${b.id}:${b.pierce}:${b.bounces}:${b.back}:${b.mode}` });
  for (const p of m.players) {
    const own = p.id === b.owner;
    if (!solid(p) || p.blockT > 0 || (!own && !m.canHit(b.owner, p))) continue;
    const c = centre(p);
    const d = Math.max(0, dist(c, b.pos) - hitRadius(p));
    if (d > b.blast) continue;
    const f = 1 - (d / b.blast) * 0.7;
    const dir = norm(add(sub(c, b.pos), v3(0, 0.6, 0)));
    m.push(p, dir, (5 + damage * 0.15 * (!own && counts(b) ? m.players[b.by].stats.knock : 1)) * f * (b.look === LOOK.kid ? POWER.packPush : 1));
    if (p === direct) continue;
    const part = damage * f * (own ? 0.15 : POWER.splash);
    m.hurt(p, part, dir, m.players[b.owner], b);
    if (!own) onHit(m, p, b, part);
  }
}
