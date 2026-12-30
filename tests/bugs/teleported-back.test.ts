// Bug (2026-12-29): after a stutter of the connection, guests saw themselves and others jump to another place in one picture.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DT } from '../../src/sim/config.ts';
import { add, dist, sub, v3 } from '../../src/sim/math.ts';
import type { V3 } from '../../src/sim/math.ts';
import '../no-intro.ts';
import { online } from '../online.ts';

/** The host puts the guest somewhere else. How far the guest is drawn from the picture before, for a second. */
function moved(from: V3, by: V3, swap = false): number[] {
  const o = online(4), me = o.host.players[1], drawn = (): V3 => add(o.guest.players[1].pos, o.gs.offset[1]);
  const hold = (pos: V3): void => { Object.assign(me, { pos, vel: v3() }); }; // so that nothing else moves them
  for (let i = 0; i < 300; i++) { hold(from); o.step(); }
  assert.equal(o.guest.phase, 'fight', 'the test did not reach the fight');
  const ways: number[] = [];
  let furthest = 0;
  if (swap) o.host.events.push({ type: 'effect', id: 1, card: 'swap', pos: from, to: add(from, by) });
  for (let i = 0; i < 60; i++) {
    const was = drawn(), place = o.guest.players[1].pos;
    hold(add(from, by));
    o.step();
    ways.push(dist(was, drawn()));
    furthest = Math.max(furthest, dist(place, o.guest.players[1].pos));
  }
  assert.ok(furthest > 0.9 * dist(v3(), by), `the test did not cause a correction, only ${furthest} m`);
  assert.ok(dist(add(from, by), drawn()) < 1, 'not where the host says');
  return ways;
}
const AIR = v3(0, 20, 0);
const SMALL = 1.2; // metres in one picture, up to a way of 6 m

test('a correction glides, also a large one, and is over soon', () => {
  for (const metres of [2, 3.5, 6, 9]) {
    const ways = moved(AIR, v3(metres, 0, 0)), most = Math.max(...ways);
    assert.ok(most < SMALL * Math.max(1, metres / 6), `${most.toFixed(2)} m in one picture of ${metres} m`);
    assert.ok(ways.slice(0.5 / DT).every((w) => w < 0.1), `${metres} m took more than half a second`);
  }
});

test('nobody glides through a floor, over a very long way, or where a card puts them', () => {
  const floor = online(4).host.boxes.find((b) => b.kind === 'floor')!, { min, max } = floor;
  const above = v3((min.x + max.x) / 2, max.y + 1, (min.z + max.z) / 2), below = v3(above.x, min.y - 5, above.z);
  for (const [name, ways, metres] of [['floor', moved(above, sub(below, above)), dist(above, below)], ['long way', moved(AIR, v3(14, 0, 0)), 14], ['swap', moved(AIR, v3(3, 0, 0), true), 3]] as const) {
    assert.ok(Math.max(...ways) > 0.9 * metres, `${name}: only ${Math.max(...ways).toFixed(2)} of ${metres.toFixed(2)} m at once`);
  }
});
