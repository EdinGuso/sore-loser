// Bug (2026-12-29): where the street of Going Up meets a house, whoever fell off the front and steered back in was below the edge of both. The energy
// field looked only at the house and threw them along its front, below the street. They hit it from below and fell three times, for 90 health.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ARENAS, layouts } from '../../../src/sim/arenas/arenas.ts';
import { BODY, FALL } from '../../../src/sim/config.ts';
import { v3 } from '../../../src/sim/math.ts';
import type { Box } from '../../../src/sim/math.ts';
import { fight, inside, put, step } from '../../helpers/fight.ts';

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

// Bug (2027-01-01): the energy field threw people away from every platform near them, also from one that stands in the field and that nobody can be below. Beside the
// street of Bad Neighbours that led below the house: they hit it from below, steered back to the street and were thrown below the house again, until they were dead.
test('whoever falls right beside the street of Bad Neighbours is thrown straight up, and back on it after one fall', () => {
  for (const a of layouts(ARENAS.find((x) => x.name === 'Bad Neighbours')!)) {
    const m = fight(a), [me] = m.players, street = a.boxes.find((b) => b.kind === 'floor' && !b.skin && b.max.y === 0)!;
    assert.ok(street.min.y < FALL.y, 'the street does not stand in the energy field');
    for (const side of [1, -1]) for (let z = street.min.z + 0.5; z < street.max.z; z += 0.5) {
      const what = `for ${a.fits}, side ${side}, z ${z}`;
      put(m, v3(side * (street.max.x + BODY.half + 0.05), -7, z));
      me.grounded = false;
      me.coyote = 0;
      assert.ok(!inside(m, me), `${what}: no room to fall`);
      let falls = 0, back = false;
      for (let s = 0; s < 300 && !back; s++) {
        me.hp = 100;
        // Back to the middle of the street, but only once they are above it. A lift pad there throws them up again at once.
        const events = step(m, me.pos.y > 0 ? { moveX: -me.pos.x } : {}).filter((e) => 'id' in e && e.id === 0);
        falls += events.filter((e) => e.type === 'fallBounce').length;
        back = me.grounded || events.some((e) => e.type === 'pad');
      }
      assert.ok(back && falls === 1, `${what}: ${falls} falls, at ${JSON.stringify(me.pos)}`);
    }
  }
});
