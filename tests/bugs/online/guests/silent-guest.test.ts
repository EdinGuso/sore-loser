// Bug (2026-12-27): when the guest's messages stopped for seconds, the host kept that player running and shooting.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { idleCmd } from '../../../../src/sim/online/sync.ts';
import { online } from '../../../helpers/online.ts';

test('a guest who falls silent stops shooting and moving', () => {
  const o = online(0);
  const last = { ...idleCmd(), moveX: 1, fire: true };
  while (o.host.phase !== 'fight' || o.host.phaseT < 0.2) o.step(last);
  const next = Array.from({ length: 60 }, () => o.hs.next(o.host)); // the host goes on without new messages
  assert.ok(next[0].fire && next[0].moveX === 1, 'a short gap is bridged');
  assert.ok(next.slice(5).every((c) => !c.fire), 'still shooting');
  assert.ok(next.slice(12).every((c) => c.moveX === 0), 'still moving');
});
