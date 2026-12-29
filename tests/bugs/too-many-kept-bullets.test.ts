// Bug (2026-12-28): a host with a changed page could say that somebody holds a billion bullets of Keep the Change. The guest
// then made them all with the next shot, and its page stood still.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { POWER } from '../../src/sim/config.ts';
import { LOOK } from '../../src/sim/match.ts';
import { idleCmd } from '../../src/sim/sync.ts';
import { online } from '../online.ts';

test('nobody throws more kept bullets than one can hold, whatever the host says', () => {
  const o = online(0), state = structuredClone(o.host.save());
  state.phase = 'fight';
  state.players[1].fx.kept = 1e5;
  o.guest.load(state);
  o.guest.events = [];
  o.guest.step([idleCmd(), { ...idleCmd(), fire: true }]);
  assert.ok(o.guest.events.some((e) => e.type === 'shoot'), 'nobody shot');
  assert.equal(o.guest.bullets.filter((b) => b.look === LOOK.kept).length, POWER.bulletsEach - 1);
  assert.equal(o.guest.bullets.filter((b) => b.look === LOOK.normal).length, 1, 'they pushed out the shot itself');
});
