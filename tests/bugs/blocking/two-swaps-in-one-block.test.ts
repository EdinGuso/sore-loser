// Bug (2026-12-31): Switcheroo changed places again with every later bullet of the same block. When the enemy had a shield up too, the
// bullet flew back and forth and both ended where they had begun. The first mend only counted the bullets of one step.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { centre } from '../../../src/sim/match/match.ts';
import { add, v3 } from '../../../src/sim/math.ts';
import { bullet, fight, put, step } from '../../helpers/fight.ts';

test('Switcheroo changes places once per block, however late the next bullet comes', () => {
  const m = fight('Crossing', [['swap']]), [p, q] = m.players;
  let swaps = 0, caught = 0;
  const go = (block = false): void => {
    p.vel = v3();
    q.vel = v3();
    for (const e of step(m, { block })) { swaps += Number(e.type === 'effect' && e.card === 'swap'); caught += Number(e.type === 'reflect' && e.id === 0); }
  };
  const shoot = (): void => { // player 1 hits the shield from the side where it is now
    const from = add(centre(p), v3(p.pos.x < 5 ? 2.6 : -2.6)), way = p.pos.x < 5 ? -40 : 40;
    m.bullets = [bullet(from, v3(way), { id: 900 + caught, owner: 1, by: 1 })];
    for (let i = 0, had = caught; caught === had; i++) { assert.ok(i < 5, 'the test did not block it'); go(); }
  };
  put(m, v3(0, 20), v3(10, 20));
  go(true);
  shoot();
  go();
  assert.ok(p.pos.x > 9 && p.blockT > 0.15, 'the test did not swap early enough');
  shoot();
  assert.deepEqual([swaps, caught, p.pos.x > 9], [1, 2, true], 'the second bullet has changed places again');
  assert.ok(m.bullets[0].owner === 0 && m.bullets[0].vel.x < 0, 'it is not sent back');

  m.bullets = [];
  p.blockT = p.blockCd = 0;
  go(true);
  shoot();
  assert.equal(swaps, 2, 'the next block does not swap');
});
