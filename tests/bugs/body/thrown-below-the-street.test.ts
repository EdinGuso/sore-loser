// Bug (2026-12-29): where the street of Going Up meets a house, whoever fell off the front and steered back in was below the edge of both. The energy
// field looked only at the house and threw them along its front, below the street. They hit it from below and fell three times, for 90 health.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ARENAS, layouts } from '../../../src/sim/arenas/arenas.ts';
import { BODY, FALL } from '../../../src/sim/config.ts';
import { v3 } from '../../../src/sim/math.ts';
import type { Box } from '../../../src/sim/math.ts';
import { fight, put, step } from '../../helpers/fight.ts';

test('whoever steers back in while falling off the front of Going Up is back after one fall', () => {
  let below = 0;
  for (const a of layouts(ARENAS.find((x) => x.name === 'Going Up')!)) for (const size of [0.5, 1, 1.5]) for (const gravity of [60, 100]) for (const side of [1, -1]) {
    const m = fight(a, [], { gravity }), [me, other] = m.players, { max: { x: corner }, min: { z: front } } = a.boxes[0];
    assert.ok(a.boxes.some((b) => b.kind === 'floor' && Math.abs(b.min.x - corner) < 0.01 && Math.abs(b.min.z - front) < 0.01), 'the street does not begin where the front of the house ends');
    me.stats = { ...me.stats, size };
    for (let x = corner - 4; x < corner + 5; x += 0.2) for (const aside of [-0.7, 0, 0.7]) {
      put(m, v3(side * x, -0.1, side * (front - BODY.half * size - 0.01)));
      me.grounded = false;
      me.coyote = 0;
      let falls = 0;
      for (let s = 0; s < 400 && !me.grounded; s++) {
        me.hp = 1e9;
        other.pos = v3(0, 60, 0);
        const was = falls, wall = Math.abs(me.pos.x) + corner; // a wall stands on both corners
        // Back in until the field throws them, then nothing until they are above the edge, then back in beside the wall.
        falls += step(m, !falls || me.pos.y > 0 ? { moveX: !falls ? side * aside : Math.abs(wall) < 1.5 ? (Math.sign(wall) * Math.sign(me.pos.x)) / 2 : 0, moveZ: side } : {}).filter((e) => e.type === 'fallBounce' && e.id === 0).length;
        if (falls > was && me.pos.z * side > front - BODY.half * size) below++;
      }
      assert.ok(me.grounded && falls === 1, `for ${a.fits}, size ${size}, gravity ${gravity}, from ${side * x}, aside ${aside}: ${falls} falls, at ${JSON.stringify(me.pos)}`);
    }
  }
  assert.ok(below > 500, `only ${below} came below the edge`);
});

test('the field takes another edge only when that one is near, or it would throw people along below the whole platform', () => {
  const ground = (x: number, w: number): Box => ({ kind: 'floor', min: v3(x - w / 2, -1, -6), max: v3(x + w / 2, 0, 6) });
  // Somebody is below a platform, near the edge that leads below the next one. aside: how far they are from its open edge.
  const arena = { ...ARENAS[0], boxes: [ground(0, 12), ground(9, 6)], pads: undefined }, m = fight(arena), [me] = m.players;
  for (const [aside, open] of [[0.5, true], [0.9, true], [1.1, false], [3, false]] as const) {
    put(m, v3(5.8, FALL.y - 0.1, 6 - aside));
    me.vel.y = -1;
    me.grounded = false;
    assert.ok(step(m).some((e) => e.type === 'fallBounce'), 'the field did not throw them');
    assert.equal(me.vel.z > 5, open, `${aside} m from the open edge: thrown aside with ${me.vel.z}`);
    assert.equal(me.vel.x > 5, !open, `${aside} m from the open edge: thrown to the next platform with ${me.vel.x}`);
  }
});
