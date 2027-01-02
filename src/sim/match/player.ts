// One step of one player: walking, jumping, reloading, blocking and shooting.
import { DT, GUN, MOVE, POWER } from '../config.ts';
import { add, asin, atan2, clamp, copy, cos, hypot, len, norm, rand, scale, sin, sub, v3 } from '../math.ts';
import type { Box, V3 } from '../math.ts';
import { onIce, standsOn } from '../mechanics.ts';
import { bonus, flightOf, fried, nap, pace, pays, ram, runTimers, shove, times, wind } from '../cards/powers.ts';
import { clearance, echoOf, moonShot, pianoDrop, throwKept } from '../cards/powers-bullets.ts';
import type { Match } from './match.ts';
import { eye, centre, LOOK, MODE } from './state.ts';
import type { Player, Cmd, Bullet, Turn } from './state.ts';
import { moveBody, fallCheck } from './body.ts';
import { catchUp } from './bullets.ts';

export function stepPlayer(m: Match, p: Player, c: Cmd, live: boolean, boxes: Box[]): void {
  const s = p.stats;
  if (!runTimers(m, p)) return;
  const way = sub(c.aim, eye(p)), dir = len(way) < 0.001 ? v3(-sin(p.yaw), 0, -cos(p.yaw)) : norm(way); // a shot always needs a direction
  [p.yaw, p.pitch] = c.view ?? [atan2(-dir.x, -dir.z), asin(clamp(dir.y, -1, 1))]; // only how the figure is turned: shots go along dir

  // Horizontal movement
  let mx = live ? c.moveX : 0, mz = live ? c.moveZ : 0;
  const ml = hypot(mx, mz);
  if (ml > 1) { mx /= ml; mz /= ml; }
  const speed = hypot(p.vel.x, p.vel.z), top = pace(m, p), ice = p.grounded && (m.fun === 'ice' || onIce(boxes, p));
  let accel = p.grounded ? MOVE.groundAccel : ml > 0.05 ? MOVE.airAccel : 12;
  if (speed > top * 1.15) accel = p.grounded ? 45 : 22; // let knockback carry
  if (ice) accel = MOVE.iceAccel;
  const belt = live ? standsOn(m.arena.belts, p) : undefined, pull = wind(m, p);
  if (pull && !p.grounded) accel = MOVE.airAccel;
  const tx = mx * top + (belt?.vx ?? 0) + (pull?.x ?? 0) - p.vel.x, tz = mz * top + (belt?.vz ?? 0) + (pull?.z ?? 0) - p.vel.z;
  const tl = hypot(tx, tz);
  if (tl > 1e-6) {
    const k = Math.min(1, (accel * DT) / tl);
    p.vel.x += tx * k;
    p.vel.z += tz * k;
  }

  // Jumping
  p.coyote = p.grounded ? MOVE.coyote : p.coyote - DT;
  p.jumpBuf = live && c.jump ? MOVE.jumpBuffer : p.jumpBuf - DT;
  const first = p.coyote > 0, up = (first ? MOVE.jump : MOVE.doubleJump) * Math.sqrt(s.jump); // the height grows with the square of the speed
  // Whoever is thrown up faster than that keeps the speed, and the jump for later.
  if (p.jumpBuf > 0 && p.vel.y < up && (first || (p.jumpsLeft > 0 && p.pos.y < MOVE.ceiling))) {
    p.vel.y = up;
    p.jumpsLeft = first ? s.airJumps : p.jumpsLeft - 1;
    p.coyote = p.jumpBuf = 0;
    m.events.push({ type: first ? 'jump' : 'doubleJump', id: p.id, pos: copy(p.pos) });
  }
  // The limit upwards is the same height with any gravity. Without it, blasts on a moon throw players out of sight.
  p.vel.y = clamp(p.vel.y - MOVE.gravity * m.gravityAt(p.pos) * DT, -MOVE.maxFall, MOVE.maxFall * Math.sqrt(m.gravity));
  if (s.hang && p.fireCd > 0 && !p.grounded) p.vel.y = Math.max(p.vel.y, -POWER.hangFall / s.hang);
  moveBody(m, p, boxes);

  // Block
  p.blockT = Math.max(0, p.blockT - DT);
  if (!fried(p)) p.blockCd = Math.max(0, p.blockCd - DT);
  if (live && c.block && p.blockCd <= 0) {
    p.blockT = s.blockTime;
    p.fx.fed = p.fx.swapped = p.fx.burn = 0;
    p.blockCd = s.blockCooldown;
    if (s.shove) shove(m, p);
    m.events.push({ type: 'block', id: p.id, pos: centre(p) });
  }

  fallCheck(m, p, boxes);

  // Gun. Neither the time between two shots nor a reload is a whole number of steps. What is left of a step, a time below 0,
  // counts for the next shot if that comes at once. So whoever holds the button shoots exactly as often as the values say.
  if (p.fireCd > 0) p.fireCd -= DT;
  if (p.reloadT > 0 && (p.reloadT -= DT) <= 0) {
    if (p.fireCd <= 0) p.fireCd = p.reloadT;
    p.reloadT = p.fx.again = 0;
    p.ammo = s.ammo;
    m.events.push({ type: 'reloaded', id: p.id, pos: copy(p.pos) });
  }
  const loaded = p.reloadT <= 0;
  if (loaded && live && (p.ammo <= 0 || (c.reload && p.ammo < s.ammo))) {
    // An empty gun has been reloading since its last shot, if that was in the last step.
    const since = s.fireInterval - p.fireCd;
    p.reloadT = Math.max(1e-6, s.reload - (p.ammo <= 0 && since < 2 * DT ? since : 0));
    if (s.sale && m.phase === 'fight') {
      const had = m.bullets.length;
      clearance(m, p);
      launch(m, had);
    }
    m.events.push({ type: 'reload', id: p.id, pos: copy(p.pos) });
  } else if ((loaded || pays(p)) && m.phase === 'fight' && c.fire && p.fireCd <= 0 && p.alive) {
    shoot(m, p, dir, c.view && s.pierce ? turnOf(c.view, dir, flightOf(s.bulletSpeed) - len(way) / s.bulletSpeed) : null);
  }
  p.fireCd = Math.max(0, p.fireCd); // nobody saves up shots by waiting
  moonShot(m, p);
  pianoDrop(m, p);
  if (s.ram) ram(m, p);
  nap(m, p);

  const pad = live && standsOn(m.arena.pads, p);
  if (pad) {
    p.vel.y = pad.up * Math.sqrt(m.gravity); // always the same height
    p.grounded = false;
    p.jumpsLeft = s.airJumps;
    p.coyote = 0;
    m.events.push({ type: 'pad', id: p.id, pos: v3(pad.x, pad.y, pad.z) });
  }
}

const turnOf = ([yaw, pitch]: [number, number], dir: V3, at: number): Turn => ({ ...sub(v3(-sin(yaw) * cos(pitch), sin(pitch), -cos(yaw) * cos(pitch)), dir), at });

/** Whatever somebody with delay fires starts late and has to catch up. had: how many bullets there were before. */
function launch(m: Match, had: number): void {
  for (const b of m.bullets.splice(had)) {
    if (catchUp(m, b)) m.bullets.push(b);
    m.bullets.push(...m.born.splice(0)); // what it has left on the way flies in this step too
  }
}

export function shoot(m: Match, p: Player, dir: V3, turn: Turn | null): void {
  const s = p.stats, from = eye(p), had = m.bullets.length;
  let power = s.damage * bonus(p), size = s.bulletSize, look = LOOK.normal;
  if (s.vacuum) p.fx.vacs = (p.fx.vacs + 1) % POWER.vacuumEvery;
  const hoover = s.vacuum > 0 && !p.fx.vacs;
  if (s.coin) {
    power *= POWER.coin[p.fx.coin ? 1 : 0];
    look = p.fx.coin ? LOOK.lucky : LOOK.unlucky;
    p.fx.coin = Number(rand(p) < 0.5); // thrown now, so that the next result can be seen
  }
  if (s.last && ((p.ammo === 1 && !p.fx.again) || s.ammo === 1)) {
    if (s.ammo > 1) { // or both are in the values already, see statsFor
      power *= times(POWER.lastMore * s.ammo, s.last);
      size *= POWER.lastSize;
    }
    look = LOOK.last;
  }
  if (p.ammo > 0) p.ammo--;
  else { // Blank Cheque
    p.hp = Math.max(POWER.chequeStop, p.hp - POWER.chequeCost);
    look = LOOK.paid;
    if (s.last && s.ammo === 1) { // only a loaded bullet is a Last Word, and with one bullet that is in the values
      power /= times(POWER.lastMore, s.last);
      size /= POWER.lastSize;
    }
  }
  p.fireCd += s.fireInterval;
  const right = norm(v3(-dir.z, 0, dir.x));
  if (p.fx.kept) throwKept(m, p, from, dir, right); // before the others: whatever comes first makes room first
  const up = v3(right.y * dir.z - right.z * dir.y, right.z * dir.x - right.x * dir.z, right.x * dir.y - right.y * dir.x);
  for (let i = 0; i < s.pellets; i++) {
    const a = rand(p) * Math.PI * 2, r = Math.sqrt(rand(p)) * s.spread;
    const d = norm(add(add(dir, right, cos(a) * r), up, sin(a) * r));
    const b: Bullet = {
      id: ++p.shots * m.players.length + p.id, owner: p.id, pos: copy(from), prev: copy(from), vel: scale(d, s.bulletSpeed),
      damage: power, size, bounces: s.bounces, homing: s.homing, blast: s.blast, life: flightOf(s.bulletSpeed),
      by: p.id, child: false, look, pierce: s.pierce, skip: -1, back: s.back, mode: MODE.fly, thrown: 0, turn,
    };
    m.bullets.push(...(s.echo ? [b, echoOf(b, s)] : [b]));
    if (hoover && !i) Object.assign(b, { mode: MODE.hoover, back: 0, size: Math.max(b.size, 0.35) });
  }
  launch(m, had);
  if (s.recoil && p.pos.y < MOVE.ceiling) { // the same push per second for every gun
    const up = p.vel.y;
    p.vel = add(p.vel, dir, -s.recoil * (p.grounded ? 0.5 : 1) * Math.min(1, s.fireInterval / GUN.fireInterval));
    if (p.vel.y > up) p.vel.y = Math.max(up, Math.min(POWER.recoilUp * Math.sqrt(m.gravity), p.vel.y));
  }
  m.events.push({ type: 'shoot', id: p.id, pos: from, dir, look, key: `s${p.shots}` });
}
