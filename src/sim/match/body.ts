// Where a body can be: blocks in its way and the way out of them, the energy field, bouncy walls, and a jump to another place.
import { LIMITS } from '../cards/cards.ts';
import { BODY, BOUNCY, DT, FALL, HEALTH, MOVE, POWER } from '../config.ts';
import { clamp, copy, hypot, segBoxes, v3 } from '../math.ts';
import type { Box, V3 } from '../math.ts';
import { SMASH } from '../mechanics.ts';
import { onLand, topSpeed } from '../cards/powers.ts';
import { DEADLY } from '../rules.ts';
import type { Match } from './match.ts';
import { centre, solid } from './state.ts';
import type { Player } from './state.ts';
import { chip } from './bullets.ts';

export function isIn(m: Match, p: Player, b: Box): boolean {
  const h = BODY.half * p.stats.size, tall = BODY.height * p.stats.size;
  return p.pos.x + h > b.min.x && p.pos.x - h < b.max.x && p.pos.z + h > b.min.z && p.pos.z - h < b.max.z &&
    p.pos.y + tall > b.min.y && p.pos.y < b.max.y;
}

/**
 * Whoever is inside a box, because something came to them or carried them there, takes the shortest way to a free place: straight out of
 * that box, and out of the next one if there is one, at most three times. A step up below 0.3 m counts as nothing, so what comes up
 * from below lifts them. If there is no such way, see roomNear.
 */
export function getOut(m: Match, p: Player, boxes: Box[]): void {
  const h = BODY.half * p.stats.size + 1e-4, tall = BODY.height * p.stats.size + 1e-4, from = p.pos;
  let best = Infinity, to: V3 | null = null;
  const search = (at: V3, far: number, left: number): void => {
    if (far >= best) return;
    p.pos = at;
    const b = boxes.find((o) => isIn(m, p, o)), { x, y, z } = at;
    if (!b) { best = far; to = at; }
    if (!b || !left) return;
    const { min, max } = b, up = max.y - y;
    if (max.y <= MOVE.ceiling) search(v3(x, max.y, z), far + (up < 0.3 ? 0 : up), left - 1); // never onto the wall of a closed room
    for (const way of [min.x - h, max.x + h]) search(v3(way, y, z), far + Math.abs(way - x), left - 1);
    for (const way of [min.z - h, max.z + h]) search(v3(x, y, way), far + Math.abs(way - z), left - 1);
    search(v3(x, min.y - tall, z), far + y + tall - min.y, left - 1);
  };
  search(from, 0, 3);
  if (to) p.pos = to; else m.moveTo(p, from);
}

/** Moves the player's box one axis at a time and stops it at arena boxes. */
export function moveBody(m: Match, p: Player, boxes: Box[]): void {
  const h = BODY.half * p.stats.size, tall = BODY.height * p.stats.size, top = topSpeed(p.stats.size);
  for (const k of ['x', 'y', 'z'] as const) p.vel[k] = clamp(p.vel[k], -top, top);
  const wasGrounded = p.grounded, fallSpeed = -p.vel.y;
  p.grounded = false;
  // On a guest, glass stays until the host says that it broke. Whoever is already in it goes on.
  const reach = top * DT + 0.01; // nobody gets further in one step, so most boxes do not matter
  const nearby = (): Box[] => boxes.filter(({ min, max }) => p.pos.x + h + reach > min.x && p.pos.x - h - reach < max.x &&
    p.pos.z + h + reach > min.z && p.pos.z - h - reach < max.z && p.pos.y + tall + reach > min.y && p.pos.y - reach < max.y);
  let near = nearby();
  const smash = SMASH * Math.sqrt(m.gravity), within = near.filter((b) => isIn(m, p, b)), broken = within.filter((b) => b.glass);
  // Below, the direction of the speed decides the side of a box. That is right only for boxes they were not in before.
  if (within.length > broken.length) {
    getOut(m, p, boxes.filter((b) => !broken.includes(b)));
    near = nearby();
  }
  for (const k of ['x', 'z', 'y'] as const) {
    const speed = p.vel[k]; // also decides the side for a second box, after the first one has stopped the player
    let bouncy = false;
    const was = p.pos[k];
    p.pos[k] += speed * DT;
    for (const b of near) {
      if (!isIn(m, p, b)) continue;
      if (broken.includes(b)) continue;
      if (b.glass && k === 'y' && p.vel.y > smash) { chip(m, b, b.glass, p.pos); continue; }
      if (k === 'y') {
        if (speed <= 0) { p.pos.y = b.max.y; p.grounded = true; } else p.pos.y = Math.max(was, b.min.y - tall - 1e-4); // never back into what is behind
      } else {
        p.pos[k] = speed > 0 ? Math.max(was, b.min[k] - h - 1e-4) : Math.min(was, b.max[k] + h + 1e-4);
        bouncy ||= !!b.bouncy;
      }
      p.vel[k] = 0;
    }
    if (bouncy && k !== 'y') throwBack(m, p, k, speed, wasGrounded);
  }
  if (p.grounded) {
    p.fx.fried = 0;
    p.jumpsLeft = 1 + p.stats.airJumps;
    if (!wasGrounded && fallSpeed > 4) m.events.push({ type: 'land', id: p.id, pos: copy(p.pos) });
    if (!wasGrounded) onLand(m, p, fallSpeed);
  } else if (wasGrounded && p.jumpsLeft > p.stats.airJumps && p.vel.y <= 0) {
    p.jumpsLeft = p.stats.airJumps; // walked off an edge: the ground jump is only left during coyote time
  }
  const r = hypot(p.pos.x, p.pos.z);
  if (r > FALL.maxRadius) {
    p.pos.x *= FALL.maxRadius / r;
    p.pos.z *= FALL.maxRadius / r;
  }
}

/** A bouncy wall has stopped a player who came with this speed along one axis. */
export function throwBack(m: Match, p: Player, k: 'x' | 'z', speed: number, fromGround: boolean): void {
  const n = v3(), pos = centre(p);
  n[k] = speed > 0 ? -1 : 1;
  pos[k] -= n[k] * BODY.half * p.stats.size;
  p.vel[k] = n[k] * clamp(Math.abs(speed) * BOUNCY.more, BOUNCY.least, BOUNCY.most);
  p.vel.y = Math.max(p.vel.y, BOUNCY.up * Math.sqrt(m.gravity)); // always the same height
  if (fromGround) p.jumpsLeft = Math.min(p.jumpsLeft, p.stats.airJumps);
  m.events.push({ type: 'bump', id: p.id, pos, n });
}

/** The energy field under the arena hurts and throws the player back up. A block prevents the damage, once until they land. */
export function fallCheck(m: Match, p: Player, boxes: Box[]): void {
  const y = m.fieldY;
  if (p.pos.y > y || p.vel.y > 0) return;
  const saved = p.blockT > 0 && m.overtime < FALL.noBlock;
  p.pos.y = y;
  // In a closed room the rising field reaches the roof at last. Nobody gets into it, or its side would throw them out.
  const lid = boxes.find((b) => b.min.y > 0 && b.max.y > MOVE.ceiling && isIn(m, p, b));
  if (lid) p.pos.y = lid.min.y - BODY.height * p.stats.size - 1e-4;
  p.vel.y = FALL.bounce * Math.sqrt(m.gravity); // always the same height
  p.jumpsLeft = p.stats.airJumps;
  if (p.stats.flyer) p.fx.fly = POWER.flyTime;
  // If a platform is right above, push the player out from under it.
  const half = BODY.half * p.stats.size, over = (b: Box, room: number, x = p.pos.x, z = p.pos.z): boolean => {
    const h = half + room;
    return !b.glass && b.max.y > y && x > b.min.x - h && x < b.max.x + h && z > b.min.z - h && z < b.max.z + h;
  };
  // Nobody is ever below one that stands in the field. Pushed away from it, they would hit what is beside them from below.
  const roof = boxes.find((b) => b.kind === 'floor' && (m.overtime >= 0 || b.min.y > y) && over(b, 0.6));
  if (roof && m.overtime >= 0 && roof.min.y < y + BODY.height * p.stats.size + 1 && (roof.max.y < y + 5 || boxes.some((b) => over(b, 0)))) {
    // The rising field leaves no room below the platform: throw the player through it. Who is beside it and has nothing above them gets only onto low ones this way, or they would land on the top of a tower.
    p.pos.y = roof.max.y;
    for (let b; (b = boxes.find((x) => isIn(m, p, x))); ) p.pos.y = b.max.y;
  } else if (roof) {
    const exits = [
      { d: p.pos.x - roof.min.x, x: -1, z: 0 }, { d: roof.max.x - p.pos.x, x: 1, z: 0 },
      { d: p.pos.z - roof.min.z, x: 0, z: -1 }, { d: roof.max.z - p.pos.z, x: 0, z: 1 },
    ].sort((a, b) => a.d - b.d);
    // The nearest edge can lead below the platform beside it, and they would hit that and fall again. Then over another near edge, if it leads into the open.
    const open = ({ d, x, z }: typeof exits[0]): boolean => !boxes.some((b) => b !== roof && b.kind === 'floor' && over(b, 0, p.pos.x + x * (d + half), p.pos.z + z * (d + half)));
    const out = exits.find((e) => e.d < 1 && open(e)) ?? exits[0], push = 7 + Math.max(0, out.d) * 4;
    if (out.x) p.vel.x = out.x * push; else p.vel.z = out.z * push;
  }
  m.events.push({ type: 'fallBounce', id: p.id, pos: copy(p.pos), saved });
  const { fallDamage } = m.rules, { maxHp, field } = p.stats, cost = fallDamage >= DEADLY ? maxHp : fallDamage;
  // The rising field has to end every fight, so no card helps then, and much health only a little.
  const damage = m.overtime < 0 ? cost * field : Math.max(cost, (maxHp * FALL.damage) / HEALTH);
  if (!damage || !solid(p)) return; // nothing to save
  if (saved) p.fx.fried = 1; else m.hurt(p, damage, v3(0, 1, 0), null);
}

/**
 * The nearest place where this player has room: aside, out of one box after the other. The fall from there is part of the way, so nobody
 * is put over an edge when there is ground near. Up only onto what stands beside them and a jump would reach, never onto what is overhead.
 */
export function roomNear(m: Match, p: Player, from: V3): V3 {
  const { boxes } = m, half = BODY.half * p.stats.size, h = half + 1e-4, tall = BODY.height * p.stats.size + 1e-4;
  const walls = boxes.filter((b) => b.max.y > MOVE.ceiling), seen = new Set<string>(), open: { at: V3; far: number; free?: true }[] = [];
  const go = (x: number, y: number, z: number, far: number): void => { open.push({ at: v3(x, y, z), far }); };
  /** The height of the ground below somebody so wide, or of the energy field. */
  const ground = ({ x, y, z }: V3, r: number): number => boxes.reduce((top, { min, max }) =>
    (max.y < y + 0.01 && x + r > min.x && x - r < max.x && z + r > min.z && z - r < max.z ? Math.max(top, max.y) : top), Math.min(y, m.fieldY));
  // Whoever stood here may have been larger, with only a foot on the ground. So ground counts as far as the largest foot reaches.
  // Whoever was in the air has the same fall for nothing. Only over the abyss it is worth a short way to get onto something.
  const reach = BODY.half * LIMITS.size![1]!, below = ground(from, reach), before = from.y - below - (below > m.fieldY ? 0 : 2 * reach);
  go(from.x, from.y, from.z, 0);
  while (open.length) {
    const next = open.reduce((a, b) => (b.far < a.far ? b : a)), { at, far, free } = next, { x, y, z } = at, key = `${x},${y},${z}`;
    if (free) return at;
    open.splice(open.indexOf(next), 1);
    if (seen.has(key)) continue;
    seen.add(key);
    p.pos = at;
    const b = boxes.find((o) => isIn(m, p, o));
    if (!b) {
      if (segBoxes(v3(from.x, from.y + 0.1, from.z), v3(x - from.x, 0, z - from.z), walls)) continue; // outside the room
      const deeper = Math.max(0, y - ground(at, half) - before);
      open.push({ at, far: far + deeper, free: true });
      if (deeper) for (const { min, max } of boxes) if (Math.abs(max.y - y) < 0.01) {
        const nx = clamp(x, min.x - half / 2, max.x + half / 2), nz = clamp(z, min.z - half / 2, max.z + half / 2), way = Math.max(Math.abs(nx - x), Math.abs(nz - z));
        if (way < reach) go(nx, y, nz, far + Math.abs(nx - x) + Math.abs(nz - z));
      }
      continue;
    }
    const { min, max } = b;
    for (const way of [min.x - h, max.x + h]) go(way, y, z, far + Math.abs(way - x));
    for (const way of [min.z - h, max.z + h]) go(x, y, way, far + Math.abs(way - z));
    if (min.y > from.y) go(x, min.y - tall, z, far + y + tall - min.y);
    else if (max.y - from.y < (MOVE.jump * MOVE.jump) / (2 * MOVE.gravity)) go(x, max.y, z, far + max.y - y);
  }
  return from;
}

/** Puts a player somewhere else at once, or where they do not fit there, as near as they do. */
export function moveTo(m: Match, p: Player, pos: V3): void {
  p.pos = copy(roomNear(m, p, pos));
  p.prev = copy(p.pos);
  p.vel = v3();
  // Shots of delayed players must not count at the old place.
  m.past = m.past.map((all) => all.map((q, id) => (id === p.id ? { ...q, pos: p.prev } : q)));
}
