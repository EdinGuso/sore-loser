// Bug (2026-12-29): in close fights the host won too often, because a guest's shots reached back by too little of its delay.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { v3 } from '../../../../src/sim/math.ts';
import { online } from '../../../helpers/online.ts';

/** How many steps the guest's shots reach back while the players stay this far apart. Every message takes 6 steps. */
function back(metres: number): number {
  const o = online(6), next = o.hs.next.bind(o.hs);
  let lag = 0;
  o.hs.next = (m) => { const c = next(m); lag = c.lag ?? 0; return c; };
  for (let i = 0; i < 400; i++) {
    o.host.players.forEach((p, k) => Object.assign(p, { pos: v3(k * metres, 20, 0), vel: v3() }));
    o.step();
  }
  assert.ok(o.gs.ahead >= 12, 'the test did not cause a delay');
  return lag;
}

test('the shots of a guest reach back further when the opponent is close', () => {
  const near = back(4), far = back(30);
  assert.ok(near >= 10, `${near} steps at 4 m`);
  assert.ok(far >= 7 && far <= near - 2, `${far} steps at 30 m, ${near} at 4 m`);
});
