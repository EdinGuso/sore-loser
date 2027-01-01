// Bug (2026-12-29): a teammate right in front of the camera is not drawn, or nothing else could be seen. That counted 2 m from the feet for every size, but
// somebody of 300% is 4.5 m tall and covered half of the screen from 5 m, right at the start in Two Castles.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ARENAS } from '../../../../src/sim/arenas/arenas.ts';
import { v3 } from '../../../../src/sim/math.ts';
import { covers } from '../../../../src/view/match/flight.ts';

test('a giant teammate in front of the camera is hidden, one further away and a normal one are not', () => {
  // The camera at the start was 5 m from the feet of the teammate.
  const [feet] = ARENAS.find((a) => a.name === 'Two Castles')!.spawns[0], camera = v3(feet.x - 1, feet.y + 3.7, feet.z + 3.3);
  assert.ok(covers(camera, feet, 3), 'the giant is drawn');
  assert.ok(!covers(camera, feet, 1), 'somebody of normal size is hidden from as far');
  assert.ok(!covers(v3(feet.x, feet.y + 3.7, feet.z + 6), feet, 3), 'a giant who is not in the way is hidden');
  assert.ok(covers(v3(feet.x, feet.y + 1, feet.z + 1), feet, 0.5), 'a small one in front of the camera is drawn');
});
