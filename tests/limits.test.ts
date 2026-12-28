// Cards have hardly any limits. What the computer still needs has to hold with any pile of them.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ARENAS } from '../src/sim/arenas.ts';
import { statsFor } from '../src/sim/cards.ts';
import type { CardId } from '../src/sim/cards.ts';
import { MOVE, POWER } from '../src/sim/config.ts';
import { v3 } from '../src/sim/math.ts';
import type { Box } from '../src/sim/math.ts';
import { Match, MAX_CARDS } from '../src/sim/match.ts';
import { topSpeed } from '../src/sim/powers.ts';
import { cleanRules } from '../src/sim/rules.ts';
import { idleCmd } from '../src/sim/sync.ts';
import { online, sent } from './online.ts';

const many = (...cards: [CardId, number][]): CardId[] => cards.flatMap(([id, n]) => Array<CardId>(n).fill(id));

test('nobody gets through the thinnest wall, however fast and small they are', () => {
  for (const a of ARENAS) for (const { min, max } of a.boxes) assert.ok(Math.min(max.x - min.x, max.y - min.y, max.z - min.z) >= MOVE.thinnest - 1e-9, a.name);
  for (const cards of [[], many(['small', 3]), many(['small', 12]), many(['tank.e', 3])]) {
    const m = new Match(cleanRules({}), 1), start = m.save(), t = MOVE.thinnest;
    start.players[0].cards = cards;
    m.load({ ...start, phase: 'fight' });
    const [p] = m.players, { size } = p.stats;
    for (const [axis, dir] of [['x', 1], ['x', -1], ['z', 1], ['y', 1], ['y', -1]] as const) {
      const wall: Box = { min: v3(-50, -5, -50), max: v3(50, 50, 50), kind: 'cover' };
      wall.min[axis] = 0; wall.max[axis] = t;
      Object.defineProperty(m, 'boxesAt', { value: () => [wall], configurable: true });
      for (let k = 0; k < 40; k++) {
        const pos = v3(5, 5, 5), vel = v3(), way = topSpeed(size) / 60, room = dir > 0 ? (axis === 'y' ? 1.5 : 0.5) * size : 0;
        pos[axis] = dir > 0 ? -room - 0.001 - (way * k) / 40 : t + (axis === 'y' ? 0 : 0.5 * size) + 0.001 + (way * k) / 40;
        vel[axis] = dir * 1e6;
        Object.assign(p, { pos, vel, grounded: false, hp: 50 });
        m.step(m.players.map(idleCmd));
        assert.ok(dir > 0 ? p.pos[axis] < 0 : p.pos[axis] > 0, `size ${size}, ${axis} ${dir}: from ${pos[axis]} to ${p.pos[axis]}`);
      }
    }
  }
});

test('the values of any pile of cards reach the guest as they are', () => {
  const o = online(0), state = structuredClone(o.host.save()), [p] = state.players;
  p.cards = many(['bounce.r', 300], ['orbs', 100], ['jump.e', 99]);
  o.host.load(state);
  const { stats: s } = o.host.players[0];
  Object.assign(o.host.players[0], { jumpsLeft: 1 + s.airJumps, hp: s.maxHp, ammo: s.ammo });
  o.host.bullets.push({ id: 1, owner: 0, by: 0, pos: v3(3999), prev: v3(), vel: v3(0, 4000, -4000), damage: s.damage, size: s.bulletSize, bounces: s.bounces, homing: 0, blast: 1, life: s.life, child: false, look: 0, pierce: 1000, skip: -1, back: 0, mode: 0 });
  const got = sent({ t: 'st', g: 1, n: 1, ack: 0, s: o.host.save(), e: [] }).s, [b] = got.bullets;
  assert.equal(got.players[0].jumpsLeft, 1 + s.airJumps);
  assert.deepEqual([b.bounces, b.pierce, b.pos.x, b.vel.y, b.vel.z], [1500, 1000, 3999, 4000, -4000]);
  assert.ok(Math.abs(b.life - s.life) < 1e-3 && s.life > 200);
});

test('a message with absurd numbers does not keep a guest busy', () => {
  const o = online(0), state = structuredClone(o.host.save()), cards = many(['pack', 200], ['buck.e', 100], ['rapid.e', 50], ['echo', 50], ['orbs', 50], ['change', 50]);
  state.phase = 'fight';
  for (const p of state.players) {
    p.cards = cards.slice(0, MAX_CARDS);
    Object.assign(p, { ammo: 1e9, hp: 1 });
    Object.assign(p.fx, { pep: 1e15, pepT: 9, slow: 1e15, slowT: 9, kept: 1e15, keep: 1 });
  }
  const floor = ARENAS[state.arenaIndex].boxes[0].max.y;
  state.bullets = Array.from({ length: 5000 }, (_, i) => ({ id: i, owner: 0, by: 0, pos: v3(i % 3, floor + 0.3, 0), vel: v3(0, -60, 0), damage: 1, size: 0.1, bounces: 0, homing: 0, blast: 0, life: 3, child: false, look: 0, pierce: 0, skip: -1, back: 0, mode: 0 }));
  o.guest.load(state);
  const t = performance.now();
  for (let i = 0; i < 5; i++) o.guest.step([idleCmd(), { ...idleCmd(), fire: true }]);
  assert.ok(performance.now() - t < 2000, `${performance.now() - t} ms`);
  assert.ok(o.guest.bullets.length <= 2 * POWER.bulletsEach + 1, `${o.guest.bullets.length}`);
});

test('nobody is so large that a starting place is partly inside a wall', () => {
  const { size } = statsFor(many(['tank.e', 20])), h = 0.5 * size, tall = 1.5 * size;
  for (const a of ARENAS) for (const { x, y, z } of a.spawns.flat()) {
    assert.ok(!a.boxes.some((b) => Math.min(x + h - b.min.x, b.max.x - x + h, z + h - b.min.z, b.max.z - z + h, y + tall - b.min.y, b.max.y - y) > 0.01), `${a.name}, ${x} ${y} ${z}`);
  }
});
