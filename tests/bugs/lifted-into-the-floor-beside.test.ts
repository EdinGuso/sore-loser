// Bug (2026-12-29): the lift of Going Up lifted the head of somebody at its edge into the floor beside it, and from there they were pushed
// out at the far end of that floor, up to 21 m away. Also players of normal size.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ARENAS, layouts } from '../../src/sim/arenas.ts';
import type { Arena } from '../../src/sim/arenas.ts';
import { BODY, ROUND } from '../../src/sim/config.ts';
import { hypot, v3 } from '../../src/sim/math.ts';
import type { Box } from '../../src/sim/math.ts';
import { Match } from '../../src/sim/match.ts';
import { cleanRules } from '../../src/sim/rules.ts';
import { idleCmd } from '../../src/sim/sync.ts';
import '../no-intro.ts';

/** A fight in this version of an arena has just begun. */
function begin(a: Arena): Match {
  const m = new Match(cleanRules({ timeLimit: 0 }), 1);
  Object.defineProperty(m, 'arena', { value: a });
  m.load({ ...m.save(), phase: 'countdown', phaseT: ROUND.countdown });
  m.step(m.players.map(idleCmd));
  return m;
}

test('nobody at the edge of something that goes up is thrown away by what is beside or above it', () => {
  let tested = 0, below = 0;
  for (const a of ARENAS.flatMap(layouts)) a.boxes.forEach((b, i) => {
    const over = (o: Box): boolean => o.min.x < b.max.x + 3 && o.max.x > b.min.x - 3 && o.min.z < b.max.z + 3 && o.max.z > b.min.z - 3;
    if (!b.move?.y || b.max.y < 0 || !a.boxes.some((o) => !o.move && o.min.y >= b.max.y && over(o))) return; // gates have a test of their own
    for (const size of [1, 2, 3]) for (const [u, v] of [[0, 0], [0.97, 0.5], [-0.97, -0.5], [0.5, 0.97], [-0.5, -0.97], [1.02, -0.5], [-0.5, 1.02]]) {
      const m = begin(a), [me, other] = m.players, at = m.boxes.find((o) => o.src === i)!, h = BODY.half * size, tall = BODY.height * size;
      const x = (at.min.x + at.max.x) / 2 + (u * (at.max.x - at.min.x)) / 2, z = (at.min.z + at.max.z) / 2 + (v * (at.max.z - at.min.z)) / 2, y = at.max.y;
      const touches = (o: Box): boolean => x + h > o.min.x && x - h < o.max.x && z + h > o.min.z && z - h < o.max.z;
      if (m.boxes.some((o) => touches(o) && y + tall > o.min.y && y < o.max.y - 0.01)) continue; // no room there
      me.stats = { ...me.stats, size };
      Object.assign(me, { pos: v3(x, y, z), prev: v3(x, y, z), vel: v3(), grounded: true });
      if (a.boxes.some((o) => !o.move && touches(o) && o.min.y > y)) below++;
      for (let s = 0; s < 60 * b.move.period; s++) {
        const was = { ...me.pos };
        me.hp = 1e9; // whoever slides off falls again and again
        other.pos = v3(0, 60, 0);
        m.step(m.players.map(idleCmd));
        assert.ok(hypot(me.pos.x - was.x, me.pos.z - was.z) < size + 0.1, `${a.name} for ${a.fits}, box ${i}, size ${size}: from ${JSON.stringify(was)} to ${JSON.stringify(me.pos)}`);
      }
      tested++;
    }
  });
  assert.ok(tested > 100 && below > 10, `only ${tested}, ${below} of them below something`);
});
