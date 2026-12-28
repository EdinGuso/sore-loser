// Whoever flew against two boxes at once, one of them a little closer, landed on the far side of the closer one.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ARENAS } from '../../src/sim/arenas.ts';
import { v3 } from '../../src/sim/math.ts';
import type { Box, V3 } from '../../src/sim/math.ts';
import { Match } from '../../src/sim/match.ts';
import { cleanRules } from '../../src/sim/rules.ts';
import { idleCmd } from '../../src/sim/sync.ts';

/** One step of a player who comes from this place with this speed. */
function fly(pos: V3, vel: V3, boxes?: Box[]): Match {
  const m = new Match(cleanRules({ arenas: ['Thin Ice'] }), 1), arenaIndex = ARENAS.findIndex((a) => a.name === 'Thin Ice');
  m.load({ ...m.save(), arenaIndex, phase: 'fight' });
  if (boxes) Object.defineProperty(m, 'boxesAt', { value: () => boxes });
  Object.assign(m.players[0], { pos, vel, grounded: false });
  m.events = [];
  m.step(m.players.map(idleCmd));
  return m;
}

test('the energy field does not throw anybody through two floors that are not equally thick', () => {
  const { boxes } = ARENAS.find((a) => a.name === 'Thin Ice')!, at = v3(-7.5, -3, -10);
  const above = boxes.filter((b) => b.kind === 'floor' && at.x + 0.5 > b.min.x && at.x - 0.5 < b.max.x && at.z + 0.5 > b.min.z && at.z - 0.5 < b.max.z).map((b) => b.min.y);
  assert.ok(above.length === 2 && above[0] > above[1] && above[0] < above[1] + 0.4, `the floors above are at ${above}`);
  const [me] = fly(at, v3(0, 27)).players;
  assert.ok(!me.grounded && me.pos.y + 1.5 <= above[1], `stands at ${me.pos.y}`);
});

test('nobody is pushed through a wall that stands a little in front of another one', () => {
  const wall = (x: number, z: number): Box => ({ min: v3(x, -5, z), max: v3(x + 1, 5, z + 2), kind: 'cover' });
  const [me] = fly(v3(-0.6), v3(26), [wall(0.2, 0), wall(0, -2)]).players;
  assert.ok(me.vel.x === 0 && me.pos.x <= -0.5, `is at ${me.pos.x}`);
});
