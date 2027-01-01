// Bug (2026-12-29): Switcheroo sends the caught bullet back from the new place. When the shooter's side was delayed, a bullet of Clingy could already
// stick to a wall by then. It was moved away from there, and its speed was no number any more. Also in 0.14.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MAX_LAG } from '../../../src/sim/config.ts';
import { v3 } from '../../../src/sim/math.ts';
import { MODE } from '../../../src/sim/match/match.ts';
import { idleCmd } from '../../../src/sim/online/sync.ts';
import { bullet, fight, put } from '../../helpers/fight.ts';

test('a bullet that already sticks to a wall stays there when the players swap', () => {
  const m = fight('Crossing', [['cling'], ['swap']]), [a, b] = m.players;
  Object.defineProperty(m, 'boxesAt', { value: () => [{ min: v3(-4, 0, -30), max: v3(-3, 60, 30), kind: 'cover' }] });
  const late = (z: number): void => {
    put(m, v3(-1, 20, z), v3(3, 20));
    b.blockT = 0.2;
    m.step([idleCmd(), { ...idleCmd(), lag: MAX_LAG }]);
  };
  // The bullet goes back through the last steps at once. The shooter was somewhere else then, so it flies on to the wall behind.
  for (let i = 0; i < MAX_LAG; i++) late(-20);
  m.bullets = [bullet(v3(1, 21), v3(46))];
  late(3);
  assert.ok(a.pos.x === 3 && b.pos.x === -1, 'the test did not swap');
  const [x] = m.bullets;
  assert.equal(x?.mode, MODE.stuck, 'the bullet did not stick to the wall');
  assert.deepEqual(x.vel, v3());
  assert.ok(Math.abs(x.pos.x + 3) < 0.4, `it is at ${x.pos.x} and not at the wall`);
});
