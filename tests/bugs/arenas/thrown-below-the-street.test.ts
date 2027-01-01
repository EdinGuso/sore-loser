// Bug (2026-12-31): between the houses of Bad Neighbours, the energy field throws up and aside, and the small piece of street in the middle ended 1.2 m
// down. So whoever fell beside it came up below it, hit the head and fell again, mostly until they were dead.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ARENAS, layouts } from '../../../src/sim/arenas/arenas.ts';
import { BODY } from '../../../src/sim/config.ts';
import { v3 } from '../../../src/sim/math.ts';
import { fight, inside, put, step } from '../../helpers/fight.ts';

test('whoever falls into the street of Bad Neighbours is soon thrown up between the houses, and not below them', () => {
  for (const [version, layout] of layouts(ARENAS.find((a) => a.name === 'Bad Neighbours')!).entries()) for (const size of [0.75, 1, 1.5]) {
    const near = Math.min(...layout.boxes.filter((b) => b.skin === 'lawn').map((b) => Math.max(b.min.x, -b.max.x))), long = Math.max(...layout.boxes.filter((b) => b.skin === 'lawn').map((b) => b.max.z));
    const m = fight(layout), [p] = m.players, half = BODY.half * size;
    p.stats = { ...p.stats, size };
    let places = 0;
    for (let x = 0; x < near - half; x += 0.1) for (let z = 0; z < long; z += 0.5) {
      put(m, v3(x, -1, z), v3(0, 200));
      if (inside(m, p)) continue; // in the island
      places++;
      let falls = 0;
      for (let i = 0; i < 300 && p.pos.y < 0; i++) {
        p.hp = p.stats.maxHp;
        m.players[1].vel = v3();
        if (step(m).some((e) => e.type === 'fallBounce' && e.id === 0)) falls++;
      }
      assert.ok(p.pos.y >= 0 && falls <= 2, `version ${version}, size ${size}, at ${x.toFixed(1)}, ${z}: ${falls} falls, and now at a height of ${p.pos.y.toFixed(1)}`);
    }
    assert.ok(places > 20, `only ${places} places`);
  }
});
