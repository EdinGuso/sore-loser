// Bug (2027-01-01): a jump of 1.9 m is one jump for bots, a higher one costs as much as 12 m more on foot. Between 0.7 and 2.6 m, the computer works out
// 1.9000000000000001 m. So in an arena that was moved up or down as a whole, and in parts of Who Ate the Middle?, bots walked around a platform that they could just jump onto.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ARENAS } from '../../../src/sim/arenas/arenas.ts';
import { Paths } from '../../../src/sim/bots/paths.ts';
import { v3 } from '../../../src/sim/math.ts';
import type { Box } from '../../../src/sim/math.ts';

test('a bot jumps onto a platform of 1.9 m at every height of the arena, and takes the step beside it when the platform is higher', () => {
  const floor = (x: number, z: number, w: number, d: number, top: number): Box => ({ kind: 'floor', min: v3(x - w / 2, top - 1, z - d / 2), max: v3(x + w / 2, top, z + d / 2) });
  /** Whether the way to a platform so high above the floor goes straight up, and not over the step at its other end. */
  const straight = (at: number, rise: number): boolean => {
    const paths = new Paths({ ...ARENAS[0], boxes: [floor(-4, 0, 8, 12, at), floor(4, 0, 8, 12, at + rise), floor(-1, 4, 2, 4, at + 1)], pads: undefined }, 1);
    const step = paths.next(v3(-3, at, -3), v3(4, at + rise, -3));
    assert.ok(step, `no way at ${at}`);
    return step.how === 'jump' ? step.floor.max.y === at + rise : Math.abs(step.z + 3) < 0.5;
  };
  for (let n = -30; n <= 30; n++) {
    assert.ok(straight(n / 10, 1.9), `around at ${n / 10} m`);
    assert.ok(!straight(n / 10, 2), `this test needs a way around that is better at ${n / 10} m`);
  }
});
