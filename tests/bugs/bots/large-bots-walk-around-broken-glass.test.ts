// Bug (2027-01-01): when a wall of glass broke, a bot looked for new ways only from places 1.5 m around it. The next place of a body of 200% or more can be
// further away, so large bots went on walking around a hole that they had room to go through.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ARENAS } from '../../../src/sim/arenas/arenas.ts';
import { Paths } from '../../../src/sim/bots/paths.ts';
import { v3 } from '../../../src/sim/math.ts';
import type { Box } from '../../../src/sim/math.ts';

test('a body of any size goes straight through a broken wall of glass, wherever it stands, and around it in the next fight', () => {
  const block = (x: number, z: number, w: number, d: number): Box => ({ kind: 'cover', min: v3(x - w / 2, 0, z - d / 2), max: v3(x + w / 2, 9, z + d / 2) });
  for (const size of [1, 1.5, 2, 2.2, 2.4]) for (let at = -0.5; at <= 0.5; at += 0.1) {
    // A wall across a room, open at one end, and with a pane of glass at the other.
    const boxes: Box[] = [{ kind: 'floor', min: v3(-15, -1, -12), max: v3(15, 0, 12) }, block(at, -2, 0.5, 11), block(at, 9.75, 0.5, 4.5), { ...block(at, 5.5, 0.5, 4), glass: 50 }];
    const paths = new Paths({ ...ARENAS[0], boxes, pads: undefined }, size), from = v3(-6, 0, 6), to = v3(6, 0, 6), what = `size ${size}, glass at ${at.toFixed(1)}`;
    /** How far to the side the way leads. */
    const aside = (): number => {
      let here = from, most = 0;
      for (let step = paths.next(here, to), n = 0; step && n < 30; step = paths.next(here, to), n++) { here = v3(step.x, 0, step.z); most = Math.max(most, Math.abs(here.z - 6)); }
      assert.equal(here.x, 6, `${what}: the way does not get there`);
      return most;
    };
    assert.ok(aside() > 2, `${what}: through the whole glass`);
    paths.leaveOut([[3, 0]]);
    assert.ok(aside() < 1, `${what}: around the hole`);
    paths.leaveOut([]);
    assert.ok(aside() > 2, `${what}: through the new glass`);
  }
});
