// Bug (2026-12-29): Switcheroo sends the caught bullet back from the new place. When the shooter's side was delayed, a bullet of Clingy could already
// stick to a wall by then. It was moved away from there, and its speed was no number any more. Also in 0.14.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MAX_LAG } from '../../src/sim/config.ts';
import { v3 } from '../../src/sim/math.ts';
import { Match, MODE } from '../../src/sim/match.ts';
import { cleanRules } from '../../src/sim/rules.ts';
import { idleCmd } from '../../src/sim/sync.ts';
import '../no-intro.ts';

test('a bullet that already sticks to a wall stays there when the players swap', () => {
  const m = new Match(cleanRules({ arenas: ['Crossing'] }), 1), start = m.save();
  start.players[0].cards = ['cling'];
  start.players[1].cards = ['swap'];
  m.load({ ...start, phase: 'reveal', phaseT: 99 });
  while (m.phase !== 'fight') m.step(m.players.map(idleCmd));
  const [a, b] = m.players;
  Object.defineProperty(m, 'boxesAt', { value: () => [{ min: v3(-4, 0, -30), max: v3(-3, 60, 30), kind: 'cover' }] });
  const step = (z: number): void => {
    Object.assign(a, { pos: v3(-1, 20, z), vel: v3() });
    Object.assign(b, { pos: v3(3, 20, 0), vel: v3(), blockT: 0.2 });
    m.step([idleCmd(), { ...idleCmd(), lag: MAX_LAG }]);
  };
  // The bullet goes back through the last steps at once. The shooter was somewhere else then, so it flies on to the wall behind.
  for (let i = 0; i < MAX_LAG; i++) step(-20);
  m.bullets = [{ id: 1, owner: 0, by: 0, child: false, look: 0, pos: v3(1, 21, 0), prev: v3(1, 21, 0), vel: v3(46), damage: 25, size: 0.16, bounces: 0, homing: 0, blast: 0, life: 3, pierce: 0, skip: -1, back: 0, mode: MODE.fly }];
  step(3);
  assert.ok(a.pos.x === 3 && b.pos.x === -1, 'the test did not swap');
  const [x] = m.bullets;
  assert.equal(x?.mode, MODE.stuck, 'the bullet did not stick to the wall');
  assert.deepEqual(x.vel, v3());
  assert.ok(Math.abs(x.pos.x + 3) < 0.4, `it is at ${x.pos.x} and not at the wall`);
});
