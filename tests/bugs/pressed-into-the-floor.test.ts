// The Cat, found by a tester: a block that comes down on somebody for whom there is no room below pressed the feet into the floor, and
// from there the next collision pushed them out at its far end, up to 28 m away. Now they go aside, the shortest way that is free.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ARENAS } from '../../src/sim/arenas.ts';
import { ROUND } from '../../src/sim/config.ts';
import { v3 } from '../../src/sim/math.ts';
import type { Box } from '../../src/sim/math.ts';
import { Match } from '../../src/sim/match.ts';
import { cleanRules } from '../../src/sim/rules.ts';
import { idleCmd } from '../../src/sim/sync.ts';

test('whoever a block comes down on is pushed aside and not through the floor', () => {
  const press = { x: 0, y: -4, z: 0, period: 6, phase: 0, rest: 0.1 };
  const boxes: Box[] = [
    { min: v3(-20, -3, -20), max: v3(20, 0, 20), kind: 'floor' },
    { min: v3(-2, 5, -2), max: v3(2, 7, 2), kind: 'cover', move: press }, // ends 1 m above the floor
    { min: v3(-6, 0, -2), max: v3(-2.5, 3, 2), kind: 'cover' }, // in the way on one side
  ];
  for (const [size, x, z] of [[1, 1.9, 0], [1, 0.5, 0.2], [1, -1.7, 0.3], [2, 1.2, -1], [3, 0.4, 0.5]]) {
    const m = new Match(cleanRules({ timeLimit: 0 }), 1), at = `size ${size} at ${x}, ${z}`;
    m.load({ ...m.save(), phase: 'countdown', phaseT: ROUND.countdown });
    Object.defineProperty(m, 'arena', { value: { ...ARENAS[0], boxes, pads: [], belts: [] } });
    const [me, foe] = m.players;
    me.stats = { ...me.stats, size };
    me.pos = v3(x, 0, z);
    let pushed = 0;
    for (let i = 0; i < 360; i++) {
      const before = { ...me.pos };
      foe.pos = v3(0, 60, 0);
      m.step(m.players.map(idleCmd));
      const far = Math.hypot(me.pos.x - before.x, me.pos.z - before.z);
      if (far > 0.01) pushed++;
      assert.ok(far < 5, `${at} is thrown ${far} m`);
      assert.ok(me.pos.y > -0.01, `${at} is in the floor`);
    }
    assert.ok(pushed, `the block did not come down on ${at}`);
  }
});
