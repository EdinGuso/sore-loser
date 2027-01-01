// Bug (2026-12-31): once the field rises, whoever fell into it close beside something tall was set on its top in one step, up to 13.5 m high.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ARENAS } from '../../../src/sim/arenas/arenas.ts';
import { BODY } from '../../../src/sim/config.ts';
import type { Box } from '../../../src/sim/math.ts';
import { v3 } from '../../../src/sim/math.ts';
import { Match } from '../../../src/sim/match/match.ts';
import { cleanRules } from '../../../src/sim/rules.ts';
import { idleCmd } from '../../../src/sim/online/sync.ts';

/** How far up somebody comes in the step in which the rising field throws them, with these blocks and x in the middle of the body. */
function thrown(x: number, ...boxes: Box[]): number {
  const m = new Match(cleanRules({ timeLimit: 60 }), 1), [me, foe] = m.players;
  Object.defineProperty(m, 'arena', { value: { ...ARENAS[0], boxes } });
  m.load({ ...m.save(), phase: 'fight' });
  m.clock = 60 * 62;
  Object.assign(foe, { pos: v3(0, 60, 0), hp: 1e9 });
  Object.assign(me, { pos: v3(x, m.fieldY + 0.1, 0), vel: v3(0, -10, 0), hp: 1e9, grounded: false });
  const { y } = me.pos;
  m.events = [];
  m.step(m.players.map(idleCmd));
  assert.ok(m.events.some((e) => e.type === 'fallBounce' && e.id === 0), 'the test did not reach the field');
  return me.pos.y - y;
}

test('the rising field lifts nobody onto something tall that they only fall beside', () => {
  const tall: Box = { min: v3(-2, -9.2, -2), max: v3(2, 5, 2), kind: 'floor' }, low: Box = { ...tall, min: v3(-2, -5.5, -2) }, paw: Box = { min: v3(-9, 1, -9), max: v3(9, 4, 9), kind: 'cover' };
  for (const gap of [0.01, 0.3, 0.55]) assert.ok(thrown(2 + BODY.half + gap, tall) < 1, `${gap} m beside it`);
  assert.ok(thrown(0, low) > 10, 'below it, there is no other way out');
  assert.ok(thrown(2 + BODY.half + 0.3, { ...low, max: v3(2, -2.5, 2) }) > 4, 'a low one beside them helps them out of a hole, as in The Cat');
  assert.ok(thrown(2 + BODY.half + 0.3, low, paw) > 10, 'with something above them, they would fall back into the field again and again');
});
