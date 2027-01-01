// Bug (2026-12-28): a guest who aimed almost exactly along an axis got a direction that is not a number. The other guests
// then refused every state of the match, so their picture froze.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { atan2 } from '../../../../src/sim/math.ts';
import { online } from '../../../helpers/online.ts';
import { idleCmd } from '../../../../src/sim/online/sync.ts';

test('the direction of a player is always a number', () => {
  for (const tiny of [1e-320, 5e-324, 1e-200, -1e-320]) for (const y of [1, -1]) assert.ok(Math.abs(atan2(y, tiny) - Math.atan2(y, tiny)) < 1e-9, `${y} ${tiny}`);
  const o = online(0);
  for (let i = 0; i < 10; i++) o.step();
  const p = o.host.players[1];
  p.pos.z = 0;
  o.host.step([idleCmd(), { ...idleCmd(), aim: { x: p.pos.x + 100, y: 5, z: 1e-320 } }]);
  assert.ok(Number.isFinite(p.yaw));
  assert.doesNotThrow(() => o.guest.load(o.host.save()));
});
