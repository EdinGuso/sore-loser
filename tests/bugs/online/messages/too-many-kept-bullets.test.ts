// Bug (2026-12-28): a host with a changed page could say that somebody holds a billion bullets of Keep the Change. The guest
// then made them all with the next shot, and its page stood still.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { POWER } from '../../../../src/sim/config.ts';
import { v3 } from '../../../../src/sim/math.ts';
import { LOOK } from '../../../../src/sim/match/match.ts';
import type { Bullet, Match } from '../../../../src/sim/match/match.ts';
import { throwKept } from '../../../../src/sim/cards/powers-bullets.ts';
import { idleCmd } from '../../../../src/sim/online/sync.ts';
import { online } from '../../../helpers/online.ts';

test('nobody throws more kept bullets than one can hold, whatever the host says', () => {
  const o = online(0), state = structuredClone(o.host.save());
  state.phase = 'fight';
  state.players[1].fx.kept = 1e5;
  o.guest.load(state);
  // All that are made, before the oldest make room for the others.
  const made: Bullet[] = [];
  throwKept({ players: o.guest.players, bullets: made, effect: () => {} } as unknown as Match, structuredClone(o.guest.players[1]), v3(), v3(0, 0, 1), v3(1));
  assert.equal(made.length, POWER.bulletsEach);
  o.guest.events = [];
  o.guest.step([idleCmd(), { ...idleCmd(), fire: true }]);
  assert.ok(o.guest.events.some((e) => e.type === 'shoot'), 'nobody shot');
  assert.equal(o.guest.bullets.filter((b) => b.look === LOOK.kept).length, POWER.bulletsEach - 1);
  assert.equal(o.guest.bullets.filter((b) => b.look === LOOK.normal).length, 1, 'they pushed out the shot itself');
});
