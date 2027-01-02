// Bug (2027-01-01): behind a broken wall of glass, a bot looked only for places on the same height. The crates of Overpacked stand on the edges of steps, so whoever wanted
// up or down there walked around the hole, and with one broken pane there was no way at all onto the parcel in the middle.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ARENAS, layouts } from '../../../src/sim/arenas/arenas.ts';
import { Paths } from '../../../src/sim/bots/paths.ts';
import { v3 } from '../../../src/sim/math.ts';
import type { Box } from '../../../src/sim/math.ts';

test('a bot goes up and down a step through a broken wall of glass, and around it in the next fight', () => {
  // A step across a room with glass on its edge, open at one end.
  const boxes: Box[] = [{ kind: 'floor', min: v3(-12, -1, -12), max: v3(12, 0, 12) }, { kind: 'floor', min: v3(0, -1, -12), max: v3(12, 1.2, 12) }, { kind: 'cover', min: v3(0.1, 1.2, -8), max: v3(0.5, 9, 3) }, { kind: 'cover', min: v3(0.1, 1.2, 3), max: v3(0.5, 9, 12), glass: 50 }];
  for (const size of [1, 1.5, 2, 2.4]) for (const up of [true, false]) {
    const paths = new Paths({ ...ARENAS[0], boxes, pads: undefined }, size), low = v3(-5, 0, 7), high = v3(6, 1.2, 7), [from, to] = up ? [low, high] : [high, low], what = `size ${size}, ${up ? 'up' : 'down'}`;
    /** How far to the side the way leads. */
    const aside = (): number => {
      let here = from, most = 0;
      for (let step = paths.next(here, to), n = 0; step && n < 30; step = paths.next(here, to), n++) { here = v3(step.x, step.floor.max.y, step.z); most = Math.max(most, Math.abs(here.z - 7)); }
      assert.ok(Math.abs(here.x - to.x) < 1 && here.y === to.y, `${what}: the way does not get there`);
      return most;
    };
    assert.ok(aside() > 9, `${what}: through the whole glass`);
    paths.leaveOut([[3, 0]]);
    assert.ok(aside() < 2, `${what}: around the hole`);
    paths.leaveOut([]);
    assert.ok(aside() > 9, `${what}: through the new glass`);
  }
});

test('one broken pane is a way onto the parcel in the middle of Overpacked and off it', () => {
  const [small] = layouts(ARENAS.find((a) => a.name === 'Overpacked')!), paths = new Paths(small, 1), panes = small.boxes.flatMap((b, i) => (b.glass && b.min.y === 2.4 ? [i] : []));
  assert.equal(panes.length, 4, 'this test needs the parcel in the middle');
  const top = v3(2, 2.4, 2), below = v3(-8, 0, 0);
  assert.equal(paths.next(below, top), null, 'there is a way in without a hole');
  for (const i of panes) {
    paths.leaveOut([[i, 0]]);
    assert.ok(paths.next(below, top) && paths.next(top, below), `no way through pane ${i}`);
  }
});
