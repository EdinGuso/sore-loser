// Bug (2026-12-29): whoever fell into the shaft of Going Up while the lift was up was thrown under a house by the energy field, hit it and fell
// again, which often cost 60 health or more. Whoever pressed nothing was always knocked out.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ARENAS, layouts } from '../../../src/sim/arenas/arenas.ts';
import { BODY } from '../../../src/sim/config.ts';
import { cos, sin, v3 } from '../../../src/sim/math.ts';
import { fight, put, step } from '../../helpers/fight.ts';

test('whoever falls into the shaft of the lift is out again after one fall at most, whatever they do', () => {
  let tested = 0, deep = 0;
  for (const a of layouts(ARENAS.find((x) => x.name === 'Going Up')!)) for (const size of [0.35, 1, 3]) for (const pace of [0.35, 1, 2]) for (let clock = 80; clock < 780; clock += 80) {
    const m = fight(a), [me, other] = m.players, half = BODY.half * size, speed = me.stats.speed * pace, w = -a.boxes[0].max.x, d = -a.boxes.find((b) => b.min.x < 0 && b.max.x > 0 && b.max.z < 0)!.max.z;
    m.clock = clock;
    if (m.boxes.some((b) => b.move && b.kind === 'floor' && b.min.y < BODY.height * size)) continue; // the lift is in the way
    for (const [u, v] of [[0, 0], [0.98, 0.3], [0.2, -0.98]]) for (const way of [-1, 0, 1, 2, 3]) { // -1: presses nothing, others: hold one direction
      me.stats = { ...me.stats, size, speed };
      put(m, v3(u * (w - half), -0.1, v * (d - half)));
      m.clock = clock;
      let falls = 0, low = 0, s = 0;
      for (; s < 660 && !(me.grounded && me.pos.y > -0.01); s++) {
        me.hp = 1e9;
        other.pos = v3(0, 60, 0);
        step(m, way < 0 ? {} : { moveX: cos(way * 1.5708), moveZ: sin(way * 1.5708) });
        falls += m.events.filter((e) => e.type === 'fallBounce' && e.id === me.id).length;
        m.events = [];
        low = Math.min(low, me.pos.y);
      }
      assert.ok(falls <= 1 && s < 660, `for ${a.fits}, size ${size}, pace ${pace}, lift after ${clock} steps, from ${u} ${v}, way ${way}: ${falls} falls, after ${s} steps at ${JSON.stringify(me.pos)}`);
      tested++;
      if (low < -2) deep++;
    }
  }
  assert.ok(tested > 500 && deep > 200, `only ${tested}, ${deep} of them deep`);
});
