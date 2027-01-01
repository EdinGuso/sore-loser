// Bug (2026-12-30): the way of a bot cut the corner at the end of a wall, because only the nearest square of a straight line was looked at and not the width
// of the body. In Under the Bed and Cheese, bots hopped there on one spot for up to 14 seconds.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ARENAS, layouts } from '../../../../src/sim/arenas/arenas.ts';
import { hypot, makeRng, segBoxes, sub, v3 } from '../../../../src/sim/math.ts';
import type { V3 } from '../../../../src/sim/math.ts';
import { Paths } from '../../../../src/sim/bots/paths.ts';

test('nothing stands beside a straight stretch of a way so near that it stops the body', () => {
  const rng = makeRng(5);
  let long = 0;
  for (const a of ARENAS.flatMap(layouts)) {
    const paths = new Paths(a, 1), still = a.boxes.filter((b) => !b.move), wide = Math.max(...a.boxes.map((b) => b.max.x)), deep = Math.max(...a.boxes.map((b) => b.max.z));
    const some = (): V3 => v3((rng() * 2 - 1) * wide, rng() * 9, (rng() * 2 - 1) * deep), goals = Array.from({ length: 12 }, some);
    for (let i = 0; i < 480; i++) {
      const to = goals[i % goals.length];
      let at = some(), step = paths.next(at, to);
      if (!step) continue;
      at = v3(step.x, step.floor.max.y, step.z); // the middle of a square, where a stretch begins
      step = paths.next(at, to);
      if (step?.how !== 'walk') continue;
      const chest = v3(at.x, at.y + 0.6, at.z), hit = segBoxes(chest, sub(v3(step.x, chest.y, step.z), chest), still, 0.35);
      assert.equal(hit, null, `${a.name}: from ${JSON.stringify(at)} to ${step.x}, ${step.z}`);
      if (hypot(step.x - at.x, step.z - at.z) > 3) long++;
    }
  }
  assert.ok(long > 1000, `only ${long} long stretches`);
});
