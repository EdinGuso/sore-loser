// How bullets fall, and that everything which aims by itself reckons with it.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import '../helpers/no-intro.ts';
import { ARENAS, layouts } from '../../src/sim/arenas/arenas.ts';
import { Bot } from '../../src/sim/bots/bot.ts';
import type { CardId } from '../../src/sim/cards/cards.ts';
import { DT, GUN, ROUND } from '../../src/sim/config.ts';
import { add, around, copy, dist, len, lob, makeRng, norm, scale, segBoxes, segSphere, sub, v3 } from '../../src/sim/math.ts';
import type { V3 } from '../../src/sim/math.ts';
import { clear } from '../../src/sim/match/bullets.ts';
import { centre, eye, Match } from '../../src/sim/match/match.ts';
import type { Cmd } from '../../src/sim/match/match.ts';
import { hitRadius } from '../../src/sim/match/state.ts';
import { cleanRules } from '../../src/sim/rules.ts';
import type { Rules } from '../../src/sim/rules.ts';
import { idleCmd } from '../../src/sim/online/sync.ts';

/** Two players high above everything, who hang still. Player 0 is at x = 0. */
function fight(x: number, y = 0, cards: CardId[] = [], rules: Partial<Rules> = {}): { m: Match; step: (...cmds: Partial<Cmd>[]) => void } {
  const m = new Match(cleanRules({ fights: 1, ...rules }), 1), s = m.save(), at = [v3(0, 20, 0), v3(x, 20 + y, 0)];
  s.arenaIndex = 0;
  s.players[0].cards = cards;
  m.load(s);
  const step = (...cmds: Partial<Cmd>[]): void => {
    m.players.forEach((p, i) => Object.assign(p, { pos: { ...at[i] }, prev: { ...at[i] }, vel: v3() }));
    m.step(m.players.map((_, i) => ({ ...idleCmd(), ...cmds[i] })));
  };
  for (let i = 0; i <= Math.ceil(ROUND.countdown / DT); i++) step();
  m.players[0].ammo = m.players[0].stats.ammo;
  return { m, step };
}
/** Fires once at a point far away and returns how far the bullet has fallen after this many metres. */
function drop(metres: number, cards: CardId[] = [], rules: Partial<Rules> = {}): number {
  const { m, step } = fight(0, 30, cards, rules), from = eye(m.players[0]);
  m.players[0].stats.spread = 0;
  step({ fire: true, aim: add(from, v3(100)) });
  assert.equal(m.bullets.length, 1);
  while (m.bullets[0].pos.x < metres) step();
  return from.y - m.bullets[0].pos.y;
}

test('a shot has full speed wherever somebody aims, also at the own eye', () => {
  for (const way of [v3(), v3(0, 1e-5), v3(0, 0, -5)]) {
    const { m, step } = fight(0, 30), [p] = m.players;
    Object.assign(p.stats, { spread: 0 });
    Object.assign(p, { yaw: 0, pitch: 0, pos: v3(0, 20) }); // where `step` puts them
    step({ fire: true, aim: add(eye(p), way) });
    assert.equal(m.bullets.length, 1);
    assert.ok(Math.abs(-m.bullets[0].vel.z / p.stats.bulletSpeed - 1) < 0.01, JSON.stringify([way, m.bullets[0].vel]));
  }
});

test('a bullet falls about 1.1 m on 20 m and hardly at all on 5 m, whatever the gravity for players is', () => {
  for (const rules of [{ fun: ['moon'] }, { gravity: 60 }, {}, { gravity: 120 }] as Partial<Rules>[]) {
    const far = drop(20, [], rules), near = drop(5, [], rules);
    assert.ok(far > 1 && far < 1.35 && near < 0.12, `${JSON.stringify(rules)}: ${far} m, ${near} m`);
  }
  for (const card of ['sniper', 'orbs', 'homing'] as const) assert.ok(Math.abs(drop(20, [card])) < 0.01, `${card}: ${drop(20, [card])} m`);
});

test('lob: what falls arrives, up and down, slow and fast', () => {
  for (const way of [v3(20), v3(12, 8, 9), v3(25, -10, 3), v3(0, 6, 0)]) for (const speed of [23, 46, 120]) {
    const vel = scale(norm(lob(way, speed, GUN.bulletGravity)), speed);
    let nearest = Infinity;
    for (let t = 0; t < 3; t += 0.001) nearest = Math.min(nearest, dist(way, add(scale(vel, t), v3(0, -GUN.bulletGravity / 2, 0), t * t)));
    assert.ok(nearest < 0.07, `${JSON.stringify(way)} at ${speed} m/s: ${nearest} m beside it`);
  }
  assert.deepEqual(lob(v3(3, 4, 5), 46, 0), v3(3, 4, 5));
  assert.ok(Number.isFinite(len(lob(v3(0, 500, 0), 10, GUN.bulletGravity))));
});

test('a blocked bullet still flies back to whoever fired it from far away', () => {
  const { m, step } = fight(28), [a, b] = m.players;
  a.stats.spread = 0;
  step({ fire: true, aim: add(eye(a), lob(sub(centre(b), eye(a)), a.stats.bulletSpeed, GUN.bulletGravity)) });
  while (m.bullets[0]?.owner === 0) { b.blockT = 0.2; step(); }
  assert.equal(m.bullets[0]?.owner, 1, 'the test did not block');
  for (let i = 0; i < 90 && m.bullets.length; i++) step();
  assert.ok(a.hp < a.stats.maxHp);
});

test('bots aim higher the farther away and the slower the bullet, but not with a gun that shoots straight', () => {
  const aim = (x: number, cards: CardId[] = [], bulletSpeed = 100): V3 => {
    const { m, step } = fight(x, 0, cards, { bulletSpeed }), bot = new Bot(3), all = v3();
    for (let i = 0; i < 1800; i++) { step(); all.y += bot.think(m, 0).aim.y / 1800; }
    return sub(all, centre(m.players[1]));
  };
  const near = aim(10).y, far = aim(30).y, slow = aim(20, [], 50).y, straight = aim(30, ['sniper']).y;
  assert.ok(near < 0.4 && far > 1 && slow > 1.5 && Math.abs(straight) < 0.4, `${near}, ${far}, ${slow}, ${straight}`);
});

test('a bullet that looks only at the boxes near it hits the same one as with all of them', () => {
  const r = makeRng(1), any = (n: number): number => (r() - 0.5) * n;
  let hits = 0, less = 0;
  for (const { boxes } of ARENAS.flatMap(layouts)) for (let i = 0; i < 1500; i++) {
    const from = v3(any(60), any(20), any(60)), way = v3(any(5.4), any(5.4), any(5.4)), near = around(from, way, boxes), hit = segBoxes(from, way, boxes, 0.35);
    assert.deepEqual(segBoxes(from, way, near, 0.35), hit);
    hits += Number(!!hit); less += Number(near.length < boxes.length / 2);
  }
  assert.ok(hits > 5000 && less > 50000, `${hits} hits, ${less} times less than half of the boxes`);
});

test('a bullet that flies on without a close look would not have met anything with one', () => {
  const { m, step } = fight(3), [, foe] = m.players, r = makeRng(2), any = (n: number): number => (r() - 0.5) * n, s = m.save();
  step({ fire: true, aim: v3(0, 99, 0) });
  const [b] = m.bullets, pad = 0.35, radius = hitRadius(foe) + foe.stats.reach + b.size;
  let free = 0, met = 0;
  ARENAS.forEach((_, arenaIndex) => {
    m.load({ ...s, arenaIndex });
    for (let i = 0; i < 1000; i++) {
      foe.pos = v3(any(20), any(20), any(20));
      b.pos = add(foe.pos, v3(any(8), any(8), any(8)));
      const from = copy(b.pos), way = v3(any(5), any(5), any(5)), wall = segBoxes(from, way, m.boxes, pad), body = segSphere(from, way, centre(foe), radius) >= 0;
      if (!clear(m, b, way, m.boxes, pad)) { assert.deepEqual(b.pos, from); met += Number(!!wall || body); continue; }
      assert.ok(!wall && !body, `${ARENAS[arenaIndex].name}: from ${JSON.stringify(from)} by ${JSON.stringify(way)}`);
      assert.deepEqual(b.pos, add(from, way));
      free++;
    }
  });
  assert.ok(free > 5000 && met > 5000, `${free} times nothing, ${met} times something`);
});
