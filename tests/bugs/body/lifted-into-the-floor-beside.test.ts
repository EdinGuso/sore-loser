// Bug (2026-12-29): the lift of Going Up lifted the head of somebody at its edge into the floor beside it, and from there they were pushed
// out at the far end of that floor, up to 21 m away. Also players of normal size. In Kitchen Scales the pan pressed large ones against the beam
// above it, and they came out at its far end, 32 m away.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ARENAS, layouts } from '../../../src/sim/arenas/arenas.ts';
import { BODY } from '../../../src/sim/config.ts';
import { hypot, v3 } from '../../../src/sim/math.ts';
import type { Box } from '../../../src/sim/math.ts';
import { fight, inside, put, step } from '../../helpers/fight.ts';

test('nobody at the edge of something that goes up is thrown away by what is beside or above it', () => {
  let tested = 0, below = 0;
  for (const a of ARENAS.flatMap(layouts)) a.boxes.forEach((b, i) => {
    const over = (o: Box): boolean => o.min.x < b.max.x + 3 && o.max.x > b.min.x - 3 && o.min.z < b.max.z + 3 && o.max.z > b.min.z - 3;
    if (!b.move?.y || b.max.y < 0 || !a.boxes.some((o) => !o.move && o.min.y >= b.max.y && over(o))) return; // gates have a test of their own
    for (const [u, v] of [[0, 0], [0.97, 0.5], [-0.97, -0.5], [0.5, 0.97], [-0.5, -0.97], [1.02, -0.5], [-0.5, 1.02]]) for (const size of u || v ? [1, 2, 3] : [1, 2, 2.5, 3]) {
      const m = fight(a), [me, other] = m.players, at = m.boxes.find((o) => o.src === i)!, h = BODY.half * size;
      const x = (at.min.x + at.max.x) / 2 + (u * (at.max.x - at.min.x)) / 2, z = (at.min.z + at.max.z) / 2 + (v * (at.max.z - at.min.z)) / 2, y = at.max.y;
      const touches = (o: Box): boolean => x + h > o.min.x && x - h < o.max.x && z + h > o.min.z && z - h < o.max.z;
      me.stats = { ...me.stats, size };
      put(m, v3(x, y, z));
      me.grounded = true;
      if (inside(m, me, 0.01)) continue; // no room there
      if (a.boxes.some((o) => !o.move && touches(o) && o.min.y > y)) below++;
      for (let s = 0; s < 60 * b.move.period; s++) {
        const was = { ...me.pos };
        me.hp = 1e9; // whoever slides off falls again and again
        other.pos = v3(0, 60, 0);
        step(m);
        assert.ok(hypot(me.pos.x - was.x, me.pos.z - was.z) < (u || v ? size + 0.1 : 1), `${a.name} for ${a.fits}, box ${i}, size ${size}: from ${JSON.stringify(was)} to ${JSON.stringify(me.pos)}`);
      }
      tested++;
    }
  });
  assert.ok(tested > 100 && below > 10, `only ${tested}, ${below} of them below something`);
});
