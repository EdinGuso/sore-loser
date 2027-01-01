// Bug (2027-01-01): a bullet of Boomerang Tax that was blocked on its way home left things at the next wall that had the same numbers as those from the wall before.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BLOCK, GUN } from '../../../src/sim/config.ts';
import { v3 } from '../../../src/sim/math.ts';
import { MODE } from '../../../src/sim/match/match.ts';
import { bullet, fight, put, step } from '../../helpers/fight.ts';

test('what a bullet leaves at a wall before and after a block has numbers of its own', () => {
  const m = fight('Crossing', [['back', 'pack', 'cling']]), b = bullet(v3(0, 3, 7), v3(0, -40), { back: 1, life: GUN.bulletLife }), ids = new Set<number>();
  m.bullets.push(b);
  const until = (done: () => boolean, them = v3(0, 35, 20)): void => { for (let i = 0; !done(); i++) { assert.ok(i < 60, 'it did not come to that'); put(m, v3(0, 35, 7), them); step(m); for (const x of m.bullets) ids.add(x.id); } };
  until(() => b.back === 2); // at the floor it turns round
  const first = ids.size;
  m.players[1].blockT = BLOCK.active;
  until(() => b.thrown === 1, v3(0, 4, 7)); // and is blocked on its way up
  assert.equal(b.back, 0);
  Object.assign(b, { pos: v3(0, 3, 7), vel: v3(0, -40) });
  until(() => b.mode === MODE.stuck || !m.bullets.includes(b));
  const { pack } = m.players[0].stats; // small ones at each wall. The bullet is the second slime itself
  assert.deepEqual([first, ids.size], [2 + pack, 2 + 2 * pack]);
  assert.equal(new Set(m.bullets.map((x) => x.id)).size, m.bullets.length);
});
